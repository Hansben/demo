import { Undo2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AddWidgetDrawer } from './components/AddWidgetDrawer';
import { BookmarkImportModal } from './components/BookmarkImportModal';
import { ContextMenu, type ContextMenuTarget } from './components/ContextMenu';
import { SearchBar } from './components/SearchBar';
import { ShortcutModal } from './components/ShortcutModal';
import { TopBar } from './components/TopBar';
import { WallpaperDrawer } from './components/WallpaperDrawer';
import { WidgetGrid } from './components/WidgetGrid';
import { createDefaultWidgets } from './constants/defaults';
import type {
  ShortcutConfig,
  ShortcutWidgetItem,
  WidgetItem,
  WidgetSize,
  WorkspaceState,
} from './types/workspace';
import { loadWorkspaceState, saveWorkspaceState } from './utils/storage';

interface RemovedWidgetUndo {
  widget: WidgetItem;
  index: number;
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => loadWorkspaceState());
  const [isEditMode, setIsEditMode] = useState(false);
  const [addDrawerOpen, setAddDrawerOpen] = useState(false);
  const [wallpaperDrawerOpen, setWallpaperDrawerOpen] = useState(false);
  const [bookmarkModalOpen, setBookmarkModalOpen] = useState(false);
  const [editingShortcutId, setEditingShortcutId] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [undoItem, setUndoItem] = useState<RemovedWidgetUndo | null>(null);
  const [contextMenuTarget, setContextMenuTarget] = useState<ContextMenuTarget | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Sync dark theme class with wallpaper themeTone
  useEffect(() => {
    const root = document.documentElement;
    if (workspace.wallpaper.themeTone === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [workspace.wallpaper.themeTone]);

  // Auto-save workspace state to localStorage
  useEffect(() => {
    const result = saveWorkspaceState(workspace);
    setStorageError(result.ok ? null : (result.error ?? null));
  }, [workspace]);

  // Escape closes drawers/modals or exits edit mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (contextMenuTarget) {
        setContextMenuTarget(null);
      } else if (bookmarkModalOpen) {
        setBookmarkModalOpen(false);
      } else if (editingShortcutId) {
        setEditingShortcutId(null);
      } else if (addDrawerOpen) {
        setAddDrawerOpen(false);
      } else if (wallpaperDrawerOpen) {
        setWallpaperDrawerOpen(false);
      } else if (isEditMode) {
        setIsEditMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [contextMenuTarget, bookmarkModalOpen, editingShortcutId, addDrawerOpen, wallpaperDrawerOpen, isEditMode]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const shortcutsList = useMemo(
    () =>
      workspace.widgets.filter(
        (w): w is ShortcutWidgetItem => w.type === 'shortcut'
      ),
    [workspace.widgets]
  );

  const handleReorder = (fromIndex: number, toIndex: number) => {
    setWorkspace((prev) => {
      const next = [...prev.widgets];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return prev;
      next.splice(toIndex, 0, moved);
      return { ...prev, widgets: next };
    });
  };

  const handleMoveToFront = (id: string) => {
    const fromIndex = workspace.widgets.findIndex((w) => w.id === id);
    if (fromIndex > 0) {
      handleReorder(fromIndex, 0);
    }
  };

  const handleChangeSize = (id: string, size: WidgetSize) => {
    setWorkspace((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, size } : w)),
    }));
  };

  const handleUpdateWidget = (updated: WidgetItem) => {
    setWorkspace((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === updated.id ? updated : w)),
    }));
  };

  const handleAddWidget = (widget: WidgetItem) => {
    setWorkspace((prev) => ({
      ...prev,
      widgets: [...prev.widgets, widget],
    }));
  };

  const handleBatchImportShortcuts = (newWidgets: ShortcutWidgetItem[]) => {
    setWorkspace((prev) => ({
      ...prev,
      widgets: [...prev.widgets, ...newWidgets],
    }));
  };

  const handleRemoveWidget = (id: string) => {
    setWorkspace((prev) => {
      const index = prev.widgets.findIndex((w) => w.id === id);
      if (index === -1) return prev;
      const removed = prev.widgets[index];
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      setUndoItem({ widget: removed, index });
      undoTimerRef.current = window.setTimeout(() => {
        setUndoItem(null);
      }, 5000);

      return {
        ...prev,
        widgets: prev.widgets.filter((w) => w.id !== id),
      };
    });
  };

  const handleUndoRemove = () => {
    if (!undoItem) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setWorkspace((prev) => {
      const next = [...prev.widgets];
      const safeIndex = Math.min(undoItem.index, next.length);
      next.splice(safeIndex, 0, undoItem.widget);
      return { ...prev, widgets: next };
    });
    setUndoItem(null);
  };

  const handleSaveShortcut = (id: string, config: ShortcutConfig, size: WidgetSize) => {
    setWorkspace((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) =>
        w.id === id && w.type === 'shortcut' ? { ...w, config, size } : w
      ),
    }));
  };

  const handleResetLayout = () => {
    setWorkspace((prev) => ({
      ...prev,
      widgets: createDefaultWidgets(),
    }));
    setIsEditMode(false);
  };

  const handleWorkspaceContextMenu = (e: React.MouseEvent) => {
    const targetEl = e.target as HTMLElement | null;
    if (!targetEl) return;

    // Preserve native copy/paste context menu inside inputs, textareas, and dialogs
    if (
      targetEl.closest('input, textarea, [contenteditable="true"], [role="dialog"]')
    ) {
      return;
    }

    e.preventDefault();

    const cardEl = targetEl.closest('[data-widget-id]') as HTMLElement | null;
    if (cardEl) {
      const widgetId = cardEl.dataset.widgetId;
      const idx = workspace.widgets.findIndex((w) => w.id === widgetId);
      const widget = idx !== -1 ? workspace.widgets[idx] : null;
      if (widget) {
        setContextMenuTarget({
          kind: 'widget',
          widget,
          isFirst: idx === 0,
          x: e.clientX,
          y: e.clientY,
        });
        return;
      }
    }

    setContextMenuTarget({
      kind: 'canvas',
      x: e.clientX,
      y: e.clientY,
    });
  };

  const editingShortcut =
    (workspace.widgets.find(
      (w) => w.id === editingShortcutId && w.type === 'shortcut'
    ) as ShortcutWidgetItem | undefined) ?? null;

  const hasImageWallpaper = workspace.wallpaper.mode !== 'solid';

  return (
    <div
      onContextMenu={handleWorkspaceContextMenu}
      className="relative min-h-screen w-full overflow-x-hidden transition-colors duration-200"
      style={{
        backgroundColor:
          workspace.wallpaper.mode === 'solid'
            ? workspace.wallpaper.value
            : workspace.wallpaper.themeTone === 'dark'
              ? '#0B0D11'
              : '#FAFAFA',
      }}
    >
      {/* Image Wallpaper Backdrop */}
      {hasImageWallpaper && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <img
            src={workspace.wallpaper.value}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 transition-opacity duration-200"
            style={{
              backgroundColor:
                workspace.wallpaper.themeTone === 'dark'
                  ? `rgba(9, 9, 11, ${workspace.wallpaper.scrimOpacity / 100})`
                  : `rgba(255, 255, 255, ${workspace.wallpaper.scrimOpacity / 100})`,
            }}
          />
        </div>
      )}

      {/* Main Workspace Content */}
      <div className="relative z-10 min-h-screen flex flex-col">
        <TopBar
          isEditMode={isEditMode}
          onToggleEditMode={() => setIsEditMode((prev) => !prev)}
          onOpenAddDrawer={() => setAddDrawerOpen(true)}
          onOpenWallpaperDrawer={() => setWallpaperDrawerOpen(true)}
          hasImageWallpaper={hasImageWallpaper}
        />

        <main className="flex-1 flex flex-col justify-start pt-4 sm:pt-8">
          <SearchBar
            engineId={workspace.searchEngineId}
            openInNewTab={workspace.openSearchInNewTab}
            shortcuts={shortcutsList}
            onChangeEngine={(searchEngineId) =>
              setWorkspace((prev) => ({ ...prev, searchEngineId }))
            }
            onToggleOpenInNewTab={() =>
              setWorkspace((prev) => ({
                ...prev,
                openSearchInNewTab: !prev.openSearchInNewTab,
              }))
            }
            hasImageWallpaper={hasImageWallpaper}
          />

          <WidgetGrid
            widgets={workspace.widgets}
            isEditMode={isEditMode}
            hasImageWallpaper={hasImageWallpaper}
            onReorder={handleReorder}
            onChangeSize={handleChangeSize}
            onUpdateWidget={handleUpdateWidget}
            onRemoveWidget={handleRemoveWidget}
            onEditShortcut={(id) => setEditingShortcutId(id)}
            onOpenAddDrawer={() => setAddDrawerOpen(true)}
          />
        </main>
      </div>

      {/* Custom Right-Click Context Menu */}
      <ContextMenu
        target={contextMenuTarget}
        isEditMode={isEditMode}
        themeTone={workspace.wallpaper.themeTone}
        onClose={() => setContextMenuTarget(null)}
        onOpenAddDrawer={() => setAddDrawerOpen(true)}
        onOpenWallpaperDrawer={() => setWallpaperDrawerOpen(true)}
        onToggleEditMode={() => setIsEditMode((prev) => !prev)}
        onToggleThemeTone={() =>
          setWorkspace((prev) => ({
            ...prev,
            wallpaper: {
              ...prev.wallpaper,
              themeTone: prev.wallpaper.themeTone === 'light' ? 'dark' : 'light',
            },
          }))
        }
        onEditShortcut={(id) => setEditingShortcutId(id)}
        onChangeSize={handleChangeSize}
        onMoveToFront={handleMoveToFront}
        onRemoveWidget={handleRemoveWidget}
        onUpdateWidget={handleUpdateWidget}
      />

      {/* Drawers & Modals */}
      <AddWidgetDrawer
        open={addDrawerOpen}
        workspace={workspace}
        onClose={() => setAddDrawerOpen(false)}
        onAddWidget={handleAddWidget}
        onImportWorkspace={(nextState) => setWorkspace(nextState)}
        onOpenBookmarkImport={() => setBookmarkModalOpen(true)}
        onResetLayout={handleResetLayout}
      />

      <BookmarkImportModal
        open={bookmarkModalOpen}
        existingWidgets={workspace.widgets}
        onClose={() => setBookmarkModalOpen(false)}
        onBatchImport={handleBatchImportShortcuts}
      />

      <WallpaperDrawer
        open={wallpaperDrawerOpen}
        wallpaper={workspace.wallpaper}
        storageError={storageError}
        onClose={() => setWallpaperDrawerOpen(false)}
        onChangeWallpaper={(wallpaper) =>
          setWorkspace((prev) => ({ ...prev, wallpaper }))
        }
      />

      <ShortcutModal
        key={editingShortcut?.id ?? 'none'}
        widget={editingShortcut}
        onClose={() => setEditingShortcutId(null)}
        onSave={handleSaveShortcut}
      />

      {/* Undo Remove Toast */}
      {undoItem && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 shadow-lg text-xs font-medium"
        >
          <span>已移除组件</span>
          <button
            type="button"
            onClick={handleUndoRemove}
            className="inline-flex items-center gap-1 underline underline-offset-2 hover:opacity-80 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>撤销</span>
          </button>
          <button
            type="button"
            onClick={() => setUndoItem(null)}
            aria-label="关闭提示"
            className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
