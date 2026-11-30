import { Check, Image as ImageIcon, LayoutGrid, Plus } from 'lucide-react';

interface TopBarProps {
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onOpenAddDrawer: () => void;
  onOpenWallpaperDrawer: () => void;
  hasImageWallpaper: boolean;
}

export function TopBar({
  isEditMode,
  onToggleEditMode,
  onOpenAddDrawer,
  onOpenWallpaperDrawer,
  hasImageWallpaper,
}: TopBarProps) {
  const surfaceClass = hasImageWallpaper
    ? 'bg-white/85 dark:bg-zinc-950/80 backdrop-blur-md border-zinc-200/80 dark:border-zinc-800/80'
    : 'bg-white/90 dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800';

  return (
    <header className="relative z-20 w-full max-w-[1200px] mx-auto px-6 pt-6 pb-2 flex items-center justify-between gap-8">
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0">
          LiteTab
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenAddDrawer}
          className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${surfaceClass} text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>添加组件</span>
        </button>

        <button
          type="button"
          onClick={onOpenWallpaperDrawer}
          className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${surfaceClass} text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800`}
        >
          <ImageIcon className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">壁纸</span>
        </button>

        <button
          type="button"
          onClick={onToggleEditMode}
          aria-pressed={isEditMode}
          className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            isEditMode
              ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-zinc-50 dark:text-zinc-950 dark:border-zinc-50'
              : `${surfaceClass} text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800`
          }`}
        >
          {isEditMode ? (
            <>
              <Check className="w-4 h-4 shrink-0" />
              <span>完成</span>
            </>
          ) : (
            <>
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>编辑布局</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
