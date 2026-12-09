export type TablynScheme = 'system' | 'light' | 'dark';

export type TablynPalette =
  | 'slate'
  | 'zinc'
  | 'stone'
  | 'neutral'
  | 'graphite'
  | 'nord'
  | 'catppuccin'
  | 'tokyo'
  | 'dracula'
  | 'gruvbox'
  | 'solarized'
  | 'rosepine'
  | 'everforest'
  | 'kanagawa'
  | 'paper'
  | 'sand'
  | 'contrast'
  | 'colorblind';

export type TablynAccent = 'neutral' | 'blue' | 'emerald' | 'violet' | 'amber' | 'rose' | 'teal';

export type TablynDensity = 'compact' | 'comfortable';
export type TablynFont = 'sans' | 'humanist' | 'legible' | 'mono';
export type TablynTextScale = '100' | '112' | '125';

export interface TablynThemeState {
  scheme: TablynScheme;
  palette: TablynPalette;
  accent: TablynAccent;
  density: TablynDensity;
  solid: boolean;
  font: TablynFont;
  textScale: TablynTextScale;
  underline: boolean;
}

export interface TablynThemeApi {
  prefix: string;
  get(): TablynThemeState;
  set(partial: Partial<TablynThemeState>): TablynThemeState;
  reset(): TablynThemeState;
  subscribe(listener: (state: TablynThemeState) => void): () => void;
}

declare global {
  interface Window {
    TablynTheme?: TablynThemeApi;
  }
}

export interface TablynPaletteMeta {
  id: TablynPalette;
  label: string;
  group: 'Core' | 'Developer' | 'Editorial' | 'Accessibility';
  swatchDark: string;
  swatchLight: string;
  note?: string;
}

export const TABLYN_PALETTES: ReadonlyArray<TablynPaletteMeta> = [
  {
    id: 'slate',
    label: 'Slate',
    group: 'Core',
    swatchDark: 'oklch(0.22 0.012 255)',
    swatchLight: 'oklch(0.955 0.006 250)',
  },
  {
    id: 'zinc',
    label: 'Zinc',
    group: 'Core',
    swatchDark: 'oklch(0.22 0.004 260)',
    swatchLight: 'oklch(0.955 0.002 260)',
  },
  {
    id: 'stone',
    label: 'Stone',
    group: 'Core',
    swatchDark: 'oklch(0.225 0.01 65)',
    swatchLight: 'oklch(0.948 0.008 75)',
  },
  {
    id: 'neutral',
    label: 'Neutral',
    group: 'Core',
    swatchDark: 'oklch(0.215 0 0)',
    swatchLight: 'oklch(0.952 0 0)',
  },
  {
    id: 'graphite',
    label: 'Graphite',
    group: 'Core',
    swatchDark: 'oklch(0.18 0.008 245)',
    swatchLight: 'oklch(0.938 0.006 245)',
  },
  {
    id: 'nord',
    label: 'Nord',
    group: 'Developer',
    swatchDark: 'oklch(0.27 0.026 252)',
    swatchLight: 'oklch(0.935 0.014 248)',
  },
  {
    id: 'catppuccin',
    label: 'Catppuccin',
    group: 'Developer',
    swatchDark: 'oklch(0.24 0.028 278)',
    swatchLight: 'oklch(0.932 0.014 275)',
  },
  {
    id: 'tokyo',
    label: 'Tokyo Night',
    group: 'Developer',
    swatchDark: 'oklch(0.225 0.028 268)',
    swatchLight: 'oklch(0.928 0.016 266)',
  },
  {
    id: 'dracula',
    label: 'Dracula',
    group: 'Developer',
    swatchDark: 'oklch(0.25 0.03 286)',
    swatchLight: 'oklch(0.94 0.014 286)',
  },
  {
    id: 'gruvbox',
    label: 'Gruvbox',
    group: 'Developer',
    swatchDark: 'oklch(0.25 0.016 78)',
    swatchLight: 'oklch(0.918 0.032 88)',
  },
  {
    id: 'solarized',
    label: 'Solarized',
    group: 'Developer',
    swatchDark: 'oklch(0.25 0.035 218)',
    swatchLight: 'oklch(0.925 0.028 94)',
  },
  {
    id: 'rosepine',
    label: 'Rosé Pine',
    group: 'Developer',
    swatchDark: 'oklch(0.235 0.03 300)',
    swatchLight: 'oklch(0.935 0.018 45)',
  },
  {
    id: 'everforest',
    label: 'Everforest',
    group: 'Developer',
    swatchDark: 'oklch(0.27 0.021 168)',
    swatchLight: 'oklch(0.932 0.022 102)',
  },
  {
    id: 'kanagawa',
    label: 'Kanagawa',
    group: 'Developer',
    swatchDark: 'oklch(0.24 0.026 276)',
    swatchLight: 'oklch(0.93 0.018 88)',
  },
  {
    id: 'paper',
    label: 'Paper',
    group: 'Editorial',
    swatchDark: 'oklch(0.23 0.007 90)',
    swatchLight: 'oklch(0.98 0.006 92)',
  },
  {
    id: 'sand',
    label: 'Sand',
    group: 'Editorial',
    swatchDark: 'oklch(0.24 0.016 82)',
    swatchLight: 'oklch(0.936 0.018 82)',
  },
  {
    id: 'contrast',
    label: 'High Contrast',
    group: 'Accessibility',
    swatchDark: 'oklch(0.10 0 0)',
    swatchLight: 'oklch(1 0 0)',
    note: 'WCAG AAA',
  },
  {
    id: 'colorblind',
    label: 'Colorblind Safe',
    group: 'Accessibility',
    swatchDark: 'oklch(0.26 0.055 232)',
    swatchLight: 'oklch(0.93 0.04 232)',
    note: 'Okabe-Ito',
  },
];

