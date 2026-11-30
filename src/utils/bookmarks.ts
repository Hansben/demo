import { extractDomain, isValidHttpUrl, normalizeUrl } from './storage';

export interface ParsedBookmarkItem {
  id: string;
  title: string;
  url: string;
  domain: string;
  folder: string;
  iconUrl?: string;
}

interface ChromeBookmarkNode {
  id?: string;
  title?: string;
  url?: string;
  children?: ChromeBookmarkNode[];
}

interface ChromeBookmarksApi {
  getTree: (callback: (tree: ChromeBookmarkNode[]) => void) => void;
}

export function canReadChromeBookmarksApi(): boolean {
  const globalChrome = (window as unknown as { chrome?: { bookmarks?: ChromeBookmarksApi } }).chrome;
  return Boolean(globalChrome?.bookmarks && typeof globalChrome.bookmarks.getTree === 'function');
}

export function readChromeBookmarksTree(): Promise<ParsedBookmarkItem[]> {
  return new Promise((resolve, reject) => {
    const globalChrome = (window as unknown as { chrome?: { bookmarks?: ChromeBookmarksApi } }).chrome;
    if (!globalChrome?.bookmarks?.getTree) {
      reject(new Error('当前环境不支持直接读取 Chrome 书签，请改用导出的书签 HTML 文件。'));
      return;
    }

    globalChrome.bookmarks.getTree((tree) => {
      const results: ParsedBookmarkItem[] = [];
      let seq = 0;

      const walk = (nodes: ChromeBookmarkNode[], folderPath: string[]) => {
        for (const node of nodes) {
          if (node.url && isValidHttpUrl(node.url)) {
            const normalized = normalizeUrl(node.url);
            const domain = extractDomain(normalized);
            const cleanTitle = (node.title || '').trim() || domain;
            results.push({
              id: `bm-${seq++}-${node.id ?? ''}`,
              title: cleanTitle,
              url: normalized,
              domain,
              folder: folderPath.length > 0 ? folderPath.join(' / ') : '书签栏',
            });
          } else if (Array.isArray(node.children)) {
            const name = (node.title || '').trim();
            const nextPath = name ? [...folderPath, name] : folderPath;
            walk(node.children, nextPath);
          }
        }
      };

      walk(tree, []);
      resolve(results);
    });
  });
}

export function parseChromeBookmarksHtml(htmlText: string): ParsedBookmarkItem[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlText, 'text/html');
  const results: ParsedBookmarkItem[] = [];
  let seq = 0;

  const walkList = (dlElement: Element, folderPath: string[]) => {
    const children = Array.from(dlElement.children);
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (child.tagName !== 'DT') continue;

      const heading = child.querySelector(':scope > H3');
      const nestedDl = child.querySelector(':scope > DL');
      if (heading && nestedDl) {
        const folderName = heading.textContent?.trim() || '未命名文件夹';
        walkList(nestedDl, [...folderPath, folderName]);
        continue;
      }

      if (heading && !nestedDl) {
        // Some Netscape bookmark files place <DL> as the next sibling of <DT>
        const nextSibling = children[i + 1];
        if (nextSibling && nextSibling.tagName === 'DL') {
          const folderName = heading.textContent?.trim() || '未命名文件夹';
          walkList(nextSibling, [...folderPath, folderName]);
          i++;
          continue;
        }
      }

      const anchor = child.querySelector(':scope > A');
      if (anchor) {
        const href = anchor.getAttribute('HREF') || anchor.getAttribute('href') || '';
        if (!href || !isValidHttpUrl(href)) continue;

        const normalized = normalizeUrl(href);
        const domain = extractDomain(normalized);
        const title = anchor.textContent?.trim() || domain;
        const rawIcon = anchor.getAttribute('ICON') || anchor.getAttribute('icon') || '';
        const iconUrl =
          rawIcon.startsWith('data:image/') ||
          rawIcon.startsWith('https://') ||
          rawIcon.startsWith('http://')
            ? rawIcon
            : undefined;

        results.push({
          id: `html-bm-${seq++}`,
          title,
          url: normalized,
          domain,
          folder: folderPath.length > 0 ? folderPath.join(' / ') : '默认书签',
          iconUrl,
        });
      }
    }
  };

  const rootDls = Array.from(doc.querySelectorAll('body > DL, DL'));
  if (rootDls.length > 0) {
    walkList(rootDls[0], []);
  }

  // Fallback: if non-standard structure yielded 0 items, scan all <a href>
  if (results.length === 0) {
    const anchors = Array.from(doc.querySelectorAll('a[href]'));
    for (const anchor of anchors) {
      const href = anchor.getAttribute('href') || '';
      if (!href || !isValidHttpUrl(href)) continue;
      const normalized = normalizeUrl(href);
      const domain = extractDomain(normalized);
      const rawIcon = anchor.getAttribute('icon') || '';
      results.push({
        id: `html-bm-${seq++}`,
        title: anchor.textContent?.trim() || domain,
        url: normalized,
        domain,
        folder: '书签',
        iconUrl:
          rawIcon.startsWith('data:image/') ||
          rawIcon.startsWith('https://') ||
          rawIcon.startsWith('http://')
            ? rawIcon
            : undefined,
      });
    }
  }

  return results;
}
