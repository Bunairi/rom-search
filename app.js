'use strict';

const byId = (id) => document.getElementById(id);
const ui = {
  form: byId('search-form'), query: byId('query'), search: byId('search'), stop: byId('stop'), console: byId('console'),
  sources: byId('sources'), summary: byId('source-summary'), all: byId('select-all'),
  direct: byId('select-direct'), key: byId('brave-key'), error: byId('error'),
  output: byId('output'), progress: byId('progress'), matches: byId('matches'),
  checks: byId('checks'), checksTitle: byId('checks-title'), shortcutStatus: byId('shortcut-status'),
};

const choices = new Map();
const SOURCE_SELECTION_KEY = 'selectedSources';
const GAME_MENU_ITEM = 'search-game';
let pendingSelection = null;
let savingSelection = false;
let storageWrites = Promise.resolve();
let launcherGameIndexRequest;
let shortcutLookup = null;
let active = null;
const viewer = NATIVE_FILE_DOWNLOADS ? createListingViewer((visible) => { ui.output.hidden = visible || !active; }) : null;

function button(label, action) {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = label;
  node.addEventListener('click', action);
  return node;
}

function showError(message) {
  ui.error.textContent = message;
  ui.error.hidden = !message;
}

function showShortcutStatus(message) {
  ui.shortcutStatus.textContent = message;
  ui.shortcutStatus.hidden = !message;
}

async function openListing(request, from) {
  if (viewer) return viewer.open(request, from);
  showError('');
  try {
    await rl.openUrl(request.url);
  } catch {
    showError('The launcher did not open the selected page.');
  }
}

function selectedSources() {
  return SOURCES.filter((source) => choices.get(source.id).checked);
}

function updateSelection() {
  const selected = selectedSources();
  ui.summary.textContent = `Sources · ${selected.length} selected`;
  ui.search.disabled = !globalThis.rl || selected.length === 0 || Boolean(shortcutLookup || active && !active.done);
}

function chooseAll(directOnly) {
  for (const source of SOURCES) choices.get(source.id).checked = !directOnly || source.type !== 'index';
  saveSelection();
}

async function saveSelection() {
  updateSelection();
  const storage = globalThis.rl?.storage;
  if (!storage) return;

  pendingSelection = selectedSources().map((source) => source.id);
  if (savingSelection) return;
  savingSelection = true;
  const saveError = 'The launcher could not save your source selection.';
  while (pendingSelection !== null) {
    const selection = pendingSelection;
    pendingSelection = null;
    try {
      await saveSetting(SOURCE_SELECTION_KEY, selection);
      if (ui.error.textContent === saveError) showError('');
    } catch {
      showError(saveError);
    }
  }
  savingSelection = false;
}

function saveSetting(key, value) {
  const write = storageWrites.then(() => rl.storage.set(key, value));
  storageWrites = write.catch(() => {});
  return write;
}

function buildChoices(selectedIds) {
  const fragment = document.createDocumentFragment();
  for (const source of SOURCES) {
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = selectedIds === null || selectedIds.has(source.id);
    check.addEventListener('change', saveSelection);
    label.append(check, document.createTextNode(source.name));
    fragment.append(label);
    choices.set(source.id, check);
  }
  ui.sources.append(fragment);
  updateSelection();
}

async function loadSelection() {
  ui.all.disabled = ui.direct.disabled = ui.search.disabled = true;
  let selectedIds = null;
  if (globalThis.rl) {
    try {
      const saved = await rl.storage.get(SOURCE_SELECTION_KEY);
      if (Array.isArray(saved)) selectedIds = new Set(saved);
    } catch {
      showError('The launcher could not load your saved source selection.');
    }
  } else {
    showError('Open the installed add-on in RecompLauncher to search.');
  }
  buildChoices(selectedIds);
  ui.all.disabled = ui.direct.disabled = false;
}

function buildPlatformOptions() {
  const groups = document.createDocumentFragment();
  for (const { group, platforms } of PLATFORM_GROUPS) {
    const options = document.createElement('optgroup');
    options.label = group;
    for (const { id, label } of platforms) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = label;
      options.append(option);
    }
    groups.append(options);
  }
  ui.console.append(groups);
}

