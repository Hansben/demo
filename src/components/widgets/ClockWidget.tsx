import { useEffect, useState } from 'react';
import type { ClockConfig, WidgetSize } from '../../types/workspace';

interface ClockWidgetProps {
  config: ClockConfig;
  size: WidgetSize;
  isEditMode: boolean;
  onUpdateConfig: (next: ClockConfig) => void;
}

const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function ClockWidget({ config, size, isEditMode, onUpdateConfig }: ClockWidgetProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hoursRaw = now.getHours();
  const displayHour = config.use24Hour
    ? hoursRaw
    : hoursRaw % 12 === 0
      ? 12
      : hoursRaw % 12;
  const hh = String(displayHour).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const periodLabel = hoursRaw >= 12 ? 'PM' : 'AM';

  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const weekday = WEEKDAYS_ZH[now.getDay()];

  if (size === '1x1') {
    return (
      <div className="h-full flex flex-col justify-between">
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>{weekday}</span>
          {!config.use24Hour && <span className="font-mono-tabular">{periodLabel}</span>}
        </div>
        <div className="font-mono-tabular text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          {hh}:{mm}
        </div>
        <div className="text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400">
          {month}月{day}日
        </div>
      </div>
    );
  }

  if (size === '2x1') {
    return (
      <div className="h-full flex items-center justify-between gap-4">
        <div className="flex flex-col justify-center min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-tabular text-4xl sm:text-[42px] leading-none font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {hh}:{mm}
            </span>
            {config.showSeconds && (
              <span className="font-mono-tabular text-lg font-medium text-zinc-400 dark:text-zinc-500">
                :{ss}
              </span>
            )}
            {!config.use24Hour && (
              <span className="ml-1 text-xs font-mono-tabular font-medium text-zinc-500 dark:text-zinc-400">
                {periodLabel}
              </span>
            )}
          </div>
          {config.showDate && (
            <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-mono-tabular">{year}年{month}月{day}日</span>
              <span aria-hidden="true">·</span>
              <span>{weekday}</span>
            </div>
          )}
        </div>

        {isEditMode && (
          <div className="flex flex-col gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onUpdateConfig({ ...config, use24Hour: !config.use24Hour })}
              className="px-2.5 py-1 text-xs font-medium rounded border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
            >
              {config.use24Hour ? '24小时制' : '12小时制'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateConfig({ ...config, showSeconds: !config.showSeconds })}
              className="px-2.5 py-1 text-xs font-medium rounded border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
            >
              {config.showSeconds ? '隐藏秒数' : '显示秒数'}
            </button>
          </div>
        )}
      </div>
    );
  }

  // 2x2 large typographic clock
  return (
    <div className="h-full flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <div className="flex items-center gap-2">
          <span>本地时间</span>
          {!config.use24Hour && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{periodLabel}</span>
            </>
          )}
        </div>
        {isEditMode && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateConfig({ ...config, use24Hour: !config.use24Hour })}
              className="px-2 py-0.5 text-xs rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {config.use24Hour ? '24h' : '12h'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateConfig({ ...config, showSeconds: !config.showSeconds })}
              className="px-2 py-0.5 text-xs rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {config.showSeconds ? '秒:开' : '秒:关'}
            </button>
          </div>
        )}
      </div>

      <div className="my-auto">
        <div className="flex items-baseline gap-2">
          <span className="font-mono-tabular text-5xl sm:text-6xl leading-none font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {hh}:{mm}
          </span>
          {config.showSeconds && (
            <span className="font-mono-tabular text-2xl font-medium text-zinc-400 dark:text-zinc-500">
              {ss}
            </span>
          )}
        </div>
      </div>

      {config.showDate && (
        <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between text-sm text-zinc-600 dark:text-zinc-400">
          <span className="font-mono-tabular">{year}年{month}月{day}日</span>
          <span className="font-medium text-zinc-900 dark:text-zinc-200">{weekday}</span>
        </div>
      )}
    </div>
  );
}
