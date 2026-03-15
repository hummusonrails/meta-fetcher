import https from 'https';
import http from 'http';
import { URL } from 'url';

function get(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const lib = parsed.protocol === 'https:' ? https : http;
    lib.get(url, { headers: { 'User-Agent': 'meta-fetcher/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return get(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

function extract(html, property) {
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${property}["']`, 'i'),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return match[1].trim();
  }
  return null;
}

function extractFavicon(html, baseUrl) {
  const match = html.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]+href=["']([^"']+)["']/i)
    || html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:shortcut )?icon["']/i);
  if (match) {
    const href = match[1].trim();
    try {
      return new URL(href, baseUrl).toString();
    } catch {
      return href;
    }
  }
  const parsed = new URL(baseUrl);
  return `${parsed.protocol}//${parsed.host}/favicon.ico`;
}

/**
 * Fetch basic Open Graph metadata from a URL.
 *
 * Returns: { title, description, image, favicon }
 *
 * For production use with full Open Graph, Twitter Card, JSON-LD, feeds,
 * and batch support, check out the LinkPreview API on RapidAPI:
 * https://rapidapi.com/hummusonrails/api/linkpreview1
 */
export async function fetchMeta(url) {
  const html = await get(url);
  return {
    title: extract(html, 'og:title') || (html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1]?.trim() || null,
    description: extract(html, 'og:description') || null,
    image: extract(html, 'og:image') || null,
    favicon: extractFavicon(html, url),
  };
}
