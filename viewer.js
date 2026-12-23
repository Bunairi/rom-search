'use strict';

const VIEW_HOSTS = new Set(SOURCES.flatMap(sourceDomains));
const LINK_LIMIT = 55;
const LINK_LABEL = /\b(?:downloads?|mirrors?|file|zip|patch)\b/i;
const ACCOUNT_PATH = /\/(?:logout|log-out|sign-out|login|register|account|delete|cart|checkout|subscribe)(?:\/|$)/i;

function allowedListingHost(url) {
  return VIEW_HOSTS.has(domain(url.href)) || url.hostname.endsWith('.archive.org');
}

function shortText(value, limit = 240) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, limit) : '';
}

function fileNameFromUrl(url) {
  try { return leaf(decodeURIComponent(url.pathname)); } catch { return ''; }
}

function nameFromDisposition(disposition = '') {
  const extended = /(?:^|;)\s*filename\*=UTF-8'[^']*'([^;]+)/i.exec(disposition);
  if (extended) {
    try { return leaf(decodeURIComponent(extended[1].trim())); } catch { /* Try the plain filename. */ }
  }
  const plain = /(?:^|;)\s*filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(disposition);
  return plain ? leaf((plain[1] || plain[2]).trim()) : '';
}

function directFile(url, name = fileNameFromUrl(url)) {
  return GAME_FILE.test(name) ? { url: url.href, name } : null;
}

function scanListing(html, url, request) {
  const page = publicHtml(html);
  const heading = (page.querySelector('main h1, article h1, h1') || page.querySelector('title'))?.textContent;
  const description = page.querySelector('meta[property="og:description"], meta[name="description"]')?.getAttribute('content');
  const content = page.querySelector('.entry-content, .post-content') || page.querySelector('main, article, [role="main"]') || page;
  const files = new Map();
  const links = new Map();
  const outside = new Map();
  for (const anchor of content.querySelectorAll('a[href]')) {
    const target = safeUrl(anchor.getAttribute('href'), url.href);
    if (!target || ACCOUNT_PATH.test(target.pathname)) continue;
    target.hash = '';
    if (target.href === url.href) continue;
    const name = fileNameFromUrl(target);
    const label = shortText(anchor.getAttribute('title') || anchor.getAttribute('aria-label') || anchor.textContent || name, 180);
    if (!label) continue;
    const file = directFile(target, name);
    if (!allowedListingHost(target)) {
      if (file || LINK_LABEL.test(label)) outside.set(target.hostname, { type: 'outside', title: label, host: target.hostname });
      continue;
    }
    if (file) {
      files.set(target.href, { type: 'file', title: file.name, file });
      continue;
    }
    const downloadPage = LINK_LABEL.test(label) || /\/downloads?(?:\/|$)/i.test(target.pathname);
    const listed = target.pathname !== '/' && (sourceLink(target.href, request.source) || request.source.id === 'megathread');
    if (downloadPage || listed) {
      links.set(target.href, { type: 'page', title: label, url: target.href, source: request.source, knownPage: !downloadPage && Boolean(listed) });
    }
  }
  return {
    title: shortText(heading) || request.title,
    summary: shortText(description, 160),
    entries: [...files.values(), ...links.values(), ...outside.values()].slice(0, LINK_LIMIT),
  };
}

async function readListing(request, net) {
  const url = safeUrl(request.url);
  if (!url || !allowedListingHost(url)) {
    throw new SourceError('This address is outside the configured sources.');
  }
  if (request.file) {
    const fileUrl = safeUrl(request.file.url);
    if (!fileUrl || !allowedListingHost(fileUrl) || !directFile(fileUrl, request.file.name)) {
      throw new SourceError('The source did not provide a usable direct file link.');
    }
    return { title: request.title, summary: request.detail, entries: [{ type: 'file', title: leaf(request.file.name), file: request.file }] };
  }
  if (request.restricted) {
    return { title: request.title, summary: 'This collection marks the selected file as restricted.', entries: [] };
  }
  if (request.catalogRecord) {
    return { title: request.title, summary: request.detail, entries: [] };
  }
  if (request.collection) {
    const data = await readCollection(net, request.source.id);
    const entries = archiveFileEntries(data, request.source.id).slice(0, LINK_LIMIT).map((file) =>
      file.restricted ? { type: 'restricted', title: file.name } : { type: 'file', title: file.name, file });
    return { title: request.source.name, entries };
  }
  const file = directFile(url);
  if (file) return { title: request.title, entries: [{ type: 'file', title: file.name, file }] };

  if (!request.knownPage) {
    // Ask for headers before reading an unverified URL that might serve a large binary.
    const response = await fetchSource(net, url.href, { method: 'HEAD', headers: { Accept: 'text/html, application/octet-stream;q=0.5' } });
    const name = nameFromDisposition(response.headers?.['content-disposition']);
    const attachment = name && directFile(url, name);
    if (attachment) return { title: request.title, entries: [{ type: 'file', title: name, file: attachment }] };
    const type = response.headers?.['content-type'] || '';
    if (!/^(?:text\/html|application\/xhtml\+xml)\b/i.test(type)) {
      throw new SourceError('The source did not identify this link as an HTML listing or a supported file.');
    }
  }
  return scanListing(await readResponse(net, url.href, 'text/html'), url, request);
}

