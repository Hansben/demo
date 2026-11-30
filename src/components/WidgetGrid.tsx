import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WidgetItem, WidgetSize } from '../types/workspace';
import { ClockWidget } from './widgets/ClockWidget';
import { NoteWidget } from './widgets/NoteWidget';
import { ShortcutWidget } from './widgets/ShortcutWidget';

interface WidgetGridProps {
  widgets: WidgetItem[];
  isEditMode: boolean;
  hasImageWallpaper: boolean;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onChangeSize: (id: string, size: WidgetSize) => void;
  onUpdateWidget: (updated: WidgetItem) => void;
  onRemoveWidget: (id: string) => void;
  onEditShortcut: (id: string) => void;
  onOpenAddDrawer: () => void;
}

const SIZE_OPTIONS: WidgetSize[] = ['1x1', '2x1', '2x2'];

function getNextSize(current: WidgetSize): WidgetSize {
  const idx = SIZE_OPTIONS.indexOf(current);
  return SIZE_OPTIONS[(idx + 1) % SIZE_OPTIONS.length];
}

function getGridSpanClasses(size: WidgetSize): string {
  switch (size) {
    case '1x1':
      return 'col-span-1 row-span-1';
    case '2x1':
      return 'col-span-2 row-span-1';
    case '2x2':
      return 'col-span-2 row-span-2';
  }
}

interface ActiveDragState {
  id: string;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  clientX: number;
  clientY: number;
}

