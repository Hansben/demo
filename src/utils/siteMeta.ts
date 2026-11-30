import { extractDomain, normalizeUrl } from './storage';

export interface SiteMetadata {
  title: string;
  iconUrl: string;
  domain: string;
}

const KNOWN_SITE_NAMES: Record<string, string> = {
  'github.com': 'GitHub',
  'bilibili.com': '哔哩哔哩',
  'zhihu.com': '知乎',
  'youtube.com': 'YouTube',
  'notion.so': 'Notion',
  'figma.com': 'Figma',
  'google.com': 'Google',
  'baidu.com': '百度',
  'taobao.com': '淘宝',
  'jd.com': '京东',
  'weibo.com': '微博',
  'douban.com': '豆瓣',
  'v2ex.com': 'V2EX',
  'juejin.cn': '稀土掘金',
  'xiaohongshu.com': '小红书',
  'chatgpt.com': 'ChatGPT',
  'claude.ai': 'Claude',
  'vercel.com': 'Vercel',
  'npmjs.com': 'npm',
  'stackoverflow.com': 'Stack Overflow',
  'wikipedia.org': 'Wikipedia',
  'developer.mozilla.org': 'MDN Web Docs',
  'translate.google.com': 'Google 翻译',
  'twitter.com': 'X',
  'x.com': 'X',
  'reddit.com': 'Reddit',
  'linear.app': 'Linear',
  'feishu.cn': '飞书',
  'yuque.com': '语雀',
  'csdn.net': 'CSDN',
  'gitee.com': 'Gitee',
};

export function inferSiteTitleFromDomain(rawUrl: string): string {
  const domain = extractDomain(rawUrl).toLowerCase();
  if (KNOWN_SITE_NAMES[domain]) {
    return KNOWN_SITE_NAMES[domain];
  }
  const parts = domain.split('.');
  const primary = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  if (!primary) return domain;
  return primary.charAt(0).toUpperCase() + primary.slice(1);
}

function parseHtmlInBrowser(html: string, baseUrl: string): { title: string; iconUrl: string } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const rawTitle =
    doc.querySelector('title')?.textContent?.trim() ||
    doc.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim() ||
    doc.querySelector('meta[name="application-name"]')?.getAttribute('content')?.trim() ||
    '';

  const cleanTitle = rawTitle.replace(/\s+/g, ' ').slice(0, 80);

  const iconSelectors = [
    'link[rel*="apple-touch-icon"]',
    'link[rel="icon"]',
    'link[rel="shortcut icon"]',
    'link[rel~="icon"]',
  ];

  let iconUrl = '';
  for (const selector of iconSelectors) {
    const href = doc.querySelector(selector)?.getAttribute('href');
    if (href) {
      try {
        const resolved = new URL(href, baseUrl);
        if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
          iconUrl = resolved.toString();
          break;
        }
      } catch {
        // Ignore invalid href
      }
    }
  }

  if (!iconUrl) {
    try {
      iconUrl = `${new URL(baseUrl).origin}/favicon.ico`;
    } catch {
      iconUrl = '';
    }
  }

  return { title: cleanTitle, iconUrl };
}

export function buildIconCandidates(rawUrl: string, primaryIconUrl?: string): string[] {
  const candidates: string[] = [];
  if (primaryIconUrl) {
    candidates.push(primaryIconUrl);
  }
  try {
    const parsed = new URL(normalizeUrl(rawUrl));
    candidates.push(`${parsed.origin}/favicon.ico`);
    candidates.push(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(parsed.hostname)}.ico`);
    candidates.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=128`);
  } catch {
    // Ignore invalid URL
  }
  return Array.from(new Set(candidates));
}

