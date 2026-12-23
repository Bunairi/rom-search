'use strict';

const PLATFORM_GROUPS = [
  ['Nintendo', [
    ['nes', 'NES', 'nintendo entertainment system', 'famicom', 'family computer', 'fds', 'famicom disk system'],
    ['snes', 'Super Nintendo', 'snes', 'super nes', 'super famicom', 'super nintendo entertainment system'],
    ['n64', 'Nintendo 64', 'n64', 'nintendo64', '64dd', 'nintendo 64dd'],
    ['gamecube', 'GameCube', 'nintendo gamecube', 'game cube', 'ngc', 'gcn'],
    ['wii', 'Wii', 'nintendo wii'],
    ['wii-u', 'Wii U', 'nintendo wii u', 'wiiu'],
    ['switch', 'Nintendo Switch', 'switch', 'nsw'],
    ['switch-2', 'Nintendo Switch 2', 'switch 2', 'switch2', 'ns2'],
    ['game-boy', 'Game Boy', 'gameboy', 'dmg'],
    ['gbc', 'Game Boy Color', 'gameboy color', 'gbc', 'cgb'],
    ['gba', 'Game Boy Advance', 'gameboy advance', 'gba', 'agb'],
    ['ds', 'Nintendo DS', 'nds', 'ds', 'nintendo ds lite'],
    ['dsi', 'Nintendo DSi', 'dsi', 'dsiware', 'nintendo dsiware'],
    ['3ds', 'Nintendo 3DS', '3ds', 'new nintendo 3ds', 'nintendo 2ds', '2ds'],
    ['virtual-boy', 'Virtual Boy', 'nintendo virtual boy', 'virtualboy'],
    ['pokemon-mini', 'Pokémon Mini', 'nintendo pokemon mini'],
  ]],
  ['PlayStation', [
    ['ps1', 'PlayStation', 'playstation 1', 'ps1', 'ps 1', 'psx', 'psone', 'ps one'],
    ['ps2', 'PlayStation 2', 'playstation2', 'ps2', 'ps 2'],
    ['ps3', 'PlayStation 3', 'playstation3', 'ps3', 'ps 3'],
    ['ps4', 'PlayStation 4', 'playstation4', 'ps4', 'ps 4'],
    ['ps5', 'PlayStation 5', 'playstation5', 'ps5', 'ps 5'],
    ['psp', 'PlayStation Portable', 'sony psp', 'psp'],
    ['vita', 'PlayStation Vita', 'ps vita', 'psvita', 'sony vita', 'vita'],
  ]],
  ['Xbox', [
    ['xbox', 'Xbox', 'original xbox', 'xbox original'],
    ['xbox-360', 'Xbox 360', 'xbox360', 'x360'],
    ['xbox-one', 'Xbox One', 'xboxone', 'xb1', 'xbox one s', 'xbox one x'],
    ['xbox-series', 'Xbox Series X|S', 'xbox series', 'xbox series x', 'xbox series s'],
  ]],
  ['Sega', [
    ['sg-1000', 'SG-1000', 'sg1000', 'sega sg 1000'],
    ['master-system', 'Master System', 'sega master system', 'sega mark iii', 'mark iii', 'sms'],
    ['genesis', 'Genesis / Mega Drive', 'sega genesis', 'genesis', 'mega drive', 'megadrive'],
    ['sega-cd', 'Sega CD', 'mega cd', 'megacd', 'segacd'],
    ['32x', 'Sega 32X', '32x', 'mega drive 32x', 'genesis 32x', 'sega genesis 32x'],
    ['game-gear', 'Game Gear', 'gamegear', 'sega game gear'],
    ['saturn', 'Sega Saturn', 'saturn', 'segasaturn'],
    ['dreamcast', 'Dreamcast', 'sega dreamcast', 'sega dc'],
    ['pico', 'Sega Pico', 'kids computer pico'],
  ]],
  ['Atari', [
    ['atari-2600', 'Atari 2600', 'atari2600', 'video computer system'],
    ['atari-5200', 'Atari 5200', 'atari5200'],
    ['atari-7800', 'Atari 7800', 'atari7800'],
    ['lynx', 'Atari Lynx', 'atarilynx', 'lynx'],
    ['jaguar', 'Atari Jaguar', 'atarijaguar', 'jaguar'],
    ['jaguar-cd', 'Atari Jaguar CD', 'jaguar cd'],
    ['atari-st', 'Atari ST', 'atarist', 'atari ste'],
    ['atari-8-bit', 'Atari 8-bit', 'atari 400', 'atari 800', 'atari xl', 'atari xe'],
  ]],
  ['Other systems', [
    ['arcade', 'Arcade', 'mame', 'final burn neo', 'finalburn neo', 'fbneo', 'coin op', 'cps1', 'cps2', 'cps3', 'naomi', 'atomiswave'],
    ['neo-geo', 'Neo Geo AES / MVS', 'neo geo', 'neogeo', 'neo geo aes', 'neo geo mvs'],
    ['neo-geo-cd', 'Neo Geo CD', 'neogeocd'],
    ['neo-geo-pocket', 'Neo Geo Pocket', 'neogeopocket'],
    ['neo-geo-pocket-color', 'Neo Geo Pocket Color', 'ngpc'],
    ['pc-engine', 'PC Engine / TurboGrafx-16', 'pc engine', 'pcengine', 'turbografx 16', 'turbografx16', 'tg16'],
    ['pc-engine-cd', 'PC Engine CD / TurboGrafx-CD', 'pc engine cd', 'pc engine cd rom', 'turbografx cd', 'turbografxcd'],
    ['supergrafx', 'SuperGrafx', 'super grafx', 'pc engine supergrafx'],
    ['pc-fx', 'PC-FX', 'pcfx', 'nec pc fx'],
    ['3do', '3DO', 'panasonic 3do', '3do interactive multiplayer'],
    ['cd-i', 'Philips CD-i', 'cd i', 'cdi'],
    ['colecovision', 'ColecoVision', 'coleco vision'],
    ['intellivision', 'Intellivision', 'mattel intellivision'],
    ['odyssey2', 'Magnavox Odyssey²', 'odyssey 2', 'odyssey2', 'philips videopac', 'videopac'],
    ['channel-f', 'Fairchild Channel F', 'channel f'],
    ['vectrex', 'Vectrex', 'gce vectrex'],
    ['wonderswan', 'WonderSwan', 'wonder swan'],
    ['wonderswan-color', 'WonderSwan Color', 'wonder swan color', 'wsc'],
    ['supervision', 'Watara Supervision', 'watara supervision'],
    ['game-com', 'Tiger Game.com', 'tiger game com'],
    ['n-gage', 'Nokia N-Gage', 'n gage', 'ngage'],
    ['evercade', 'Evercade', 'blaze evercade'],
    ['pippin', 'Apple Pippin', 'bandai pippin'],
    ['amiga', 'Commodore Amiga', 'amiga'],
    ['cd32', 'Amiga CD32', 'commodore amiga cd32', 'commodore cd32', 'cd32'],
    ['c64', 'Commodore 64', 'c64'],
    ['vic-20', 'Commodore VIC-20', 'vic 20', 'vic20'],
    ['msx', 'MSX', 'msx 1', 'msx1'],
    ['msx2', 'MSX2', 'msx 2', 'msx2 plus', 'msx2plus', 'msx turbo r'],
    ['spectrum', 'ZX Spectrum', 'sinclair zx spectrum'],
    ['amstrad', 'Amstrad CPC', 'amstrad cpc 464', 'amstrad cpc 6128'],
    ['x68000', 'Sharp X68000', 'x68000'],
    ['pc-98', 'NEC PC-98', 'pc 98', 'pc98', 'pc 9801'],
    ['pc', 'PC / DOS', 'windows', 'ms dos', 'dos', 'pc', 'windows pc', 'pc game'],
  ]],
].map(([group, entries]) => ({
  group,
  platforms: entries.map(([id, label, ...aliases]) => ({ id, label, aliases })),
}));

