export type WidgetType = 'clock' | 'note' | 'shortcut';

export type WidgetSize = '1x1' | '2x1' | '2x2';

export interface ClockConfig {
  use24Hour: boolean;
  showSeconds: boolean;
  showDate: boolean;
}

export interface NoteConfig {
  title: string;
  content: string;
  updatedAt: number;
}

export type ShortcutIconMode = 'auto' | 'monogram';

export interface ShortcutConfig {
  title: string;
  url: string;
  accentColor: string;
  iconMode: ShortcutIconMode;
  iconUrl?: string;
}

export type WidgetConfig = ClockConfig | NoteConfig | ShortcutConfig;

export interface WidgetItemBase<T extends WidgetType, C extends WidgetConfig> {
  id: string;
  type: T;
  size: WidgetSize;
  config: C;
}

export type ClockWidgetItem = WidgetItemBase<'clock', ClockConfig>;
export type NoteWidgetItem = WidgetItemBase<'note', NoteConfig>;
export type ShortcutWidgetItem = WidgetItemBase<'shortcut', ShortcutConfig>;

export type WidgetItem = ClockWidgetItem | NoteWidgetItem | ShortcutWidgetItem;

export type SearchEngineId = 'google' | 'bing' | 'baidu' | 'duckduckgo' | 'github';

export interface SearchEngine {
  id: SearchEngineId;
  name: string;
  shortLabel: string;
  placeholder: string;
  searchUrlTemplate: string;
}

export type WallpaperMode = 'solid' | 'preset' | 'custom';
export type ThemeTone = 'light' | 'dark';

export interface WallpaperConfig {
  mode: WallpaperMode;
  value: string; // Hex color for solid, local asset path for preset, data URL for custom
  scrimOpacity: number; // 0 - 70
  themeTone: ThemeTone;
}

export interface WorkspaceState {
  widgets: WidgetItem[];
  searchEngineId: SearchEngineId;
  openSearchInNewTab: boolean;
  wallpaper: WallpaperConfig;
}