function createCheck(source, { query, platform }) {
  const element = document.createElement('li');
  element.className = 'check';
  const text = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = source.name;
  const status = document.createElement('p');
  status.className = 'metadata';
  text.append(title, status);
  const pageName = source.type === 'archive' ? 'collection' : source.id === 'megathread' ? 'directory' : 'search';
  const label = viewer ? `View ${pageName}` : `Open ${pageName} ↗`;
  const view = button(label, () => openListing({
    title: source.name, source, url: sourcePage(source, query, !viewer, platform),
    knownPage: source.type === 'site' || source.id === 'megathread', collection: source.type === 'archive',
  }, view));
  element.append(text, view);
  if (source.mirrors?.length) {
    const mirror = button(viewer ? 'View mirror' : 'Open mirror ↗', () => openListing({ title: source.name, source, url: source.mirrors[0], knownPage: true }, mirror));
    element.append(mirror);
  }
  ui.checks.append(element);
  return { source, status, stage: 'queued', results: [], note: '' };
}

function updateCheck(row, stage, note = '') {
  row.stage = stage;
  row.note = note;
  const count = row.results.length;
  const labels = {
    queued: 'Waiting to search', direct: 'Checking source', index: 'Checking search index',
    complete: count ? `${count} ${count === 1 ? 'match' : 'matches'} shown` : 'No matches returned',
    indexed: count ? `${count} indexed ${count === 1 ? 'match' : 'matches'} shown` : 'No indexed matches returned',
    manual: viewer ? 'Add a Brave API key for indexed title matches' : 'Open the source search or add a Brave API key',
    unavailable: 'Source unavailable', stopped: 'Search stopped',
  };
  row.status.textContent = [labels[stage], note].filter(Boolean).join(' · ');
}

function updateSummary(job) {
  const rows = [...job.rows.values()];
  const checked = rows.filter(({ stage }) => ['complete', 'indexed', 'unavailable'].includes(stage)).length;
  const found = rows.filter((row) => row.results.length > 0);
  const count = found.reduce((total, row) => total + row.results.length, 0);
  const status = job.stopped ? 'Stopped' : `${checked} of ${rows.length} sources checked`;
  const platform = job.platform ? ` · ${job.platform.label}` : '';
  ui.progress.textContent = `${count} ${count === 1 ? 'match' : 'matches'} from ${found.length} ${found.length === 1 ? 'source' : 'sources'} · ${status}${platform}`;
  ui.checksTitle.textContent = `Source checks · ${rows.length}`;
}

function renderResults(job) {
  const matches = [...job.rows.values()].flatMap((row) => row.results.map((result) => ({ ...result, source: row.source })));
  matches.sort((a, b) => b.score - a.score || a.source.name.localeCompare(b.source.name) || a.title.localeCompare(b.title));
  const focused = document.activeElement?.dataset?.result;
  let focusAgain;
  const fragment = document.createDocumentFragment();
  for (const match of matches) {
    const row = document.createElement('li');
    row.className = 'result';
    const text = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = match.title;
    const meta = document.createElement('p');
    meta.className = 'metadata';
    meta.textContent = [match.source.name, match.kind, match.detail].filter(Boolean).join(' · ');
    text.append(title, meta);
    const open = button(viewer ? 'View in app' : 'Open listing ↗', () => openListing({
      ...match, knownPage: match.source.type === 'site' && !match.indexed,
      catalogRecord: match.source.type === 'minerva' && !match.indexed,
    }, open));
    open.setAttribute('aria-label', viewer ? `View ${match.title} from ${match.source.name} in the app` : `Open ${match.title} on ${match.source.name}`);
    open.dataset.result = `${match.source.id}:${match.identity}`;
    if (focused === open.dataset.result) focusAgain = open;
    row.append(text, open);
    fragment.append(row);
  }
  if (!matches.length && job.done) {
    const empty = document.createElement('li');
    empty.className = 'metadata muted';
    empty.textContent = job.platform
      ? `No listings identified for ${job.platform.label}. Try All consoles to include listings without console information.`
      : 'No listings matched. Expand Source checks to see each source’s status.';
    fragment.append(empty);
  }
  ui.matches.replaceChildren(fragment);
  focusAgain?.focus({ preventScroll: true });
  updateSummary(job);
}

async function checkDirect(job, row) {
  if (job.stopped) return;
  updateCheck(row, 'direct');
  try {
    const response = await searchDirect(row.source, job.query, rl.net, () => job.stopped, job.platform);
    if (job.stopped) return;
    row.results = response.results;
    updateCheck(row, response.partial && !row.results.length ? 'unavailable' : 'complete', response.note);
  } catch (error) {
    if (job.stopped) return;
    updateCheck(row, 'unavailable', error instanceof SourceError ? error.message : 'The source could not be checked.');
  }
  renderResults(job);
}

