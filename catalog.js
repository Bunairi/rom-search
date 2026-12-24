'use strict';

const LISTING_LIMIT = 12;
const INDEX_ENDPOINT = 'https://api.search.brave.com/res/v1/web/search';
const MINERVA_PAGE_SIZE = 100;
const MINERVA_PAGE_LIMIT = 3;
const WP_POST = /^\/(?!category\/|tag\/|author\/|page\/|comments\/|wp-)[^/]+\/?$/i;
const ROM_PATH = /^\/roms?\/[^/]+\/[^/]+\/?$/i;
const GAME_FILE = /\.(?:7z|rar|zip|nes|fds|gb|gbc|gba|nds|3ds|cia|cci|n64|z64|v64|sfc|smc|sms|gg|md|gen|smd|pce|a26|a78|lnx|ngp|ngc|ws|wsc|iso|xiso|gcm|gcz|rvz|wbfs|wad|chd|bin|cue|cso|zso|pbp|pkg|nsp|nsz|xci|xcz|img|gdi|cdi)$/i;

function website(id, name, host, path, parameter, pagePath, kind = 'Game listing') {
  const url = `https://${host}/`;
  return { id, name, url, kind, pagePath, endpoint: new URL(path, url).href, parameter, type: 'site' };
}

function indexed(id, name, url, kind = 'Indexed listing', extra = {}) {
  return { id, name, url, kind, type: 'index', ...extra };
}

function archive(id, name, platformId) {
  return { id, name, url: `https://archive.org/details/${id}`, kind: 'Archive listing', type: 'archive', platformId };
}

const SOURCES = [
  indexed('axekin', 'Axekin', 'https://axekin.com/'),
  website('nxbrew', 'NXBrew', 'nxbrew.net', '/', 's', WP_POST),
  indexed('romhacking', 'ROMhacking.net', 'https://www.romhacking.net/', 'Patch or resource', { pagePath: /^\/(?:hacks|translations|homebrew|games|utilities|documents)\//i }),
  archive('best-nes-games', 'Best NES Games', 'nes'),
  indexed('blueroms', 'BlueRoms', 'https://www.blueroms.ws/'),
  website('consoleroms', 'ConsoleRoms', 'www.consoleroms.com', '/search', 'search_term_string', ROM_PATH),
  archive('cylums-sega-master-system-rom-collection', "Cylum’s Sega Master System ROM Collection", 'master-system'),
  website('emu-land', 'Emu-Land', 'www.emu-land.net', '/search_games', 'q', /^\/(?:consoles|computers|handhelds)\/[^/]+\/(?:roms|games)\/[^/]+\/?$/i),
  indexed('emugames', 'Emu Games', 'https://www.emugames.net/'),
  website('epicroms', 'EpicRoms', 'epicroms.net', '/', 's', WP_POST),
  website('fitgirl', 'FitGirl Repacks', 'fitgirl-repacks.site', '/', 's', WP_POST, 'PC repack listing'),
  website('lategames', 'Lategames · ROMsGames', 'www.romsgames.net', '/search/', 'q', /^\/[^/]+-rom-[^/]+\/?$/i),
  { id: 'minerva', name: 'MiNERVA Archive', url: 'https://minerva-archive.org/search/', kind: 'Catalog file', type: 'minerva' },
  indexed('nswrom', 'NswRom', 'https://nswrom.com/'),
  indexed('megathread', 'r/Roms Megathread', 'https://r-roms.github.io/', 'Source directory', { mirrors: ['https://r-roms.gitlab.io/'] }),
  archive('retro-roms-best-set', 'Retro Roms “Best” Set'),
  website('retrostic', 'Retrostic', 'www.retrostic.com', '/search', 'search_term_string', ROM_PATH),
  indexed('romheaven', 'Romheaven', 'https://romheaven.com/'),
  indexed('romshq', 'RomsHQ', 'https://romshq.com/'),
  website('romhustler', 'Rom Hustler', 'romhustler.org', '/roms/search', 'query', ROM_PATH),
  website('romslab', 'Romslab', 'romslab.com', '/', 's', WP_POST),
  website('romspedia', 'Romspedia', 'www.romspedia.com', '/search', 'search_term_string', ROM_PATH),
  website('romspure', 'ROMSPURE.CC', 'romspure.cc', '/browse-roms/', 'q', ROM_PATH),
  website('romulation', 'RomUlation', 'www.romulation.org', '/roms/search', 'query', ROM_PATH),
  indexed('taodung', 'TAODUNG', 'https://taodung.com/'),
  indexed('wowroms', 'Wowroms', 'https://wowroms.com/'),
];

class SourceError extends Error {
  constructor(message, status, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

function withQuery(url, params) {
  const address = new URL(url);
  for (const [key, value] of Object.entries(params)) address.searchParams.set(key, value);
  return address.href;
}

function safeUrl(value, base) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, base);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port ? url : null;
  } catch {
    return null;
  }
}

const domain = (url) => new URL(url).hostname.replace(/^www\./, '');
const sourceDomains = (source) => [source.url, ...(source.mirrors || [])].map(domain);

function sourceLink(value, source, base = source.url) {
  const url = safeUrl(value, base);
  if (!url || !sourceDomains(source).includes(domain(url.href))) return null;
  if (source.pagePath && !source.pagePath.test(url.pathname)) return null;
  url.hash = '';
  return url;
}

function words(text) {
  return String(text).normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) || [];
}