interface PendingPointerState {
  id: string;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export function WidgetGrid({
  widgets,
  isEditMode,
  hasImageWallpaper,
  onReorder,
  onChangeSize,
  onUpdateWidget,
  onRemoveWidget,
  onEditShortcut,
  onOpenAddDrawer,
}: WidgetGridProps) {
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});
  const widgetsRef = useRef(widgets);
  widgetsRef.current = widgets;

  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  const pendingDragRef = useRef<PendingPointerState | null>(null);
  const activeDragRef = useRef<ActiveDragState | null>(null);
  const lastSwapRef = useRef<{ id: string; time: number } | null>(null);
  const suppressClickRef = useRef(false);

  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      let current = activeDragRef.current;

      if (!current && pending) {
        const distance = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (distance < 6) return;

        current = {
          id: pending.id,
          width: pending.width,
          height: pending.height,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          clientX: e.clientX,
          clientY: e.clientY,
        };
        activeDragRef.current = current;
        suppressClickRef.current = true;
        document.body.style.userSelect = 'none';
        setActiveDrag(current);
      }

      if (!current) return;

      const updated: ActiveDragState = {
        ...current,
        clientX: e.clientX,
        clientY: e.clientY,
      };
      activeDragRef.current = updated;
      setActiveDrag(updated);

      // Hit-test other cards for real-time grid reordering
      const list = widgetsRef.current;
      const fromIndex = list.findIndex((w) => w.id === updated.id);
      if (fromIndex === -1) return;

      const now = Date.now();
      let hoveredId: string | null = null;

      for (const item of list) {
        if (item.id === updated.id) continue;
        const el = cardRefs.current[item.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const inset = 6;
        if (
          e.clientX >= rect.left + inset &&
          e.clientX <= rect.right - inset &&
          e.clientY >= rect.top + inset &&
          e.clientY <= rect.bottom - inset
        ) {
          hoveredId = item.id;
          break;
        }
      }

      if (!hoveredId) {
        if (lastSwapRef.current && now - lastSwapRef.current.time > 260) {
          lastSwapRef.current = null;
        }
        return;
      }

      if (
        lastSwapRef.current &&
        lastSwapRef.current.id === hoveredId &&
        now - lastSwapRef.current.time < 280
      ) {
        return;
      }

      const toIndex = list.findIndex((w) => w.id === hoveredId);
      if (toIndex !== -1 && toIndex !== fromIndex) {
        lastSwapRef.current = { id: hoveredId, time: now };
        onReorderRef.current(fromIndex, toIndex);
      }
    };

    const handlePointerUp = () => {
      pendingDragRef.current = null;
      if (activeDragRef.current) {
        activeDragRef.current = null;
        setActiveDrag(null);
        document.body.style.userSelect = '';
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 60);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      document.body.style.userSelect = '';
    };
  }, []);

  const startPointerTracking = (e: React.PointerEvent, widgetId: string, forceHandle = false) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-no-drag="true"]')) return;
    if (!forceHandle && !isEditMode) return;

    const cardEl = cardRefs.current[widgetId];
    if (!cardEl) return;
    const rect = cardEl.getBoundingClientRect();

    pendingDragRef.current = {
      id: widgetId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
  };

  const cardSurfaceClass = hasImageWallpaper
    ? 'bg-white/88 dark:bg-zinc-950/82 backdrop-blur-md border-zinc-200/80 dark:border-zinc-800/80 shadow-sm'
    : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800';

  if (widgets.length === 0) {
    return (
      <section className="relative z-10 w-full max-w-[1200px] mx-auto px-6 pb-16">
        <div
          className={`rounded-xl border border-dashed py-16 px-6 text-center ${
            hasImageWallpaper
              ? 'bg-white/85 dark:bg-zinc-950/80 backdrop-blur-md border-zinc-300 dark:border-zinc-700'
              : 'bg-white/70 dark:bg-zinc-900/60 border-zinc-300 dark:border-zinc-800'
          }`}
        >
          <p className="text-base font-medium text-zinc-900 dark:text-zinc-100">
            工作台暂无组件
          </p>
          <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
            添加时钟、快捷便签或常用网站图标，打造专属极简首页。
          </p>
          <button
            type="button"
            onClick={onOpenAddDrawer}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 text-sm font-medium hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>添加首个组件</span>
          </button>
        </div>
      </section>
    );
  }

  const renderWidgetBody = (widget: WidgetItem, isGhost = false) => {
    if (widget.type === 'clock') {
      return (
        <ClockWidget
          config={widget.config}
          size={widget.size}
          isEditMode={isEditMode && !isGhost}
          onUpdateConfig={(nextConfig) =>
            onUpdateWidget({ ...widget, config: nextConfig })
          }
        />
      );
    }
    if (widget.type === 'note') {
      return (
        <NoteWidget
          config={widget.config}
          size={widget.size}
          isEditMode={isEditMode && !isGhost}
          onUpdateConfig={(nextConfig) =>
            onUpdateWidget({ ...widget, config: nextConfig })
          }
        />
      );
    }
    return (
      <ShortcutWidget
        config={widget.config}
        size={widget.size}
        isEditMode={isEditMode && !isGhost}
        onEdit={() => {
          if (suppressClickRef.current) return;
          onEditShortcut(widget.id);
        }}
      />
    );
  };

  const draggedWidget = activeDrag ? widgets.find((w) => w.id === activeDrag.id) ?? null : null;

  return (
    <section
      aria-label="桌面组件网格"
      className="relative z-10 w-full max-w-[1200px] mx-auto px-6 pb-20"
    >
      {isEditMode && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-300 bg-white/85 dark:bg-zinc-900/85 backdrop-blur-sm border border-zinc-200 dark:border-zinc-800 rounded-lg px-4 py-2.5">
          <span>
            布局编辑中 · 按住卡片直接拖拽调整顺序，点击尺寸标识切换 1×1 / 2×1 / 2×2
          </span>
          <span className="font-mono-tabular text-zinc-400 dark:text-zinc-500">
            共 {widgets.length} 个组件
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 auto-rows-[132px] grid-flow-dense gap-4">
        {widgets.map((widget) => {
          const isBeingDragged = activeDrag?.id === widget.id;

          return (
            <article
              key={widget.id}
              data-widget-id={widget.id}
              ref={(el) => {
                cardRefs.current[widget.id] = el;
              }}
              onPointerDown={(e) => startPointerTracking(e, widget.id, false)}
              onClickCapture={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              style={isEditMode ? { touchAction: 'none' } : undefined}
              className={`group/card relative overflow-hidden rounded-xl border transition-colors duration-150 ${getGridSpanClasses(
                widget.size
              )} ${cardSurfaceClass} ${
                isEditMode
                  ? 'pt-9 px-3.5 pb-3.5 cursor-grab active:cursor-grabbing hover:border-zinc-400 dark:hover:border-zinc-600'
                  : 'p-4 hover:border-zinc-300 dark:hover:border-zinc-700'
              } ${
                isBeingDragged
                  ? 'opacity-30 border-dashed border-zinc-400 dark:border-zinc-500'
                  : 'opacity-100'
              }`}
            >
              {/* Hover drag handle in normal mode for quick drag-and-drop without entering edit mode */}
              {!isEditMode && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startPointerTracking(e, widget.id, true);
                  }}
                  aria-label="拖拽调整组件位置"
                  title="拖拽调整位置"
                  style={{ touchAction: 'none' }}
                  className="opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 transition-opacity absolute top-1.5 left-1.5 p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 cursor-grab active:cursor-grabbing z-10"
                >
                  <GripVertical className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Compact edit-mode toolbar guaranteed to fit inside 1x1 cards with zero overflow */}
              {isEditMode && (
                <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between gap-1.5 z-10">
                  <span
                    title="按住拖拽调序"
                    className="p-0.5 text-zinc-400 dark:text-zinc-500 shrink-0"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </span>

                  <div className="flex items-center gap-1 min-w-0">
                    {widget.size === '1x1' ? (
                      <button
                        type="button"
                        data-no-drag="true"
                        onClick={() => onChangeSize(widget.id, getNextSize(widget.size))}
                        title="点击切换尺寸 (1×1 / 2×1 / 2×2)"
                        aria-label={`当前尺寸 ${widget.size}，点击切换尺寸`}
                        className="px-2 py-0.5 text-[11px] font-mono-tabular font-medium rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
                      >
                        {widget.size}
                      </button>
                    ) : (
                      <div
                        role="group"
                        aria-label="切换组件尺寸"
                        data-no-drag="true"
                        className="flex items-center bg-zinc-100 dark:bg-zinc-800 rounded p-0.5 shrink-0"
                      >
                        {SIZE_OPTIONS.map((sz) => {
                          const active = widget.size === sz;
                          return (
                            <button
                              key={sz}
                              type="button"
                              data-no-drag="true"
                              onClick={() => onChangeSize(widget.id, sz)}
                              className={`px-1.5 py-0.5 text-[10px] font-mono-tabular font-medium rounded transition-colors cursor-pointer ${
                                active
                                  ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 shadow-2xs'
                                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                              }`}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      data-no-drag="true"
                      onClick={() => onRemoveWidget(widget.id)}
                      aria-label="移除组件"
                      title="移除组件"
                      className="p-1 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {renderWidgetBody(widget)}
            </article>
          );
        })}
      </div>

      {/* Floating drag preview following cursor */}
      {activeDrag && draggedWidget && (
        <div
          aria-hidden="true"
          className={`fixed pointer-events-none z-50 rounded-xl border shadow-2xl scale-[1.02] overflow-hidden ${cardSurfaceClass} ${
            isEditMode ? 'pt-9 px-3.5 pb-3.5' : 'p-4'
          }`}
          style={{
            left: activeDrag.clientX - activeDrag.offsetX,
            top: activeDrag.clientY - activeDrag.offsetY,
            width: activeDrag.width,
            height: activeDrag.height,
          }}
        >
          {renderWidgetBody(draggedWidget, true)}
        </div>
      )}
    </section>
  );
}
