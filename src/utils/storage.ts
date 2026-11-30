import { createDefaultWorkspaceState, SEARCH_ENGINES } from '../constants/defaults';
import type { ThemeTone, WidgetItem, WorkspaceState } from '../types/workspace';

const STORAGE_KEY = 'litetab_workspace_v1';

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function isValidWidget(item: unknown): item is WidgetItem {
  if (!item || typeof item !== 'object') return false;
  const record = item as Record<string, unknown>;
  if (typeof record.id !== 'string' || typeof record.type !== 'string') return false;
  if (!['clock', 'note', 'shortcut'].includes(record.type)) return false;
  if (!['1x1', '2x1', '2x2'].includes(String(record.size))) return false;
  if (!record.config || typeof record.config !== 'object') return false;
  return true;
}

export function loadWorkspaceState(): WorkspaceState {
  const fallback = createDefaultWorkspaceState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;

    const validWidgets = Array.isArray(parsed.widgets)
      ? parsed.widgets.filter(isValidWidget)
      : fallback.widgets;

    const validEngine = SEARCH_ENGINES.some((e) => e.id === parsed.searchEngineId)
      ? parsed.searchEngineId!
      : fallback.searchEngineId;

    const wallpaper = parsed.wallpaper && typeof parsed.wallpaper === 'object'
      ? {
          mode: ['solid', 'preset', 'custom'].includes(parsed.wallpaper.mode)
            ? parsed.wallpaper.mode
            : fallback.wallpaper.mode,
          value: typeof parsed.wallpaper.value === 'string' && parsed.wallpaper.value.length > 0
            ? parsed.wallpaper.value
            : fallback.wallpaper.value,
          scrimOpacity:
            typeof parsed.wallpaper.scrimOpacity === 'number'
              ? Math.min(70, Math.max(0, parsed.wallpaper.scrimOpacity))
              : fallback.wallpaper.scrimOpacity,
          themeTone:
            parsed.wallpaper.themeTone === 'dark' || parsed.wallpaper.themeTone === 'light'
              ? parsed.wallpaper.themeTone
              : fallback.wallpaper.themeTone,
        }
      : fallback.wallpaper;

    return {
      widgets: validWidgets,
      searchEngineId: validEngine,
      openSearchInNewTab:
        typeof parsed.openSearchInNewTab === 'boolean'
          ? parsed.openSearchInNewTab
          : fallback.openSearchInNewTab,
      wallpaper,
    };
  } catch {
    return fallback;
  }
}

export function parseAndValidateWorkspaceJson(
  rawJson: string
): { ok: true; state: WorkspaceState } | { ok: false; error: string } {
  const fallback = createDefaultWorkspaceState();
  try {
    const parsed = JSON.parse(rawJson) as Partial<WorkspaceState>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.widgets)) {
      return { ok: false, error: '配置文件格式不正确：缺少有效的组件列表。' };
    }

    const validWidgets = parsed.widgets.filter(isValidWidget);
    if (parsed.widgets.length > 0 && validWidgets.length === 0) {
      return { ok: false, error: '配置文件中的组件数据无效。' };
    }

    const validEngine = SEARCH_ENGINES.some((e) => e.id === parsed.searchEngineId)
      ? parsed.searchEngineId!
      : fallback.searchEngineId;

    const wallpaper =
      parsed.wallpaper && typeof parsed.wallpaper === 'object'
        ? {
            mode: ['solid', 'preset', 'custom'].includes(String(parsed.wallpaper.mode))
              ? parsed.wallpaper.mode!
              : fallback.wallpaper.mode,
            value:
              typeof parsed.wallpaper.value === 'string' && parsed.wallpaper.value.length > 0
                ? parsed.wallpaper.value
                : fallback.wallpaper.value,
            scrimOpacity:
              typeof parsed.wallpaper.scrimOpacity === 'number'
                ? Math.min(70, Math.max(0, parsed.wallpaper.scrimOpacity))
                : fallback.wallpaper.scrimOpacity,
            themeTone:
              parsed.wallpaper.themeTone === 'dark' || parsed.wallpaper.themeTone === 'light'
                ? parsed.wallpaper.themeTone
                : fallback.wallpaper.themeTone,
          }
        : fallback.wallpaper;

    return {
      ok: true,
      state: {
        widgets: validWidgets,
        searchEngineId: validEngine,
        openSearchInNewTab:
          typeof parsed.openSearchInNewTab === 'boolean'
            ? parsed.openSearchInNewTab
            : fallback.openSearchInNewTab,
        wallpaper,
      },
    };
  } catch {
    return { ok: false, error: '无法解析 JSON 文件，请确认文件内容格式正确。' };
  }
}

export function saveWorkspaceState(state: WorkspaceState): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    const isQuotaError =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014);
    return {
      ok: false,
      error: isQuotaError
        ? '本地存储空间不足，请尝试更换较小尺寸的壁纸图片。'
        : '配置保存失败，请检查浏览器存储权限。',
    };
  }
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const normalized = normalizeUrl(raw);
    const parsed = new URL(normalized);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractDomain(rawUrl: string): string {
  try {
    const url = new URL(normalizeUrl(rawUrl));
    return url.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function getFaviconUrl(rawUrl: string): string {
  try {
    const url = new URL(normalizeUrl(rawUrl));
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=128`;
  } catch {
    return '';
  }
}

export function inferThemeToneFromHex(hex: string): ThemeTone {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 'light';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.48 ? 'dark' : 'light';
}

export function compressImageToDataUrl(file: File, maxWidth = 1920, maxHeight = 1080): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('请选择有效的图片文件（JPG / PNG / WebP）。'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取本地图片失败，请重试。'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('无法解析该图片格式。'));
      img.onload = () => {
        let { width, height } = img;
        const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('浏览器不支持画布处理。'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(compressed);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