function gameQuery(input) {
  const query = input.trim().replace(/\s+/g, ' ');
  return query.replace(/\s+(?:roms?|isos?|download)$/i, '') || query;
}

function scoreResult(title, query) {
  const titleWords = words(title);
  const queryWords = words(query);
  if (!queryWords.length || !queryWords.every((word) => titleWords.includes(word))) return -1;
  const exact = titleWords.join(' ') === queryWords.join(' ');
  const phrase = ` ${titleWords.join(' ')} `.includes(` ${queryWords.join(' ')} `);
  return (exact ? 100 : phrase ? 70 : 40) - Math.min(30, titleWords.length - queryWords.length);
}

function leaf(path) {
  return path.split(/[\\/]/).filter(Boolean).at(-1) || '';
}

function withoutExtension(filename) {
  return GAME_FILE.test(filename) ? filename.replace(/\.[a-z0-9]+$/i, '') : filename;
}

function makeResult(title, url, query, kind, detail = '', identity = url) {
  const name = title.trim().replace(/\s+/g, ' ').slice(0, 240);
  const score = scoreResult(withoutExtension(name), query);
  return name && score >= 0 ? { title: name, url, kind, detail, score, identity } : null;
}

function bestMatches(results) {
  const sorted = results.filter(Boolean).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const unique = new Map();
  for (const result of sorted) {
    if (!unique.has(result.identity)) unique.set(result.identity, result);
  }
  return [...unique.values()].slice(0, LISTING_LIMIT);
}

async function fetchSource(net, url, options) {
  let reply;
  try {
    reply = await net.fetch(url, options);
  } catch {
    throw new SourceError('Could not reach the source or the launcher declined the site connection.');
  }
  if (url.startsWith(INDEX_ENDPOINT) && (reply.status === 401 || reply.status === 403)) throw new SourceError('Brave rejected the API key or plan.', reply.status);
  if (reply.status === 429) throw new SourceError('The source is rate limiting searches.', 429, reply.headers?.['retry-after']);
  if (reply.status === 401 || reply.status === 403) throw new SourceError('The source denied public access to this request.', reply.status);
  if (reply.status < 200 || reply.status >= 300) throw new SourceError(`The source returned HTTP ${reply.status}.`, reply.status);
  return reply;
}

async function readResponse(net, url, type, headers = {}) {
  const reply = await fetchSource(net, url, { headers: { Accept: type, ...headers } });
  if (type === 'text/html') return reply.body;
  try {
    return JSON.parse(reply.body);
  } catch {
    throw new SourceError('The source did not return a readable catalog.');
  }
}

// Parse an inert template and copy text and validated links. Never attach source HTML to the page.
function inertHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content;
}

function publicHtml(html) {
  const page = inertHtml(html);
  const title = page.querySelector('title')?.textContent || '';
  if (/just a moment|making sure|access denied|attention required|verify you are human|request blocked/i.test(title)) {
    throw new SourceError('The site returned a browser access check.');
  }
  return page;
}

function parseSiteResults(html, source, searchUrl, query, platform) {
  const page = publicHtml(html);
  const preferred = 'h1, h2, h3, h4, .entry-title, .game-title, .rom-title, [itemprop="name"]';
  const matches = [];
  for (const anchor of page.querySelectorAll('a[href]')) {
    const url = sourceLink(anchor.getAttribute('href'), source, searchUrl);
    if (!url || url.pathname === '/' || url.pathname === new URL(searchUrl).pathname && url.search) continue;
    const label = anchor.querySelector(preferred)?.textContent || anchor.getAttribute('title') || anchor.textContent;
    const title = label.replace(/^\s*\d+\s*-->\s*/, '');
    if (title) matches.push(filterForPlatform(makeResult(title, url.href, query, source.kind), platform, { url }));
  }
  return bestMatches(matches);
}

