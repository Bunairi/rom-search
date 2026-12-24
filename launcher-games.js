'use strict';

const LAUNCHER_CATALOG_URL = 'https://recomplauncher.com/pc-catalog.json';
const LAUNCHER_GAME_CACHE_KEY = 'launcherGameIndex';
const LAUNCHER_GAME_CACHE_AGE = 24 * 60 * 60 * 1000;

function launcherGameIndex(catalog) {
  if (!Array.isArray(catalog?.apps)) throw new SourceError('RecompLauncher did not return a game catalog.');
  const origins = new Map((catalog.origins || []).map(({ id, name }) => [id, name]));
  const titles = new Map((catalog.titles || []).map(({ id, name }) => [id, name]));
  const games = Object.create(null);

  function add(id, name, origin) {
    const title = typeof name === 'string' ? name.trim() : '';
    if (typeof id !== 'string' || !id || !title || /^multi game package$/i.test(title)) return;
    const [platform] = platformMentions(origins.get(origin) || origin || '');
    games[id] = [title, platform || ''];
  }

  for (const app of catalog.apps) {
    if (!app?.id) continue;
    const developerGames = Array.isArray(app.launcher?.games) ? app.launcher.games : [];
    // The menu event only identifies the parent when several console editions share a page.
    const sharedEditionPage = developerGames.length > 1 && developerGames.filter((game) => !game?.edition_of).length === 1;
    add(app.id, app.game || titles.get(app.title), sharedEditionPage ? '' : app.origin);

    const catalogGames = Array.isArray(app.games) ? app.games : [];
    const children = new Map(developerGames.filter((game) => game?.id).map((game) => [game.id, game]));
    for (const child of catalogGames) {
      if (child?.id) children.set(child.id, { ...children.get(child.id), ...child });
    }
    for (const child of children.values()) {
      add(`${app.id}--${child.id}`, child.about?.name || child.name, child.origin || child.console || app.origin);
    }
  }
  for (const [oldId, newId] of Object.entries(catalog.replaced || {})) {
    if (!games[oldId] && games[newId]) games[oldId] = games[newId];
  }
  return games;
}

async function loadLauncherGameIndex(storage, net, save) {
  const cached = await storage.get(LAUNCHER_GAME_CACHE_KEY).catch(() => null);
  const games = cached?.games && typeof cached.games === 'object' ? cached.games : null;
  const age = Date.now() - cached?.fetchedAt;
  if (games && age >= 0 && age < LAUNCHER_GAME_CACHE_AGE) return games;

  try {
    const catalog = await readResponse(net, LAUNCHER_CATALOG_URL, 'application/json');
    const updated = launcherGameIndex(catalog);
    save(LAUNCHER_GAME_CACHE_KEY, { fetchedAt: Date.now(), games: updated }).catch(() => {});
    return updated;
  } catch (error) {
    if (games) return games;
    throw error;
  }
}
