import { ArrowRight, ArrowUpRight, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SEARCH_ENGINES } from '../constants/defaults';
import type { SearchEngineId, ShortcutWidgetItem } from '../types/workspace';
import { fetchSearchSuggestions } from '../utils/siteMeta';
import { extractDomain, isValidHttpUrl, normalizeUrl } from '../utils/storage';

interface SearchBarProps {
  engineId: SearchEngineId;
  openInNewTab: boolean;
  shortcuts: ShortcutWidgetItem[];
  onChangeEngine: (id: SearchEngineId) => void;
  onToggleOpenInNewTab: () => void;
  hasImageWallpaper: boolean;
}

type SuggestionEntry =
  | { kind: 'shortcut'; id: string; title: string; domain: string; url: string }
  | { kind: 'query'; text: string };

export function SearchBar({
  engineId,
  openInNewTab,
  shortcuts,
  onChangeEngine,
  onToggleOpenInNewTab,
  hasImageWallpaper,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [remoteSuggestions, setRemoteSuggestions] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeEngine = SEARCH_ENGINES.find((e) => e.id === engineId) ?? SEARCH_ENGINES[0];

  // Match local shortcut widgets immediately
  const matchedShortcuts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return shortcuts
      .filter((item) => {
        const title = item.config.title.toLowerCase();
        const domain = extractDomain(item.config.url).toLowerCase();
        return title.includes(q) || domain.includes(q);
      })
      .slice(0, 3);
  }, [query, shortcuts]);

  // Fetch online search suggestions (debounced)
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed || !isInputFocused || menuOpen) {
      setRemoteSuggestions([]);
      setActiveIndex(-1);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const results = await fetchSearchSuggestions(trimmed, engineId, controller.signal);
      if (!controller.signal.aborted) {
        setRemoteSuggestions(results);
        setActiveIndex(-1);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, engineId, isInputFocused, menuOpen]);

  const suggestionsList: SuggestionEntry[] = useMemo(() => {
    const entries: SuggestionEntry[] = matchedShortcuts.map((s) => ({
      kind: 'shortcut',
      id: s.id,
      title: s.config.title,
      domain: extractDomain(s.config.url),
      url: normalizeUrl(s.config.url),
    }));

    const seenTexts = new Set<string>();
    for (const text of remoteSuggestions) {
      const lower = text.toLowerCase();
      if (!seenTexts.has(lower)) {
        seenTexts.add(lower);
        entries.push({ kind: 'query', text });
      }
    }
    return entries;
  }, [matchedShortcuts, remoteSuggestions]);

  const showSuggestions =
    isInputFocused && !menuOpen && query.trim().length > 0 && suggestionsList.length > 0;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (
        (e.key === '/' && !inInput) ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        if (isInputFocused) {
          setIsInputFocused(false);
          setActiveIndex(-1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, isInputFocused]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setIsInputFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navigateToUrl = (destination: string) => {
    setIsInputFocused(false);
    setActiveIndex(-1);
    if (openInNewTab) {
      window.open(destination, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = destination;
    }
  };

  const executeSearch = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }

    const looksLikeDomain =
      !/\s/.test(trimmed) &&
      (/^https?:\/\//i.test(trimmed) ||
        /^[a-zA-Z0-9-]+(\.[a-zA-Z]{2,})+(\/.*)?$/.test(trimmed)) &&
      isValidHttpUrl(trimmed);

    const destination = looksLikeDomain
      ? normalizeUrl(trimmed)
      : activeEngine.searchUrlTemplate.replace('{query}', encodeURIComponent(trimmed));

    navigateToUrl(destination);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showSuggestions && activeIndex >= 0 && activeIndex < suggestionsList.length) {
      const selected = suggestionsList[activeIndex];
      if (selected.kind === 'shortcut') {
        navigateToUrl(selected.url);
      } else {
        setQuery(selected.text);
        executeSearch(selected.text);
      }
      return;
    }
    executeSearch(query);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1 >= suggestionsList.length ? 0 : prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 < -1 ? suggestionsList.length - 1 : prev - 1));
    }
  };

  const surfaceClass = hasImageWallpaper
    ? 'bg-white/92 dark:bg-zinc-950/88 backdrop-blur-md border-zinc-200/90 dark:border-zinc-800/90 shadow-sm'
    : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800';

  return (
    <section
      aria-label="快捷搜索"
      className="relative z-30 w-full max-w-[720px] mx-auto px-6 pt-8 pb-8"
    >
      <div ref={containerRef} className="relative">
        <form
          onSubmit={handleSubmit}
          className={`flex items-center w-full rounded-xl border transition-all duration-150 focus-within:border-zinc-950 dark:focus-within:border-zinc-300 ${surfaceClass}`}
        >
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setIsInputFocused(false);
              }}
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label={`当前搜索引擎：${activeEngine.name}，点击切换`}
              className="flex items-center gap-2 pl-4 pr-3 py-3.5 min-h-[52px] text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors border-r border-zinc-200 dark:border-zinc-800 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 rounded-l-xl"
            >
              <span className="font-mono-tabular text-xs font-semibold w-6 h-6 inline-flex items-center justify-center rounded-md bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950">
                {activeEngine.shortLabel}
              </span>
              <span className="hidden sm:inline">{activeEngine.name}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-500 transition-transform duration-150 ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {menuOpen && (
              <div
                role="listbox"
                aria-label="选择搜索引擎"
                className="absolute left-0 top-full mt-2 w-60 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl py-1.5 z-50"
              >
                <div className="px-3 py-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  搜索引擎
                </div>
                {SEARCH_ENGINES.map((engine) => {
                  const selected = engine.id === activeEngine.id;
                  return (
                    <button
                      key={engine.id}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onChangeEngine(engine.id);
                        setMenuOpen(false);
                        inputRef.current?.focus();
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'bg-zinc-100 dark:bg-zinc-800 font-semibold text-zinc-950 dark:text-zinc-50'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="font-mono-tabular text-[11px] font-semibold w-5 h-5 inline-flex items-center justify-center rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100">
                          {engine.shortLabel}
                        </span>
                        <span>{engine.name}</span>
                      </span>
                      {selected && (
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">当前</span>
                      )}
                    </button>
                  );
                })}
                <div className="my-1.5 border-t border-zinc-200 dark:border-zinc-800" />
                <button
                  type="button"
                  onClick={onToggleOpenInNewTab}
                  className="w-full flex items-center justify-between px-3 py-2 text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 cursor-pointer"
                >
                  <span>新标签页打开结果</span>
                  <span
                    className={`font-medium ${
                      openInNewTab ? 'text-zinc-950 dark:text-zinc-50' : 'text-zinc-400'
                    }`}
                  >
                    {openInNewTab ? '开启' : '关闭'}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div className="relative flex-1 flex items-center min-w-0">
            <Search className="w-4 h-4 text-zinc-400 ml-3.5 shrink-0 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => {
                setIsInputFocused(true);
                setMenuOpen(false);
              }}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder={activeEngine.placeholder}
              aria-label="搜索关键词或输入网址"
              autoComplete="off"
              className="w-full bg-transparent px-3 py-3.5 text-[15px] text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none"
            />
            {query.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setRemoteSuggestions([]);
                  inputRef.current?.focus();
                }}
                aria-label="清空搜索内容"
                className="p-2 mr-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <span className="hidden md:inline-block pr-3 text-xs font-mono-tabular text-zinc-400 dark:text-zinc-500 select-none shrink-0">
                /
              </span>
            )}
          </div>

          <button
            type="submit"
            aria-label="执行搜索"
            className="mr-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span className="hidden sm:inline">搜索</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Live Search Suggestions & Matching Shortcuts Dropdown */}
        {showSuggestions && (
          <div
            role="listbox"
            aria-label="搜索建议"
            className="absolute left-0 right-0 top-full mt-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl py-1.5 z-50 overflow-hidden"
          >
            {suggestionsList.map((entry, idx) => {
              const isHighlighted = idx === activeIndex;
              if (entry.kind === 'shortcut') {
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => navigateToUrl(entry.url)}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50'
                        : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ArrowUpRight className="w-4 h-4 text-zinc-400 shrink-0" />
                      <span className="font-medium truncate">{entry.title}</span>
                      <span className="text-xs text-zinc-400 dark:text-zinc-500 truncate">
                        {entry.domain}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0">
                      直达图标
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={`q-${entry.text}`}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setQuery(entry.text);
                    executeSearch(entry.text);
                  }}
                  className={`w-full flex items-center gap-2.5 px-4 py-2 text-left text-sm transition-colors cursor-pointer ${
                    isHighlighted
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-medium'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="truncate">{entry.text}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
