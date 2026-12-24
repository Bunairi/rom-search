# ROM Search

ROM Search is a plugin for RecompLauncher. Enter a game title to see matching listings and the source that returned each one. **Open listing** opens the original source page in your default browser.

1. Download `ROM-Search.rlplugin` from [Releases](https://github.com/Bunairi/rom-search/releases/latest). In RecompLauncher, go to **Settings → Plugins → Install From File…**, select the file, then open **ROM Search** from the sidebar.
2. Leave all 26 entries selected or choose a smaller set under **Sources**. RecompLauncher remembers your selection. Type a title and click **Search**. Approve the launcher’s site prompts for the sources you want queried.
3. Open **Source checks** to see which providers responded, were unavailable, or need indexed search. Use **Open listing** to inspect a match in your browser.

Choose from 78 platforms before searching to show listings with matching platform information. **All consoles** includes listings whose platform cannot be identified.

For an installed library game, open its **⋯** menu and choose **Search in ROM Search**. The addon uses RecompLauncher’s public catalog to find the original title and console, then searches with your selected sources. The launcher may ask you to allow the catalog connection the first time.

ROM Search requires RecompLauncher 0.90.0-beta.4 or later. Install a newer release the same way to update in place and keep your saved source choices. If you installed a version named ROM Source Search, the new release updates that installation.

## Coverage

The add-on queries 12 website search forms, MiNERVA’s public catalog API, and the three named Internet Archive collections. Each MiNERVA match opens its catalog record. Archive results distinguish collection file listings from exact filenames found inside public ZIP inventories. An inaccessible inventory is shown as incomplete. The add-on reads listings and ZIP inventories as text without fetching game payloads.

The other ten entries have browser search links. The r/Roms entry provides the directory and its alternate mirror. For sites with no working direct search, you can optionally enter a Brave Search API key. Each such site uses one indexed request per search. The key stays in memory and is sent in the authorization header to Brave only. Indexed listings can be stale. ROMhacking.net results are labeled as patches or resources, and FitGirl results as PC repack listings.

Lategames currently redirects to ROMsGames, so its adapter queries that destination. Automated site access may fail because of a source’s access checks, TLS errors, or rate limits.

## Package

ZIP `plugin.json`, `index.html`, `style.css`, `build-flags.js`, `catalog.js`, `platforms.js`, `launcher-games.js`, `viewer.js`, and `app.js` at the archive root and use the `.rlplugin` extension. The native package enables `NATIVE_FILE_DOWNLOADS`, adds the `download` permission, and includes the source sites the viewer can open.

- [RecompLauncher plugin guide](https://github.com/elripalda/RecompLauncher/blob/main/docs/PLUGINS.md)
- [Internet Archive Metadata API](https://archive.org/developers/md-read.html)
- [Brave Web Search API](https://api-dashboard.search.brave.com/documentation/services/web-search)
