import { ArrowUpRight, Pencil } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ShortcutConfig, WidgetSize } from '../../types/workspace';
import { buildIconCandidates } from '../../utils/siteMeta';
import { extractDomain, normalizeUrl } from '../../utils/storage';

interface ShortcutWidgetProps {
  config: ShortcutConfig;
  size: WidgetSize;
  isEditMode: boolean;
  onEdit: () => void;
}

export function ShortcutWidget({ config, size, isEditMode, onEdit }: ShortcutWidgetProps) {
  const [candidateIndex, setCandidateIndex] = useState(0);

  const candidates = useMemo(
    () => (config.iconMode === 'auto' ? buildIconCandidates(config.url, config.iconUrl) : []),
    [config.url, config.iconUrl, config.iconMode]
  );

  useEffect(() => {
    setCandidateIndex(0);
  }, [config.url, config.iconUrl, config.iconMode]);

  const normalizedHref = normalizeUrl(config.url);
  const domain = extractDomain(config.url);
  const activeIconUrl = candidates[candidateIndex] ?? '';
  const initialChar = (config.title.trim() || domain || '?').charAt(0).toUpperCase();
  const showFavicon = config.iconMode === 'auto' && Boolean(activeIconUrl);

  const iconTile = (
    <div
      className={`relative flex items-center justify-center rounded-xl shrink-0 overflow-hidden border border-zinc-200/80 dark:border-zinc-700/80 ${
        size === '2x2' ? 'w-14 h-14' : 'w-11 h-11'
      }`}
      style={{ backgroundColor: showFavicon ? '#FFFFFF' : config.accentColor }}
    >
      {showFavicon ? (
        <img
          key={activeIconUrl}
          src={activeIconUrl}
          alt={config.title}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setCandidateIndex((prev) => prev + 1)}
          className="w-6 h-6 object-contain select-none"
        />
      ) : (
        <span
          className={`font-display font-bold text-white select-none ${
            size === '2x2' ? 'text-xl' : 'text-base'
          }`}
        >
          {initialChar}
        </span>
      )}
    </div>
  );

  const content =
    size === '1x1' ? (
      <div className="h-full flex flex-col items-center justify-center gap-2 text-center">
        {iconTile}
        <span className="w-full text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate px-1">
          {config.title}
        </span>
      </div>
    ) : size === '2x1' ? (
      <div className="h-full flex items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          {iconTile}
          <div className="min-w-0">
            <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
              {config.title}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
              {domain}
            </div>
          </div>
        </div>
        {isEditMode ? (
          <Pencil className="w-4 h-4 text-zinc-400 shrink-0" />
        ) : (
          <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors shrink-0" />
        )}
      </div>
    ) : (
      <div className="h-full flex flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          {iconTile}
          {isEditMode ? (
            <Pencil className="w-4 h-4 text-zinc-400 shrink-0" />
          ) : (
            <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-100 transition-colors shrink-0" />
          )}
        </div>
        <div className="min-w-0 pt-3 border-t border-zinc-200/80 dark:border-zinc-800">
          <div className="text-base font-semibold text-zinc-950 dark:text-zinc-50 truncate">
            {config.title}
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-1">
            {domain}
          </div>
        </div>
      </div>
    );

  if (isEditMode) {
    return (
      <button
        type="button"
        onClick={onEdit}
        aria-label={`编辑快捷图标：${config.title}`}
        className="w-full h-full text-left cursor-pointer focus-visible:outline-none"
      >
        {content}
      </button>
    );
  }

  return (
    <a
      href={normalizedHref}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      aria-label={`打开 ${config.title}`}
      className="group block w-full h-full focus-visible:outline-none"
    >
      {content}
    </a>
  );
}
