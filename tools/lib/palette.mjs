// The ART.md palette. The only colours allowed in any art (transparency is allowed).
export const PALETTE = [
  '#778c96', '#6f6d7f', '#655269', '#553e4d', '#48313b', '#5e363e', '#7b383a', '#904a40',
  '#a56850', '#a18463', '#7a7b59', '#5b6d4e', '#445d46', '#32453b', '#262d2f', '#2a3c3d',
  '#295555', '#30716f', '#438b88', '#61a19f', '#83b3b0', '#7e8d87', '#70706e', '#5e5356',
];

// Readable names used by the generators.
export const C = {
  greyBlue: '#778c96', dusk: '#6f6d7f', plum: '#655269', plumDark: '#553e4d', plumDeep: '#48313b',
  maroon: '#5e363e', brick: '#7b383a', rust: '#904a40', terracotta: '#a56850', sand: '#a18463',
  olive: '#7a7b59', moss: '#5b6d4e', leaf: '#445d46', greenDark: '#32453b', black: '#262d2f',
  nightTeal: '#2a3c3d', tealDeep: '#295555', teal: '#30716f', seaTeal: '#438b88', tealLight: '#61a19f',
  tealPale: '#83b3b0', sage: '#7e8d87', grey: '#70706e', greyWarm: '#5e5356',
};

const SET = new Set(PALETTE);
export function rgb(hex) {
  if (!SET.has(hex)) throw new Error(`colour ${hex} is not in the ART.md palette`);
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
export const isPaletteRgb = (r, g, b) => SET.has('#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''));
