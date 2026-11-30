import {
  ArrowUpToLine,
  Clock,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ThemeTone, WidgetItem, WidgetSize } from '../types/workspace';
import { normalizeUrl } from '../utils/storage';

export type ContextMenuTarget =
  | { kind: 'canvas'; x: number; y: number }
  | { kind: 'widget'; widget: WidgetItem; isFirst: boolean; x: number; y: number };

interface ContextMenuProps {
  target: ContextMenuTarget | null;
  isEditMode: boolean;
  themeTone: ThemeTone;
  onClose: () => void;
  onOpenAddDrawer: () => void;
  onOpenWallpaperDrawer: () => void;
  onToggleEditMode: () => void;
  onToggleThemeTone: () => void;
  onEditShortcut: (id: string) => void;
  onChangeSize: (id: string, size: WidgetSize) => void;
  onMoveToFront: (id: string) => void;
  onRemoveWidget: (id: string) => void;
  onUpdateWidget: (updated: WidgetItem) => void;
}

const SIZE_OPTIONS: WidgetSize[] = ['1x1', '2x1', '2x2'];

export function ContextMenu({
  target,
  isEditMode,
  themeTone,
  onClose,
  onOpenAddDrawer,
  onOpenWallpaperDrawer,
  onToggleEditMode,
  onToggleThemeTone,
  onEditShortcut,
  onChangeSize,
  onMoveToFront,
  onRemoveWidget,
  onUpdateWidget,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!target || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 12;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setCoords({
      left: Math.min(Math.max(pad, target.x), maxLeft),
      top: Math.min(Math.max(pad, target.y), maxTop),
    });
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [target, onClose]);

  if (!target) return null;

  const itemClass =
    'w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer';

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="桌面快捷操作菜单"
      style={{ left: coords.left, top: coords.top }}
      className="fixed z-50 w-52 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md shadow-xl p-1.5"
    >
      {target.kind === 'canvas' ? (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onOpenAddDrawer();
            }}
            className={itemClass}
          >
            <Plus className="w-3.5 h-3.5 text-zinc-500" />
            <span>添加组件或图标</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onOpenWallpaperDrawer();
            }}
            className={itemClass}
          >
            <ImageIcon className="w-3.5 h-3.5 text-zinc-500" />
            <span>更换壁纸</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onToggleEditMode();
            }}
            className={itemClass}
          >
            <LayoutGrid className="w-3.5 h-3.5 text-zinc-500" />
            <span>{isEditMode ? '完成布局编辑' : '进入布局编辑'}</span>
          </button>

          <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onToggleThemeTone();
            }}
            className={itemClass}
          >
            {themeTone === 'light' ? (
              <Moon className="w-3.5 h-3.5 text-zinc-500" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-zinc-500" />
            )}
            <span>{themeTone === 'light' ? '切换深色文字模式' : '切换浅色高对比模式'}</span>
          </button>
        </>
      ) : (
        <>
          {target.widget.type === 'shortcut' && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const w = target.widget;
                  if (w.type !== 'shortcut') return;
                  const url = normalizeUrl(w.config.url);
                  onClose();
                  window.open(url, '_blank', 'noopener,noreferrer');
                }}
                className={itemClass}
              >
                <ExternalLink className="w-3.5 h-3.5 text-zinc-500" />
                <span>在新标签页打开</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const id = target.widget.id;
                  onClose();
                  onEditShortcut(id);
                }}
                className={itemClass}
              >
                <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                <span>编辑图标与名称</span>
              </button>

              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
            </>
          )}

          {target.widget.type === 'clock' && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const w = target.widget;
                  if (w.type !== 'clock') return;
                  onUpdateWidget({
                    ...w,
                    config: { ...w.config, use24Hour: !w.config.use24Hour },
                  });
                  onClose();
                }}
                className={itemClass}
              >
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                <span>
                  {target.widget.config.use24Hour ? '切换为 12 小时制' : '切换为 24 小时制'}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const w = target.widget;
                  if (w.type !== 'clock') return;
                  onUpdateWidget({
                    ...w,
                    config: { ...w.config, showSeconds: !w.config.showSeconds },
                  });
                  onClose();
                }}
                className={itemClass}
              >
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                <span>{target.widget.config.showSeconds ? '隐藏秒数显示' : '显示秒数'}</span>
              </button>

              <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
            </>
          )}

          {/* Size selector */}
          <div className="px-3 py-1.5">
            <div className="text-[11px] text-zinc-400 dark:text-zinc-500 mb-1.5">
              切换尺寸
            </div>
            <div className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-zinc-900 p-0.5 rounded-lg">
              {SIZE_OPTIONS.map((sz) => {
                const active = target.widget.size === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      onChangeSize(target.widget.id, sz);
                      onClose();
                    }}
                    className={`py-1 text-[11px] font-mono-tabular font-medium rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-2xs'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>

          {!target.isFirst && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onMoveToFront(target.widget.id);
                onClose();
              }}
              className={itemClass}
            >
              <ArrowUpToLine className="w-3.5 h-3.5 text-zinc-500" />
              <span>移至最前</span>
            </button>
          )}

          <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onRemoveWidget(target.widget.id);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>移除组件</span>
          </button>
        </>
      )}
    </div>
  );
}