function readArchiveMembers(html, inventory) {
  const prefix = new URL(inventory).pathname;
  const page = inertHtml(html);
  if (!/view archive/i.test(page.querySelector('title')?.textContent || '')) {
    throw new SourceError('The archive did not return a public member listing.');
  }
  const results = [];
  for (const anchor of page.querySelectorAll('a[href]')) {
    const url = safeUrl(anchor.getAttribute('href'), inventory);
    if (!url || url.hostname !== 'archive.org' || !url.pathname.startsWith(prefix)) continue;
    let path;
    try { path = decodeURIComponent(url.pathname.slice(prefix.length)); } catch { continue; }
    const name = leaf(path);
    if (GAME_FILE.test(name)) results.push({ name, path, memberUrl: url.href });
  }
  return results;
}

const archiveCache = new Map();
const archiveMetadata = new Map();
let archiveRetryAt = 0;

async function readArchive(net, url, type) {
  if (Date.now() < archiveRetryAt) throw new SourceError('Internet Archive asked the add-on to wait before retrying.', 429);
  try {
    return await readResponse(net, url, type, { 'User-Agent': 'ROMSearch/0.2.6 (RecompLauncher plugin)' });
  } catch (error) {
    if (error.status === 429) {
      const seconds = Number(error.retryAfter);
      const retryDate = Date.parse(error.retryAfter);
      archiveRetryAt = Number.isFinite(seconds) ? Date.now() + seconds * 1000 : Number.isFinite(retryDate) ? retryDate : Date.now() + 60_000;
    }
    throw error;
  }
}

async function readCollection(net, id) {
  if (archiveMetadata.has(id)) return archiveMetadata.get(id);
  const data = await readArchive(net, `https://archive.org/metadata/${id}`, 'application/json');
  if (!Array.isArray(data.files)) throw new SourceError('The archive did not publish a file list.');
  archiveMetadata.set(id, data);
  return data;
}

function archiveFileUrl(id, filename) {
  const parts = filename.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..' || part.includes('\\'))) return null;
  return `https://archive.org/download/${id}/${parts.map(encodeURIComponent).join('/')}`;
}

function archiveFlag(value) {
  return ['true', '1'].includes(String(value));
}

function archiveFileEntries(data, id) {
  const restricted = archiveFlag(data.metadata?.['access-restricted-item']);
  return data.files.flatMap((file) => {
    if (typeof file?.name !== 'string' || !GAME_FILE.test(file.name)) return [];
    const url = archiveFileUrl(id, file.name);
    if (!url) return [];
    const size = Number(file.size);
    return [{ name: file.name, url, restricted: restricted || archiveFlag(file.private), size: Number.isSafeInteger(size) && size > 0 ? size : undefined }];
  });
}

async function archiveInventory(net, url) {
  if (archiveCache.has(url)) return archiveCache.get(url);
  const task = readArchive(net, url, 'text/html').then((html) => readArchiveMembers(html, url));
  archiveCache.set(url, task);
  try {
    return await task;
  } catch (error) {
    archiveCache.delete(url);
    throw error;
  }
}

async function searchArchive(source, query, net, stopped, platform) {
  if (platform && source.platformId && source.platformId !== platform.id) {
    return { results: [], note: `This collection covers ${PLATFORMS.get(source.platformId).label}.` };
  }
  const data = await readCollection(net, source.id);
  const files = archiveFileEntries(data, source.id);
  const found = files.flatMap((file) => {
    const filename = leaf(file.name);
    const result = filterForPlatform(makeResult(filename, source.url, query, 'Archive file listing', '', file.name),
      platform, { source, path: file.name, filename });
    if (!result) return [];
    return [{ ...result, file: file.restricted ? null : file, restricted: file.restricted }];
  });
  const archives = files.filter((file) => /\.zip$/i.test(file.name));
  if (archiveFlag(data.metadata?.['access-restricted-item'])) {
    return { results: bestMatches(found), partial: true, note: 'The collection restricts access to ZIP contents.' };
  }
  let unavailable = 0;
  // Check small HTML inventories one at a time within each collection. ZIP payloads are never fetched.
  for (const file of archives) {
    if (stopped()) break;
    if (file.restricted) {
      unavailable += 1;
      continue;
    }
    const url = `${file.url}/`;
    try {
      const members = await archiveInventory(net, url);
      for (const { name, path, memberUrl } of members) {
        const result = filterForPlatform(makeResult(name, url, query, 'Archive member', file.name, memberUrl),
          platform, { source, path: `${file.name}/${path}`, filename: name });
        if (result) found.push({ ...result, file: { name, url: memberUrl } });
      }
    } catch (error) {
      unavailable += 1;
      if (error.status === 429) {
        return { results: bestMatches(found), partial: true, note: 'Internet Archive asked the add-on to wait before retrying.' };
      }
    }
  }
  return {
    results: bestMatches(found),
    note: unavailable ? `${unavailable} ZIP inventories could not be checked.` : '',
    partial: unavailable > 0,
  };
}