function createListingViewer(onVisibility) {
  const find = (id) => document.getElementById(id);
  const panel = find('viewer');
  const results = find('viewer-results');
  const back = find('viewer-back');
  const title = find('viewer-title');
  const address = find('viewer-url');
  const summary = find('viewer-summary');
  const status = find('viewer-status');
  const list = find('viewer-links');
  const history = [];
  let current = 0;
  let opener = null;

  function notify(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function close(restoreFocus = true) {
    current += 1;
    history.length = 0;
    panel.hidden = true;
    onVisibility(false);
    if (restoreFocus) {
      const replacement = opener?.dataset.result && [...document.querySelectorAll('#matches button')].find((node) => node.dataset.result === opener.dataset.result);
      (replacement || opener)?.focus();
    }
    opener = null;
  }

  async function save(file, action) {
    const view = current;
    action.disabled = true;
    notify('Preparing the launcher download…');
    try {
      await rl.download.file(file.url, leaf(file.name), file.size);
      if (view === current) notify(`Saved ${leaf(file.name)}.`);
    } catch (error) {
      if (view === current) notify(shortText(error?.message, 240) || 'The launcher could not save this file.');
    } finally {
      action.disabled = false;
    }
  }

  function entryRow(entry) {
    const row = document.createElement('li');
    row.className = 'result';
    const content = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = entry.title;
    const detail = document.createElement('p');
    detail.className = 'metadata';
    content.append(name, detail);
    row.append(content);

    if (entry.type === 'outside') {
      detail.textContent = `External host · ${entry.host}`;
    } else if (entry.type === 'restricted') {
      detail.textContent = 'Restricted archive file';
    } else {
      const action = document.createElement('button');
      action.type = 'button';
      if (entry.type === 'file') {
        const canSave = NATIVE_FILE_DOWNLOADS && typeof rl.download?.file === 'function';
        detail.textContent = canSave ? 'Direct file' : 'Direct file · saving requires the native-download preview';
        if (!canSave) return row;
        action.textContent = 'Save file';
        action.addEventListener('click', () => save(entry.file, action));
      } else {
        detail.textContent = new URL(entry.url).hostname;
        action.textContent = 'View in app';
        action.addEventListener('click', () => {
          history.push(entry);
          show(entry);
        });
      }
      row.append(action);
    }
    return row;
  }

  async function show(request) {
    const view = ++current;
    panel.hidden = false;
    onVisibility(true);
    back.hidden = history.length < 2;
    title.textContent = request.title;
    address.textContent = request.url;
    summary.hidden = true;
    summary.textContent = '';
    list.replaceChildren();
    notify('Loading listing…');
    title.focus();
    try {
      const page = await readListing(request, rl.net);
      if (view !== current) return;
      title.textContent = page.title;
      summary.textContent = page.summary || '';
      summary.hidden = !page.summary;
      list.replaceChildren(...page.entries.map(entryRow));
      notify(page.entries.length ? '' : 'This source page did not expose any viewable links.');
    } catch (error) {
      if (view === current) notify(error instanceof SourceError ? error.message : 'The source page could not be displayed.');
    }
  }

  results.addEventListener('click', () => close());
  back.addEventListener('click', () => {
    history.pop();
    if (history.length) show(history.at(-1));
  });
  return {
    open(request, from) {
      opener = from;
      history.splice(0, history.length, request);
      return show(request);
    },
    close,
  };
}
