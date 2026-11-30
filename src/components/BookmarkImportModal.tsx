import { Bookmark, Check, FolderOpen, Search, Upload, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { SHORTCUT_ACCENT_COLORS } from '../constants/defaults';
import type { ShortcutWidgetItem, WidgetItem, WidgetSize } from '../types/workspace';
import {
  canReadChromeBookmarksApi,
  parseChromeBookmarksHtml,
  readChromeBookmarksTree,
  type ParsedBookmarkItem,
} from '../utils/bookmarks';
import { generateId, normalizeUrl } from '../utils/storage';

interface BookmarkImportModalProps {
  open: boolean;
  existingWidgets: WidgetItem[];
  onClose: () => void;
  onBatchImport: (newWidgets: ShortcutWidgetItem[]) => void;
}

export function BookmarkImportModal({
  open,
  existingWidgets,
  onClose,
  onBatchImport,
}: BookmarkImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<ParsedBookmarkItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('ALL');
  const [skipExisting, setSkipExisting] = useState(true);
  const [targetSize, setTargetSize] = useState<WidgetSize>('1x1');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const hasChromeApi = canReadChromeBookmarksApi();

  const existingUrls = useMemo(() => {
    const set = new Set<string>();
    for (const w of existingWidgets) {
      if (w.type === 'shortcut') {
        set.add(normalizeUrl(w.config.url).replace(/\/+$/, '').toLowerCase());
      }
    }
    return set;
  }, [existingWidgets]);

  const isAlreadyAdded = (url: string) =>
    existingUrls.has(normalizeUrl(url).replace(/\/+$/, '').toLowerCase());

  const folders = useMemo(() => {
    const unique = Array.from(new Set(items.map((item) => item.folder)));
    return unique.sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedFolder !== 'ALL' && item.folder !== selectedFolder) return false;
      if (skipExisting && isAlreadyAdded(item.url)) return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.url.toLowerCase().includes(q) ||
          item.folder.toLowerCase().includes(q)
        );
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, selectedFolder, skipExisting, searchQuery, existingUrls]);

  if (!open) return null;

  const applyParsedBookmarks = (parsed: ParsedBookmarkItem[]) => {
    if (parsed.length === 0) {
      setError('未识别到有效的网页书签。');
      return;
    }
    setError('');
    setItems(parsed);
    setSelectedFolder('ALL');
    setSearchQuery('');
    // Pre-select up to first 12 non-duplicate items for quick confirmation, or let user pick
    const initial = new Set<string>();
    for (const bm of parsed) {
      if (!isAlreadyAdded(bm.url)) {
        initial.add(bm.id);
        if (initial.size >= 12) break;
      }
    }
    setSelectedIds(initial);
  };

  const handleLoadChromeApi = async () => {
    setError('');
    setIsLoading(true);
    try {
      const parsed = await readChromeBookmarksTree();
      applyParsedBookmarks(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取 Chrome 书签失败');
    } finally {
      setIsLoading(false);
    }
  };

  const handleHtmlFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseChromeBookmarksHtml(String(reader.result ?? ''));
        applyParsedBookmarks(parsed);
      } catch {
        setError('解析书签 HTML 文件失败，请确认使用的是 Chrome 导出的书签文件。');
      } finally {
        setIsLoading(false);
      }
    };
    reader.onerror = () => {
      setError('读取文件失败，请重试。');
      setIsLoading(false);
    };
    reader.readAsText(file, 'utf-8');
  };

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of filteredItems) {
        next.add(item.id);
      }
      return next;
    });
  };

  const handleDeselectFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const item of filteredItems) {
        next.delete(item.id);
      }
      return next;
    });
  };

  const handleConfirmImport = () => {
    const selected = items.filter((item) => selectedIds.has(item.id));
    if (selected.length === 0) return;

    const widgets: ShortcutWidgetItem[] = selected.map((bm, index) => ({
      id: generateId('shortcut'),
      type: 'shortcut',
      size: targetSize,
      config: {
        title: bm.title.slice(0, 40),
        url: bm.url,
        accentColor: SHORTCUT_ACCENT_COLORS[index % SHORTCUT_ACCENT_COLORS.length],
        iconMode: 'auto',
        iconUrl: bm.iconUrl,
      },
    }));

    onBatchImport(widgets);
    onClose();
  };

  const selectedCount = items.filter((item) => selectedIds.has(item.id)).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="批量导入 Chrome 书签"
        className="relative w-full max-w-2xl rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-2xl flex flex-col max-h-[85vh] z-10 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <Bookmark className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
                批量导入 Chrome 书签
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {hasChromeApi
                  ? '可直接读取浏览器书签树，或导入导出的 HTML 书签文件'
                  : '在 Chrome 书签管理器 (Ctrl+Shift+O) 中选择「导出书签」得到 HTML 文件后上传'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭书签导入弹窗"
            className="p-2 rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Source Action Bar */}
        <div className="px-6 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-2.5 bg-zinc-50/70 dark:bg-zinc-900/40 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm,text/html"
            className="hidden"
            onChange={handleHtmlFile}
          />

          {hasChromeApi && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleLoadChromeApi()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>读取当前 Chrome 书签</span>
            </button>
          )}

          <button
            type="button"
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
              hasChromeApi
                ? 'border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                : 'bg-zinc-950 text-white border-zinc-950 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{items.length > 0 ? '重新选择书签 HTML 文件' : '选择书签 HTML 文件'}</span>
          </button>

          {items.length > 0 && (
            <span className="text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400 ml-auto">
              共解析 {items.length} 条书签
            </span>
          )}
        </div>

        {error && (
          <div className="mx-6 mt-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-3.5 py-2 text-xs text-red-700 dark:text-red-300 shrink-0">
            {error}
          </div>
        )}

        {/* Filter & Selection Controls */}
        {items.length > 0 ? (
          <>
            <div className="px-6 py-3 border-b border-zinc-200 dark:border-zinc-800 space-y-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="筛选书签标题或网址..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300"
                  />
                </div>

                <select
                  value={selectedFolder}
                  onChange={(e) => setSelectedFolder(e.target.value)}
                  aria-label="按文件夹筛选"
                  className="max-w-[200px] px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                >
                  <option value="ALL">全部文件夹</option>
                  {folders.map((folder) => (
                    <option key={folder} value={folder}>
                      {folder}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSelectFiltered}
                    className="font-medium text-zinc-800 dark:text-zinc-200 hover:underline cursor-pointer"
                  >
                    全选当前 ({filteredItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectFiltered}
                    className="text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    取消当前勾选
                  </button>
                </div>

                <label className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={skipExisting}
                    onChange={(e) => setSkipExisting(e.target.checked)}
                    className="rounded accent-zinc-950 dark:accent-zinc-100 cursor-pointer"
                  />
                  <span>隐藏桌面已添加网址</span>
                </label>
              </div>
            </div>

            {/* Bookmark Checklist */}
            <div className="flex-1 overflow-y-auto subtle-scroll divide-y divide-zinc-100 dark:divide-zinc-900 px-6">
              {filteredItems.length === 0 ? (
                <div className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  没有符合当前筛选条件的书签。
                </div>
              ) : (
                filteredItems.map((bm) => {
                  const checked = selectedIds.has(bm.id);
                  const duplicate = isAlreadyAdded(bm.url);
                  return (
                    <label
                      key={bm.id}
                      className="flex items-center gap-3 py-2.5 cursor-pointer hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50 -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-zinc-950 border-zinc-950 text-white dark:bg-zinc-100 dark:border-zinc-100 dark:text-zinc-950'
                            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(bm.id)}
                        className="sr-only"
                      />

                      <div className="w-6 h-6 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white flex items-center justify-center overflow-hidden shrink-0">
                        {bm.iconUrl ? (
                          <img
                            src={bm.iconUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 object-contain"
                          />
                        ) : (
                          <span className="text-[11px] font-bold text-zinc-700">
                            {bm.title.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                            {bm.title}
                          </span>
                          {duplicate && (
                            <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0">
                              · 已在桌面
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          <span>{bm.folder}</span>
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          <span>{bm.domain}</span>
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center px-6 py-14 text-center">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              尚未加载书签列表
            </p>
            <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400 max-w-md leading-relaxed">
              {hasChromeApi
                ? '点击上方「读取当前 Chrome 书签」即可列出您的书签栏并批量勾选导入。'
                : '打开 Chrome 书签管理器（Ctrl+Shift+O / ⌘⌥B），点击右上角菜单中的「导出书签」，然后上传导出的 HTML 文件即可批量挑选。'}
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
            <span>导入卡片尺寸</span>
            <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-900 p-0.5">
              {(['1x1', '2x1'] as WidgetSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setTargetSize(sz)}
                  className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded-md cursor-pointer ${
                    targetSize === sz
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium shadow-2xs'
                      : 'text-zinc-500'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={handleConfirmImport}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
            >
              批量导入选中 ({selectedCount})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