async function checkIndex(job, row) {
  updateCheck(row, 'index');
  try {
    const results = await searchIndex(row.source, job.query, rl.net, job.key, job.platform);
    if (job.stopped) return;
    row.results = results;
    updateCheck(row, 'indexed');
    return true;
  } catch (error) {
    if (job.stopped) return false;
    updateCheck(row, 'unavailable', error instanceof SourceError ? error.message : 'The index could not check this source.');
    return !(error instanceof SourceError && [401, 403, 429].includes(error.status));
  } finally {
    if (!job.stopped) renderResults(job);
  }
}

function finish(job) {
  job.done = true;
  job.key = '';
  ui.stop.hidden = true;
  updateSelection();
  renderResults(job);
}

async function startSearch() {
  if (ui.search.disabled) return;
  const query = gameQuery(ui.query.value);
  if (!words(query).length) {
    showError('Enter a game title to search.');
    return;
  }
  const sources = selectedSources();
  if (!sources.length) return;
  showError('');
  viewer?.close(false);
  ui.output.hidden = false;
  ui.checks.replaceChildren();
  const platform = PLATFORMS.get(ui.console.value);
  const job = { query, platform, key: ui.key.value.trim(), rows: new Map(), done: false, stopped: false };
  active = job;
  for (const source of sources) {
    const row = createCheck(source, job);
    job.rows.set(source.id, row);
    updateCheck(row, source.type === 'index' && !job.key ? 'manual' : 'queued');
  }
  ui.stop.hidden = false;
  updateSelection();
  renderResults(job);

  const direct = [...job.rows.values()].filter((row) => row.source.type !== 'index');
  const worker = async () => {
    while (!job.stopped && direct.length) await checkDirect(job, direct.shift());
  };
  await Promise.all(Array.from({ length: Math.min(4, direct.length) }, worker));
  if (job.stopped) return;
  if (job.key) {
    // One indexed request per uncovered source gives each domain its own results and respects API rate limits.
    const fallback = [...job.rows.values()].filter((row) =>
      row.source.type === 'index' || row.stage === 'unavailable' && row.source.type !== 'archive');
    for (const row of fallback) {
      if (job.stopped) return;
      if (!await checkIndex(job, row)) {
        if (job.stopped) return;
        for (const waiting of fallback) {
          if (waiting.stage === 'queued') updateCheck(waiting, 'manual', 'The index stopped accepting requests.');
        }
        break;
      }
    }
  }
  if (!job.stopped) finish(job);
}

function stopSearch() {
  if (!active || active.done) return;
  active.stopped = true;
  for (const row of active.rows.values()) {
    if (['queued', 'direct', 'index'].includes(row.stage)) updateCheck(row, 'stopped');
  }
  finish(active);
}

async function runSearch() {
  try {
    await startSearch();
  } catch {
    if (active && !active.done) finish(active);
    showError('The launcher could not complete the search.');
  }
}

async function searchLibraryGame({ item, game } = {}) {
  if (item !== GAME_MENU_ITEM || typeof game?.id !== 'string') return;
  const lookup = Symbol();
  shortcutLookup = lookup;
  showError('');
  showShortcutStatus('Looking up the original game in RecompLauncher’s catalog…');
  await selectionReady;
  if (lookup !== shortcutLookup) return;
  stopSearch();
  updateSelection();

  launcherGameIndexRequest ??= loadLauncherGameIndex(rl.storage, rl.net, saveSetting);
  let target;
  try {
    const games = await launcherGameIndexRequest;
    if (Object.hasOwn(games, game.id)) target = games[game.id];
  } catch {
    launcherGameIndexRequest = null;
  }
  if (lookup !== shortcutLookup) return;
  shortcutLookup = null;
  updateSelection();
  if (!target?.[0]) {
    showShortcutStatus('');
    showError('The original game title is unavailable. Enter the title and pick its console to search.');
    return;
  }
  const [title, platform] = target;
  ui.query.value = title.slice(0, ui.query.maxLength);
  ui.console.value = PLATFORMS.has(platform) ? platform : '';
  showShortcutStatus(ui.console.value ? '' : 'The catalog did not identify one console for this game. Searching all consoles.');
  if (!selectedSources().length) {
    showError('Select at least one source to search for this game.');
    return;
  }
  await runSearch();
}

ui.form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!shortcutLookup) showShortcutStatus('');
  runSearch();
});
ui.all.addEventListener('click', () => chooseAll(false));
ui.direct.addEventListener('click', () => chooseAll(true));
ui.stop.addEventListener('click', stopSearch);
buildPlatformOptions();
const selectionReady = loadSelection();
globalThis.rl?.on('menu', searchLibraryGame);
