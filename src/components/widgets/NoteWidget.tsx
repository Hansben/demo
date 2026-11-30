import type { NoteConfig, WidgetSize } from '../../types/workspace';

interface NoteWidgetProps {
  config: NoteConfig;
  size: WidgetSize;
  isEditMode: boolean;
  onUpdateConfig: (next: NoteConfig) => void;
}

export function NoteWidget({ config, size, isEditMode, onUpdateConfig }: NoteWidgetProps) {
  const formattedTime = new Date(config.updatedAt).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-zinc-200/80 dark:border-zinc-800 shrink-0">
        <input
          type="text"
          value={config.title}
          onChange={(e) =>
            onUpdateConfig({
              ...config,
              title: e.target.value,
              updatedAt: Date.now(),
            })
          }
          disabled={isEditMode}
          placeholder="便签标题"
          aria-label="便签标题"
          className="w-full bg-transparent text-sm font-semibold text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none truncate disabled:pointer-events-none"
        />
        {size !== '1x1' && (
          <span className="text-[11px] font-mono-tabular text-zinc-400 dark:text-zinc-500 whitespace-nowrap shrink-0">
            {formattedTime}
          </span>
        )}
      </div>

      <textarea
        value={config.content}
        onChange={(e) =>
          onUpdateConfig({
            ...config,
            content: e.target.value,
            updatedAt: Date.now(),
          })
        }
        disabled={isEditMode}
        placeholder="记录灵感、待办或临时备忘..."
        aria-label="便签内容"
        className={`w-full flex-1 min-h-0 resize-none bg-transparent text-zinc-700 dark:text-zinc-300 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none subtle-scroll leading-relaxed disabled:pointer-events-none ${
          size === '1x1' ? 'text-xs' : 'text-sm'
        }`}
      />
    </div>
  );
}