export const TABLYN_ACCENTS: ReadonlyArray<{ id: TablynAccent; label: string; swatch: string }> = [
  { id: 'neutral', label: 'Neutral', swatch: 'oklch(0.56 0.01 255)' },
  { id: 'blue', label: 'Blue', swatch: 'oklch(0.60 0.18 256)' },
  { id: 'emerald', label: 'Emerald', swatch: 'oklch(0.62 0.16 156)' },
  { id: 'violet', label: 'Violet', swatch: 'oklch(0.62 0.18 292)' },
  { id: 'amber', label: 'Amber', swatch: 'oklch(0.68 0.16 70)' },
  { id: 'rose', label: 'Rose', swatch: 'oklch(0.62 0.19 14)' },
  { id: 'teal', label: 'Teal', swatch: 'oklch(0.62 0.13 196)' },
];

export const TABLYN_FONTS: ReadonlyArray<{ id: TablynFont; label: string }> = [
  { id: 'sans', label: 'Geometric Sans (Plus Jakarta + DM)' },
  { id: 'humanist', label: 'Humanist Sans' },
  { id: 'legible', label: 'Hyperlegible (Atkinson)' },
  { id: 'mono', label: 'Monospace Technical' },
];

export const TABLYN_TEXT_SCALES: ReadonlyArray<{ id: TablynTextScale; label: string }> = [
  { id: '100', label: '100%' },
  { id: '112', label: '112%' },
  { id: '125', label: '125%' },
];

const PREFIX = 'tabdock';

export const DEFAULT_THEME_STATE: TablynThemeState = {
  scheme: 'dark',
  palette: 'slate',
  accent: 'blue',
  density: 'comfortable',
  solid: false,
  font: 'sans',
  textScale: '100',
  underline: false,
};

const LEGACY_ACCENTS: Record<string, TablynAccent> = {
  cobalt: 'blue',
  crimson: 'rose',
  indigo: 'violet',
};

const LEGACY_SCALES: Record<string, TablynTextScale> = {
  sm: '100',
  md: '100',
  lg: '112',
};

function readStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(`${PREFIX}-${key}`) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${PREFIX}-${key}`, value);
    }
  } catch {
    // Ignore restricted storage errors
  }
}

export function normalizeThemeState(
  raw: Partial<Record<keyof TablynThemeState, unknown>>
): TablynThemeState {
  const scheme =
    raw.scheme === 'system' || raw.scheme === 'light' || raw.scheme === 'dark'
      ? raw.scheme
      : DEFAULT_THEME_STATE.scheme;

  const paletteIds = new Set<string>(TABLYN_PALETTES.map((p) => p.id));
  const palette =
    typeof raw.palette === 'string' && paletteIds.has(raw.palette)
      ? (raw.palette as TablynPalette)
      : DEFAULT_THEME_STATE.palette;

  const accentIds = new Set<string>(TABLYN_ACCENTS.map((a) => a.id));
  const rawAccent =
    typeof raw.accent === 'string' ? (LEGACY_ACCENTS[raw.accent] ?? raw.accent) : '';
  const accent = accentIds.has(rawAccent)
    ? (rawAccent as TablynAccent)
    : DEFAULT_THEME_STATE.accent;

  const density: TablynDensity = raw.density === 'compact' ? 'compact' : 'comfortable';

  const fontIds = new Set<string>(TABLYN_FONTS.map((f) => f.id));
  const font =
    typeof raw.font === 'string' && fontIds.has(raw.font)
      ? (raw.font as TablynFont)
      : DEFAULT_THEME_STATE.font;

  const scaleIds = new Set<string>(TABLYN_TEXT_SCALES.map((s) => s.id));
  const rawScale =
    raw.textScale !== undefined
      ? (LEGACY_SCALES[String(raw.textScale)] ?? String(raw.textScale))
      : '';
  const textScale = scaleIds.has(rawScale)
    ? (rawScale as TablynTextScale)
    : DEFAULT_THEME_STATE.textScale;

  return {
    scheme,
    palette,
    accent,
    density,
    solid: Boolean(raw.solid),
    font,
    textScale,
    underline: Boolean(raw.underline),
  };
}

export function readTablynTheme(): TablynThemeState {
  if (typeof window !== 'undefined' && window.TablynTheme) {
    return normalizeThemeState(window.TablynTheme.get());
  }
  return normalizeThemeState({
    scheme: readStorage('scheme') ?? undefined,
    palette: readStorage('palette') ?? undefined,
    accent: readStorage('accent') ?? undefined,
    density: readStorage('density') ?? undefined,
    solid: readStorage('solid') === 'true',
    font: readStorage('font') ?? undefined,
    textScale: readStorage('text-scale') ?? undefined,
    underline: readStorage('underline') === 'true',
  });
}

export function applyTablynTheme(partialOrState: Partial<TablynThemeState>): TablynThemeState {
  if (typeof window !== 'undefined' && window.TablynTheme) {
    return normalizeThemeState(window.TablynTheme.set(partialOrState));
  }

  const next = normalizeThemeState({ ...readTablynTheme(), ...partialOrState });
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const prefersDark =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const resolvedScheme =
      next.scheme === 'system' ? (prefersDark ? 'dark' : 'light') : next.scheme;

    root.setAttribute('data-scheme-pref', next.scheme);
    root.setAttribute('data-scheme', resolvedScheme);
    root.setAttribute('data-palette', next.palette);
    root.setAttribute('data-accent', next.accent);
    root.setAttribute('data-density', next.density);
    root.setAttribute('data-font', next.font);
    root.setAttribute('data-text-scale', next.textScale);
    if (next.solid) root.setAttribute('data-solid', 'true');
    else root.removeAttribute('data-solid');
    if (next.underline) root.setAttribute('data-underline', 'true');
    else root.removeAttribute('data-underline');
    root.classList.toggle('dark', resolvedScheme === 'dark');
  }

  writeStorage('scheme', next.scheme);
  writeStorage('palette', next.palette);
  writeStorage('accent', next.accent);
  writeStorage('density', next.density);
  writeStorage('solid', String(next.solid));
  writeStorage('font', next.font);
  writeStorage('text-scale', next.textScale);
  writeStorage('underline', String(next.underline));
  return next;
}

export function subscribeTablynTheme(listener: (state: TablynThemeState) => void): () => void {
  if (typeof window !== 'undefined' && window.TablynTheme) {
    return window.TablynTheme.subscribe((next) => listener(normalizeThemeState(next)));
  }
  return () => {};
}
