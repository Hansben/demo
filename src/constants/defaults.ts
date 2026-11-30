import type { SearchEngine, ThemeTone, WallpaperConfig, WidgetItem, WorkspaceState } from '../types/workspace';

export const SEARCH_ENGINES: SearchEngine[] = [
  {
    id: 'google',
    name: 'Google',
    shortLabel: 'G',
    placeholder: '使用 Google 搜索或输入网址...',
    searchUrlTemplate: 'https://www.google.com/search?q={query}',
  },
  {
    id: 'bing',
    name: 'Bing',
    shortLabel: 'B',
    placeholder: '使用 Bing 搜索或输入网址...',
    searchUrlTemplate: 'https://www.bing.com/search?q={query}',
  },
  {
    id: 'baidu',
    name: '百度',
    shortLabel: '百',
    placeholder: '使用 百度 搜索或输入网址...',
    searchUrlTemplate: 'https://www.baidu.com/s?wd={query}',
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    shortLabel: 'D',
    placeholder: '使用 DuckDuckGo 隐私搜索...',
    searchUrlTemplate: 'https://duckduckgo.com/?q={query}',
  },
  {
    id: 'github',
    name: 'GitHub',
    shortLabel: 'GH',
    placeholder: '搜索 GitHub 仓库与代码...',
    searchUrlTemplate: 'https://github.com/search?q={query}',
  },
];

export interface SolidPreset {
  id: string;
  name: string;
  color: string;
  themeTone: ThemeTone;
}

export const SOLID_WALLPAPER_PRESETS: SolidPreset[] = [
  { id: 'paper-white', name: '纯净纸白', color: '#FAFAFA', themeTone: 'light' },
  { id: 'warm-alabaster', name: '暖石留白', color: '#F4F3EF', themeTone: 'light' },
  { id: 'cool-mist', name: '冷雾浅灰', color: '#EEF1F4', themeTone: 'light' },
  { id: 'ink-obsidian', name: '极夜纯墨', color: '#0B0D11', themeTone: 'dark' },
];

export interface ImagePreset {
  id: string;
  name: string;
  src: string;
  defaultThemeTone: ThemeTone;
  defaultScrim: number;
}

export const IMAGE_WALLPAPER_PRESETS: ImagePreset[] = [
  {
    id: 'arch-white',
    name: '光影素墙',
    src: '/src/assets/images/wallpaper_architectural_white_1796010893963.jpg',
    defaultThemeTone: 'light',
    defaultScrim: 10,
  },
  {
    id: 'mist-alpine',
    name: '晨雾远山',
    src: '/src/assets/images/wallpaper_mist_alpine_1796010894434.jpg',
    defaultThemeTone: 'light',
    defaultScrim: 12,
  },
  {
    id: 'warm-dune',
    name: '静谧沙丘',
    src: '/src/assets/images/wallpaper_warm_dune_1796010895201.jpg',
    defaultThemeTone: 'light',
    defaultScrim: 10,
  },
  {
    id: 'obsidian-geom',
    name: '暗夜曲线',
    src: '/src/assets/images/wallpaper_obsidian_geometry_1796010895096.jpg',
    defaultThemeTone: 'dark',
    defaultScrim: 30,
  },
];

export const SHORTCUT_ACCENT_COLORS = [
  '#18181B',
  '#2563EB',
  '#0D9488',
  '#D97706',
  '#DC2626',
  '#4F46E5',
  '#475569',
];

export const DEFAULT_WALLPAPER: WallpaperConfig = {
  mode: 'solid',
  value: '#FAFAFA',
  scrimOpacity: 15,
  themeTone: 'light',
};

export function createDefaultWidgets(): WidgetItem[] {
  const now = Date.now();
  return [
    {
      id: 'w-clock-default',
      type: 'clock',
      size: '2x1',
      config: {
        use24Hour: true,
        showSeconds: true,
        showDate: true,
      },
    },
    {
      id: 'w-shortcut-github',
      type: 'shortcut',
      size: '1x1',
      config: {
        title: 'GitHub',
        url: 'https://github.com',
        accentColor: '#18181B',
        iconMode: 'auto',
      },
    },
    {
      id: 'w-shortcut-notion',
      type: 'shortcut',
      size: '1x1',
      config: {
        title: 'Notion',
        url: 'https://www.notion.so',
        accentColor: '#18181B',
        iconMode: 'auto',
      },
    },
    {
      id: 'w-shortcut-figma',
      type: 'shortcut',
      size: '1x1',
      config: {
        title: 'Figma',
        url: 'https://www.figma.com',
        accentColor: '#4F46E5',
        iconMode: 'auto',
      },
    },
    {
      id: 'w-shortcut-bilibili',
      type: 'shortcut',
      size: '1x1',
      config: {
        title: 'Bilibili',
        url: 'https://www.bilibili.com',
        accentColor: '#2563EB',
        iconMode: 'auto',
      },
    },
    {
      id: 'w-note-default',
      type: 'note',
      size: '2x2',
      config: {
        title: '随手记',
        content: '保持专注，少即是多。\n\n• 点击右上角「编辑布局」可拖拽调序或切换卡片尺寸\n• 按下 / 键快速聚焦顶部搜索框',
        updatedAt: now,
      },
    },
    {
      id: 'w-shortcut-zhihu',
      type: 'shortcut',
      size: '1x1',
      config: {
        title: '知乎',
        url: 'https://www.zhihu.com',
        accentColor: '#2563EB',
        iconMode: 'auto',
      },
    },
    {
      id: 'w-shortcut-translate',
      type: 'shortcut',
      size: '1x1',
      config: {
        title: 'Google 翻译',
        url: 'https://translate.google.com',
        accentColor: '#0D9488',
        iconMode: 'auto',
      },
    },
    {
      id: 'w-shortcut-mdn',
      type: 'shortcut',
      size: '2x1',
      config: {
        title: 'MDN Web Docs',
        url: 'https://developer.mozilla.org',
        accentColor: '#475569',
        iconMode: 'auto',
      },
    },
  ];
}

export function createDefaultWorkspaceState(): WorkspaceState {
  return {
    widgets: createDefaultWidgets(),
    searchEngineId: 'google',
    openSearchInNewTab: true,
    wallpaper: { ...DEFAULT_WALLPAPER },
  };
}