const PLATFORMS = new Map(PLATFORM_GROUPS.flatMap(({ platforms }) => platforms.map((platform) => [platform.id, platform])));
const platformAliases = new Map();
for (const { id, label, aliases } of PLATFORMS.values()) {
  for (const value of [label, ...aliases]) platformAliases.set(words(value).join(' '), id);
}
// Match longer names first so Switch 2, Wii U, and Xbox One do not also count as their predecessors.
const platformPattern = new RegExp(`(?:^| )(${[...platformAliases.keys()].sort((a, b) => b.length - a.length).join('|')})(?= |$)`, 'g');
const filePlatforms = new Map(Object.entries({
  nes: 'nes', fds: 'nes', sfc: 'snes', smc: 'snes', n64: 'n64', z64: 'n64', v64: 'n64', gcm: 'gamecube', wbfs: 'wii',
  gb: 'game-boy', gbc: 'gbc', gba: 'gba', nds: 'ds', '3ds': '3ds', cia: '3ds', cci: '3ds',
  sms: 'master-system', gg: 'game-gear', gen: 'genesis', smd: 'genesis', pce: 'pc-engine',
  a26: 'atari-2600', a78: 'atari-7800', lnx: 'lynx', ngp: 'neo-geo-pocket', ngc: 'neo-geo-pocket-color',
  ws: 'wonderswan', wsc: 'wonderswan-color',
}));

function platformMentions(text) {
  return [...words(text).join(' ').matchAll(platformPattern)].map((match) => platformAliases.get(match[1]));
}

function filterForPlatform(result, platform, { source, path = '', filename = '', url, description = '' } = {}) {
  if (!result || !platform) return result;
  if (source?.platformId) return source.platformId === platform.id ? result : null;

  const folder = path.replace(/[^/\\]*$/, '');
  const extension = filename.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  let urlPath = url?.pathname || '';
  try { urlPath = decodeURIComponent(urlPath); } catch { /* URL path can contain malformed escaping. */ }
  const evidence = [
    platformMentions(folder),
    filePlatforms.has(extension) ? [filePlatforms.get(extension)] : [],
    [...platformMentions(result.title), ...platformMentions(urlPath)],
    platformMentions(description),
  ];
  return evidence.find((matches) => matches.length)?.includes(platform.id) ? result : null;
}
