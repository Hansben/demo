import express from 'express';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function isPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  }
  if (ipVersion === 6) {
    if (lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractAttr(tag: string, attrName: string): string | null {
  const regex = new RegExp(`${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = tag.match(regex);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? null;
}

function parseMetaFromHtml(html: string, baseUrl: string): { title: string; iconUrl: string } {
  let title = '';
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) {
    title = decodeHtmlEntities(titleMatch[1]).slice(0, 80);
  }

  if (!title) {
    const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
    for (const tag of metaTags) {
      const prop = (extractAttr(tag, 'property') || extractAttr(tag, 'name') || '').toLowerCase();
      if (prop === 'og:title' || prop === 'application-name' || prop === 'twitter:title') {
        const content = extractAttr(tag, 'content');
        if (content) {
          title = decodeHtmlEntities(content).slice(0, 80);
          break;
        }
      }
    }
  }

  let iconUrl = '';
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  const iconCandidates: Array<{ href: string; priority: number }> = [];

  for (const tag of linkTags) {
    const rel = (extractAttr(tag, 'rel') || '').toLowerCase();
    const href = extractAttr(tag, 'href');
    if (!href) continue;
    if (rel.includes('apple-touch-icon')) {
      iconCandidates.push({ href, priority: 3 });
    } else if (rel === 'icon' || rel === 'shortcut icon' || rel.split(/\s+/).includes('icon')) {
      iconCandidates.push({ href, priority: 2 });
    }
  }

  iconCandidates.sort((a, b) => b.priority - a.priority);
  for (const candidate of iconCandidates) {
    try {
      const resolved = new URL(candidate.href, baseUrl);
      if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
        iconUrl = resolved.toString();
        break;
      }
    } catch {
      // Ignore malformed href
    }
  }

  if (!iconUrl) {
    try {
      const origin = new URL(baseUrl).origin;
      iconUrl = `${origin}/favicon.ico`;
    } catch {
      iconUrl = '';
    }
  }

  return { title, iconUrl };
}

async function decodeResponseText(response: globalThis.Response): Promise<string> {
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

async function createServer() {
  const app = express();

  app.get('/api/site-meta', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: '缺少 url 参数' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    } catch {
      res.status(400).json({ error: '无效的网址格式' });
      return;
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      res.status(400).json({ error: '仅支持 HTTP 或 HTTPS 网址' });
      return;
    }

    if (isPrivateHostname(parsedUrl.hostname)) {
      res.status(400).json({ error: '不允许访问本地或内网地址' });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    try {
      const response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
      });

      const finalUrl = response.url || parsedUrl.toString();
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        res.json({
          title: '',
          iconUrl: `${new URL(finalUrl).origin}/favicon.ico`,
          domain: new URL(finalUrl).hostname.replace(/^www\./, ''),
        });
        return;
      }

      const rawText = await decodeResponseText(response);
      const headChunk = rawText.slice(0, 150_000);
      const { title, iconUrl } = parseMetaFromHtml(headChunk, finalUrl);

      res.json({
        title,
        iconUrl,
        domain: new URL(finalUrl).hostname.replace(/^www\./, ''),
      });
    } catch {
      res.json({
        title: '',
        iconUrl: `${parsedUrl.origin}/favicon.ico`,
        domain: parsedUrl.hostname.replace(/^www\./, ''),
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  app.get('/api/suggest', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const engine = typeof req.query.engine === 'string' ? req.query.engine.trim() : 'google';
    if (!query || query.length > 120) {
      res.json({ suggestions: [] });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);

    try {
      if (engine === 'baidu') {
        const endpoint = `https://www.baidu.com/sugrec?prod=pc&wd=${encodeURIComponent(query)}`;
        const response = await fetch(endpoint, {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept: 'application/json',
          },
        });
        if (!response.ok) {
          res.json({ suggestions: [] });
          return;
        }
        const raw = await decodeResponseText(response);
        const data = JSON.parse(raw) as { g?: Array<{ q?: unknown }> };
        const list = Array.isArray(data.g)
          ? data.g
              .map((item) => (typeof item?.q === 'string' ? item.q : ''))
              .filter(Boolean)
              .slice(0, 6)
          : [];
        res.json({ suggestions: list });
        return;
      }

      const endpoint =
        engine === 'duckduckgo'
          ? `https://duckduckgo.com/ac/?q=${encodeURIComponent(query)}&type=list`
          : `https://api.bing.com/osjson.aspx?query=${encodeURIComponent(query)}&mkt=zh-CN`;

      const response = await fetch(endpoint, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        res.json({ suggestions: [] });
        return;
      }

      const raw = await decodeResponseText(response);
      const data = JSON.parse(raw) as unknown;
      const list =
        Array.isArray(data) && Array.isArray(data[1])
          ? data[1].filter((item): item is string => typeof item === 'string').slice(0, 6)
          : [];

      res.json({ suggestions: list });
    } catch {
      res.json({ suggestions: [] });
    } finally {
      clearTimeout(timeout);
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LiteTab server running at http://0.0.0.0:${PORT}`);
  });
}

createServer();
