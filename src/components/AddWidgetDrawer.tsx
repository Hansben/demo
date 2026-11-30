import {
  Bookmark,
  Clock,
  Download,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  StickyNote,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SHORTCUT_ACCENT_COLORS } from '../constants/defaults';
import type { ShortcutIconMode, WidgetItem, WidgetSize, WorkspaceState } from '../types/workspace';
import { buildIconCandidates, fetchSiteMetadata } from '../utils/siteMeta';
import {
  generateId,
  isValidHttpUrl,
  normalizeUrl,
  parseAndValidateWorkspaceJson,
} from '../utils/storage';

interface AddWidgetDrawerProps {
  open: boolean;
  workspace: WorkspaceState;
  onClose: () => void;
  onAddWidget: (widget: WidgetItem) => void;
  onImportWorkspace: (next: WorkspaceState) => void;
  onOpenBookmarkImport: () => void;
  onResetLayout: () => void;
}

const SIZES: WidgetSize[] = ['1x1', '2x1', '2x2'];

export function AddWidgetDrawer({
  open,
  workspace,
  onClose,
  onAddWidget,
  onImportWorkspace,
  onOpenBookmarkImport,
  onResetLayout,
}: AddWidgetDrawerProps) {
  const [clockSize, setClockSize] = useState<WidgetSize>('2x1');
  const [noteSize, setNoteSize] = useState<WidgetSize>('2x2');

  const [shortcutTitle, setShortcutTitle] = useState('');
  const [shortcutUrl, setShortcutUrl] = useState('');
  const [shortcutIconUrl, setShortcutIconUrl] = useState('');
  const [shortcutColor, setShortcutColor] = useState(SHORTCUT_ACCENT_COLORS[0]);
  const [shortcutSize, setShortcutSize] = useState<WidgetSize>('1x1');
  const [shortcutIconMode, setShortcutIconMode] = useState<ShortcutIconMode>('auto');
  const [urlError, setUrlError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const [isFetchingMeta, setIsFetchingMeta] = useState(false);
  const [metaHint, setMetaHint] = useState('');
  const [previewIdx, setPreviewIdx] = useState(0);
  const [backupMessage, setBackupMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const importInputRef = useRef<HTMLInputElement>(null);
  const userEditedTitleRef = useRef(false);
  const lastFetchedUrlRef = useRef('');

  useEffect(() => {
    setPreviewIdx(0);
  }, [shortcutUrl, shortcutIconUrl, shortcutIconMode]);

  const runFetchMeta = async (rawUrl: string, forceFillTitle = false) => {
    const trimmed = rawUrl.trim();
    if (!trimmed || !isValidHttpUrl(trimmed)) return;
    const normalized = normalizeUrl(trimmed);
    if (!forceFillTitle && lastFetchedUrlRef.current === normalized) return;

    lastFetchedUrlRef.current = normalized;
    setIsFetchingMeta(true);
    setMetaHint('正在读取网站名称与图标...');

    try {
      const meta = await fetchSiteMetadata(normalized);
      if (lastFetchedUrlRef.current !== normalized) return;

      if (meta.iconUrl) {
        setShortcutIconUrl(meta.iconUrl);
      }
      if (meta.title && (forceFillTitle || !userEditedTitleRef.current || !shortcutTitle.trim())) {
        setShortcutTitle(meta.title);
        userEditedTitleRef.current = false;
      }
      setMetaHint('已自动识别网站信息');
    } finally {
      setIsFetchingMeta(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const trimmed = shortcutUrl.trim();
    if (!trimmed || !trimmed.includes('.') || !isValidHttpUrl(trimmed)) {
      setMetaHint('');
      return;
    }
    const timer = window.setTimeout(() => {
      void runFetchMeta(trimmed, false);
    }, 550);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shortcutUrl, open]);

  if (!open) return null;

  const previewCandidates =
    shortcutIconMode === 'auto' && shortcutUrl.trim() && isValidHttpUrl(shortcutUrl)
      ? buildIconCandidates(shortcutUrl, shortcutIconUrl)
      : [];
  const previewIconSrc = previewCandidates[previewIdx] ?? '';
  const previewInitial = (shortcutTitle.trim() || shortcutUrl.trim() || '?')
    .replace(/^https?:\/\//i, '')
    .charAt(0)
    .toUpperCase();

  const handleAddClock = () => {
    onAddWidget({
      id: generateId('clock'),
      type: 'clock',
      size: clockSize,
      config: {
        use24Hour: true,
        showSeconds: true,
        showDate: true,
      },
    });
    onClose();
  };

  const handleAddNote = () => {
    onAddWidget({
      id: generateId('note'),
      type: 'note',
      size: noteSize,
      config: {
        title: '新便签',
        content: '',
        updatedAt: Date.now(),
      },
    });
    onClose();
  };

  const handleAddShortcut = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = shortcutUrl.trim();
    if (!cleanUrl || !isValidHttpUrl(cleanUrl)) {
      setUrlError('请输入有效的网址（例如 https://github.com）');
      return;
    }

    const normalized = normalizeUrl(cleanUrl);
    let finalTitle = shortcutTitle.trim();
    let finalIconUrl = shortcutIconUrl;

    if (!finalTitle || !finalIconUrl) {
      setIsFetchingMeta(true);
      const meta = await fetchSiteMetadata(normalized);
      setIsFetchingMeta(false);
      if (!finalTitle) finalTitle = meta.title;
      if (!finalIconUrl) finalIconUrl = meta.iconUrl;
    }

    onAddWidget({
      id: generateId('shortcut'),
      type: 'shortcut',
      size: shortcutSize,
      config: {
        title: finalTitle || normalized,
        url: normalized,
        accentColor: shortcutColor,
        iconMode: shortcutIconMode,
        iconUrl: finalIconUrl || undefined,
      },
    });

    setShortcutTitle('');
    setShortcutUrl('');
    setShortcutIconUrl('');
    setMetaHint('');
    setUrlError('');
    userEditedTitleRef.current = false;
    lastFetchedUrlRef.current = '';
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="添加组件"
        className="relative w-full max-w-md bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 h-full flex flex-col z-10"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
              添加组件
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              选择基础组件或自定义网站快捷方式
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭添加组件面板"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto subtle-scroll p-6 space-y-6">
          {/* Custom Shortcut Form */}
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  自定义网站快捷图标
                </h3>
              </div>

              {/* Live preview tile */}
              <div
                className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden shrink-0"
                style={{
                  backgroundColor:
                    shortcutIconMode === 'auto' && previewIconSrc ? '#FFFFFF' : shortcutColor,
                }}
              >
                {shortcutIconMode === 'auto' && previewIconSrc ? (
                  <img
                    key={previewIconSrc}
                    src={previewIconSrc}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewIdx((prev) => prev + 1)}
                    className="w-4.5 h-4.5 object-contain"
                  />
                ) : (
                  <span className="font-display text-xs font-bold text-white">
                    {previewInitial}
                  </span>
                )}
              </div>
            </div>

            <form onSubmit={handleAddShortcut} className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    目标网址（输入后自动读取名称与图标）
                  </label>
                  <button
                    type="button"
                    disabled={isFetchingMeta || !shortcutUrl.trim()}
                    onClick={() => void runFetchMeta(shortcutUrl, true)}
                    className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 disabled:opacity-40 cursor-pointer"
                  >
                    {isFetchingMeta ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3 h-3" />
                    )}
                    <span>重新读取</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={shortcutUrl}
                  onChange={(e) => {
                    setShortcutUrl(e.target.value);
                    setShortcutIconUrl('');
                    if (urlError) setUrlError('');
                  }}
                  placeholder="例如：github.com 或 https://www.bilibili.com"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300"
                />
                {metaHint && (
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {metaHint}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  名称
                </label>
                <input
                  type="text"
                  value={shortcutTitle}
                  onChange={(e) => {
                    setShortcutTitle(e.target.value);
                    userEditedTitleRef.current = e.target.value.trim().length > 0;
                    if (urlError) setUrlError('');
                  }}
                  placeholder="留空将自动使用目标网站标题"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300"
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-1">
                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    图标风格
                  </span>
                  <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => setShortcutIconMode('auto')}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                        shortcutIconMode === 'auto'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium shadow-2xs'
                          : 'text-zinc-500'
                      }`}
                    >
                      自动图标
                    </button>
                    <button
                      type="button"
                      onClick={() => setShortcutIconMode('monogram')}
                      className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                        shortcutIconMode === 'monogram'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium shadow-2xs'
                          : 'text-zinc-500'
                      }`}
                    >
                      纯色首字
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    卡片尺寸
                  </span>
                  <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-900 p-0.5">
                    {SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setShortcutSize(sz)}
                        className={`px-2 py-1 text-xs font-mono-tabular rounded-md transition-colors cursor-pointer ${
                          shortcutSize === sz
                            ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium shadow-2xs'
                            : 'text-zinc-500'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  兜底底色标识
                </span>
                <div className="flex items-center gap-2">
                  {SHORTCUT_ACCENT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setShortcutColor(color)}
                      aria-label={`选择颜色 ${color}`}
                      className={`w-6 h-6 rounded-md cursor-pointer transition-transform ${
                        shortcutColor === color
                          ? 'ring-2 ring-offset-2 ring-zinc-950 dark:ring-zinc-100 dark:ring-offset-zinc-950 scale-105'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {urlError && (
                <p className="text-xs text-red-600 dark:text-red-400">{urlError}</p>
              )}

              <button
                type="submit"
                disabled={isFetchingMeta}
                className="w-full py-2.5 px-4 rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 text-sm font-medium hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isFetchingMeta ? '正在识别网站...' : '添加到桌面'}
              </button>
            </form>

            <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBookmarkImport();
                }}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>从 Chrome 书签批量导入...</span>
              </button>
            </div>
          </section>

          {/* Clock Widget Card */}
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    时钟与日期
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    等宽数字时间显示，支持 12/24 小时制切换
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-900 p-0.5">
                {SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setClockSize(sz)}
                    className={`px-2.5 py-1 text-xs font-mono-tabular rounded-md transition-colors cursor-pointer ${
                      clockSize === sz
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium shadow-2xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAddClock}
                className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                添加时钟
              </button>
            </div>
          </section>

          {/* Sticky Note Widget Card */}
          <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <StickyNote className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    快捷便签
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    打开标签页即可直接输入，自动本地保存
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-900 p-0.5">
                {SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setNoteSize(sz)}
                    className={`px-2.5 py-1 text-xs font-mono-tabular rounded-md transition-colors cursor-pointer ${
                      noteSize === sz
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium shadow-2xs'
                        : 'text-zinc-500'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAddNote}
                className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                添加便签
              </button>
            </div>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3 shrink-0">
          {backupMessage && (
            <p
              className={`text-xs ${
                backupMessage.type === 'err'
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {backupMessage.text}
            </p>
          )}

          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                const result = parseAndValidateWorkspaceJson(String(reader.result ?? ''));
                if (!result.ok) {
                  setBackupMessage({ type: 'err', text: result.error });
                  return;
                }
                onImportWorkspace(result.state);
                setBackupMessage({ type: 'ok', text: '已导入配置并自动保存。' });
              };
              reader.onerror = () => {
                setBackupMessage({ type: 'err', text: '读取备份文件失败。' });
              };
              reader.readAsText(file);
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(workspace, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const dateStr = new Date().toISOString().slice(0, 10);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `litetab-backup-${dateStr}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  setBackupMessage({ type: 'ok', text: '已导出 JSON 备份文件。' });
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出配置</span>
              </button>

              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>导入配置</span>
              </button>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>恢复默认</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetLayout();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="px-2 py-1 text-xs rounded bg-red-600 text-white cursor-pointer"
                >
                  确认重置
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