async function searchMinerva(source, query, net, stopped, platform) {
  const searchEndpoint = new URL('/v1/api/rom/search', source.url);
  const listingPage = new URL('/rom', source.url);
  for (let page = 0; page < MINERVA_PAGE_LIMIT; page++) {
    if (stopped()) return { results: [] };
    const url = withQuery(searchEndpoint, { query: query.toLowerCase(), tokenised: true, offset: page * MINERVA_PAGE_SIZE });
    const rows = await readResponse(net, url, 'application/json');
    if (!Array.isArray(rows)) throw new SourceError('MiNERVA returned an unexpected catalog response.');

    // MiNERVA includes one extra row to indicate that another page exists.
    const results = bestMatches(rows.slice(0, MINERVA_PAGE_SIZE).flatMap((row) => {
      const id = typeof row?.id === 'number' && Number.isSafeInteger(row.id) ? String(row.id) : row?.id;
      if (typeof id !== 'string' || !/^\d+$/.test(id) || typeof row.full_path !== 'string') return [];
      const filename = leaf(row.full_path);
      const listing = withQuery(listingPage, { id });
      const result = makeResult(filename, listing, query, source.kind, row.full_path.slice(0, 320), row.full_path);
      return filterForPlatform(result, platform, { filename, path: row.full_path });
    }));
    if (results.length || rows.length <= MINERVA_PAGE_SIZE) return { results };
  }
  return { results: [], note: `MiNERVA has more records beyond the first ${MINERVA_PAGE_SIZE * MINERVA_PAGE_LIMIT} checked.` };
}

async function searchDirect(source, query, net, stopped, platform) {
  if (source.type === 'archive') return searchArchive(source, query, net, stopped, platform);
  if (source.type === 'minerva') return searchMinerva(source, query, net, stopped, platform);
  const url = withQuery(source.endpoint, { [source.parameter]: query });
  const html = await readResponse(net, url, 'text/html');
  return { results: parseSiteResults(html, source, url, query, platform) };
}

function indexQuery(source, query, platform) {
  const sites = sourceDomains(source).map((host) => `site:${host}`).join(' OR ');
  const consoleName = platform ? ` ${platform.id === 'xbox-series' ? 'Xbox Series' : platform.label.split(' / ')[0]}` : '';
  return `"${words(query).join(' ')}"${consoleName} ${sites}`;
}

async function searchIndex(source, query, net, key, platform) {
  const url = withQuery(INDEX_ENDPOINT, { q: indexQuery(source, query, platform), count: LISTING_LIMIT, result_filter: 'web', country: 'ALL', text_decorations: false });
  const data = await readResponse(net, url, 'application/json', { 'X-Subscription-Token': key });
  const rows = data?.web?.results || [];
  if (!Array.isArray(rows)) throw new SourceError('The search index returned an unexpected result list.');
  return bestMatches(rows.flatMap((row) => {
    const url = sourceLink(row?.url, source);
    if (!url || url.pathname === '/' || typeof row.title !== 'string') return [];
    const title = inertHtml(row.title).textContent;
    const kind = source.type === 'index' && source.kind !== 'Indexed listing' ? source.kind : 'Indexed listing';
    const description = platform && typeof row.description === 'string' ? inertHtml(row.description).textContent : '';
    const result = filterForPlatform(makeResult(title, url.href, query, kind), platform, { url, description });
    return result ? [{ ...result, indexed: true, score: result.score - 5 }] : [];
  }));
}

function sourcePage(source, query, browser = false, platform) {
  if (source.type === 'site') return withQuery(source.endpoint, { [source.parameter]: query });
  if (browser && source.type !== 'archive' && source.id !== 'megathread') {
    return withQuery('https://search.brave.com/search', { q: indexQuery(source, query, platform) });
  }
  return source.url;
}
