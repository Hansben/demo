import { Loader2, RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SHORTCUT_ACCENT_COLORS } from '../constants/defaults';
import type {
  ShortcutConfig,
  ShortcutIconMode,
  ShortcutWidgetItem,
  WidgetSize,
} from '../types/workspace';
import { buildIconCandidates, fetchSiteMetadata } from '../utils/siteMeta';
import { isValidHttpUrl, normalizeUrl } from '../utils/storage';

interface ShortcutModalProps {
  widget: ShortcutWidgetItem | null;
  onClose: () => void;
  onSave: (id: string, config: ShortcutConfig, size: WidgetSize) => void;
}

const SIZES: WidgetSize[] = ['1x1', '2x1', '2x2'];

export function ShortcutModal({ widget, onClose, onSave }: ShortcutModalProps) {
  const [title, setTitle] = useState(widget?.config.title ?? '');
  const [url, setUrl] = useState(widget?.config.url ?? '');
  const [iconUrl, setIconUrl] = useState(widget?.config.iconUrl ?? '');
  const [accentColor, setAccentColor] = useState(
    widget?.config.accentColor ?? SHORTCUT_ACCENT_COLORS[0]
  );
  const [iconMode, setIconMode] = useState<ShortcutIconMode>(
    widget?.config.iconMode ?? 'auto'
  );
  const [size, setSize] = useState<WidgetSize>(widget?.size ?? '1x1');
  const [error, setError] = useState('');
  const [isFetchingMeta, setIsFetchingMeta] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);

  useEffect(() => {
    setPreviewIdx(0);
  }, [url, iconUrl, iconMode]);

  if (!widget) return null;

  const previewCandidates =
    iconMode === 'auto' && url.trim() && isValidHttpUrl(url)
      ? buildIconCandidates(url, iconUrl)
      : [];
  const previewIconSrc = previewCandidates[previewIdx] ?? '';
  const previewInitial = (title.trim() || url.trim() || '?')
    .replace(/^https?:\/\//i, '')
    .charAt(0)
    .toUpperCase();

  const handleFetchMeta = async () => {
    const cleanUrl = url.trim();
    if (!cleanUrl || !isValidHttpUrl(cleanUrl)) {
      setError('请先输入有效的网址');
      return;
    }
    setIsFetchingMeta(true);
    setError('');
    try {
      const meta = await fetchSiteMetadata(normalizeUrl(cleanUrl));
      if (meta.title) setTitle(meta.title);
      if (meta.iconUrl) setIconUrl(meta.iconUrl);
    } finally {
      setIsFetchingMeta(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanUrl = url.trim();
    if (!cleanTitle) {
      setError('请输入快捷方式名称');
      return;
    }
    if (!cleanUrl || !isValidHttpUrl(cleanUrl)) {
      setError('请输入有效的网址（例如 https://github.com）');
      return;
    }
    onSave(
      widget.id,
      {
        title: cleanTitle,
        url: normalizeUrl(cleanUrl),
        accentColor,
        iconMode,
        iconUrl: iconUrl || undefined,
      },
      size
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="编辑快捷图标"
        className="relative w-full max-w-md rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 z-10 shadow-xl"
      >
        <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center overflow-hidden shrink-0"
              style={{
                backgroundColor:
                  iconMode === 'auto' && previewIconSrc ? '#FFFFFF' : accentColor,
              }}
            >
              {iconMode === 'auto' && previewIconSrc ? (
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
            <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
              编辑快捷图标
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭编辑弹窗"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                网址
              </label>
              <button
                type="button"
                disabled={isFetchingMeta}
                onClick={() => void handleFetchMeta()}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer disabled:opacity-50"
              >
                {isFetchingMeta ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                <span>自动读取名称与图标</span>
              </button>
            </div>
            <input
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setIconUrl('');
                if (error) setError('');
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              名称
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-zinc-950 dark:focus:border-zinc-300"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                图标风格
              </span>
              <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setIconMode('auto')}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                    iconMode === 'auto'
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium shadow-2xs'
                      : 'text-zinc-500'
                  }`}
                >
                  自动图标
                </button>
                <button
                  type="button"
                  onClick={() => setIconMode('monogram')}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer ${
                    iconMode === 'monogram'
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
                尺寸
              </span>
              <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-zinc-900 p-0.5">
                {SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSize(sz)}
                    className={`px-2 py-1 text-xs font-mono-tabular rounded-md transition-colors cursor-pointer ${
                      size === sz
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
                  onClick={() => setAccentColor(color)}
                  aria-label={`选择颜色 ${color}`}
                  className={`w-6 h-6 rounded-md cursor-pointer transition-transform ${
                    accentColor === color
                      ? 'ring-2 ring-offset-2 ring-zinc-950 dark:ring-zinc-100 dark:ring-offset-zinc-950 scale-105'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer"
            >
              保存修改
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