async function decodeResponseText(response: Response): Promise<string> {
  const buffer = await response.arrayBuffer();
  const contentType = response.headers.get('content-type') || '';
  const charsetMatch = contentType.match(/charset=([^;\s]+)/i);
  const headerCharset = charsetMatch?.[1]?.trim().toLowerCase() ?? '';

  if (headerCharset && /gbk|gb2312|gb18030/.test(headerCharset)) {
    return new TextDecoder('gb18030').decode(buffer);
  }

  const utf8Text = new TextDecoder('utf-8').decode(buffer);
  if (!headerCharset) {
    const metaCharset = utf8Text.slice(0, 4096).match(/charset=["']?\s*(gbk|gb2312|gb18030)/i);
    if (metaCharset || utf8Text.includes('\uFFFD')) {
      return new TextDecoder('gb18030').decode(buffer);
    }
  }
  return utf8Text;
}

export async function fetchSiteMetadata(rawUrl: string): Promise<SiteMetadata> {
  const normalized = normalizeUrl(rawUrl);
  const domain = extractDomain(normalized);
  const fallbackTitle = inferSiteTitleFromDomain(normalized);

  let originFavicon = '';
  try {
    originFavicon = `${new URL(normalized).origin}/favicon.ico`;
  } catch {
    originFavicon = '';
  }

  const isExtensionEnv =
    typeof window !== 'undefined' && window.location.protocol === 'chrome-extension:';

  if (isExtensionEnv) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(normalized, { signal: controller.signal });
      const html = (await decodeResponseText(res)).slice(0, 150_000);
      const parsed = parseHtmlInBrowser(html, res.url || normalized);
      return {
        title: parsed.title || fallbackTitle,
        iconUrl: parsed.iconUrl || originFavicon,
        domain,
      };
    } catch {
      return { title: fallbackTitle, iconUrl: originFavicon, domain };
    } finally {
      window.clearTimeout(timeout);
    }
  }

  try {
    const res = await fetch(`/api/site-meta?url=${encodeURIComponent(normalized)}`);
    if (!res.ok) {
      return { title: fallbackTitle, iconUrl: originFavicon, domain };
    }
    const data = (await res.json()) as Partial<SiteMetadata>;
    return {
      title: data.title?.trim() || fallbackTitle,
      iconUrl: data.iconUrl?.trim() || originFavicon,
      domain: data.domain || domain,
    };
  } catch {
    return { title: fallbackTitle, iconUrl: originFavicon, domain };
  }
}

export async function fetchSearchSuggestions(
  query: string,
  engineId: string,
  signal?: AbortSignal
): Promise<string[]> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > 120) return [];

  const isExtensionEnv =
    typeof window !== 'undefined' && window.location.protocol === 'chrome-extension:';

  if (isExtensionEnv) {
    try {
      if (engineId === 'baidu') {
        const res = await fetch(
          `https://www.baidu.com/sugrec?prod=pc&wd=${encodeURIComponent(trimmed)}`,
          { signal }
        );
        if (!res.ok) return [];
        const raw = await decodeResponseText(res);
        const data = JSON.parse(raw) as { g?: Array<{ q?: unknown }> };
        return Array.isArray(data.g)
          ? data.g
              .map((item) => (typeof item?.q === 'string' ? item.q : ''))
              .filter(Boolean)
              .slice(0, 6)
          : [];
      }

      const endpoint =
        engineId === 'duckduckgo'
          ? `https://duckduckgo.com/ac/?q=${encodeURIComponent(trimmed)}&type=list`
          : `https://api.bing.com/osjson.aspx?query=${encodeURIComponent(trimmed)}&mkt=zh-CN`;

      const res = await fetch(endpoint, { signal });
      if (!res.ok) return [];
      const raw = await decodeResponseText(res);
      const data = JSON.parse(raw) as unknown;
      return Array.isArray(data) && Array.isArray(data[1])
        ? data[1].filter((item): item is string => typeof item === 'string').slice(0, 6)
        : [];
    } catch {
      return [];
    }
  }

  try {
    const res = await fetch(
      `/api/suggest?q=${encodeURIComponent(trimmed)}&engine=${encodeURIComponent(engineId)}`,
      { signal }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { suggestions?: unknown };
    return Array.isArray(data.suggestions)
      ? data.suggestions.filter((item): item is string => typeof item === 'string').slice(0, 6)
      : [];
  } catch {
    return [];
  }
}
