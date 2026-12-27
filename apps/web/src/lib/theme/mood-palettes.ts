export type ColorSchemePreference = "system" | "light" | "dark";

export type MoodPaletteId =
  | "editorial"
  | "luminous-blue-hour"
  | "energy-orange"
  | "pop-pink"
  | "meadowland"
  | "rose-clay"
  | "grounded-olive"
  | "cloud-dancer"
  | "heritage-red";

export type HighlightPriority = 1 | 2 | 3 | 4;

export interface MoodPaletteDefinition {
  id: MoodPaletteId;
  name: string;
  tagline: string;
  /** Exact 4-color swatch strip: [deep, primary, soft, light/accent] */
  swatches: readonly [string, string, string, string];
  /** Included when pressing the "Random" mood button */
  selectableInRandom: boolean;
}

export const COLOR_SCHEME_STORAGE_KEY = "color-scheme";
export const MOOD_STORAGE_KEY = "potoalbum-mood";
export const APPEARANCE_SYNC_EVENT = "potoalbum:appearance-change";

export const MOOD_PALETTES: readonly MoodPaletteDefinition[] = [
  {
    id: "editorial",
    name: "Original Alabastro",
    tagline: "Neutro editorial clásico",
    swatches: ["#1C1917", "#57534E", "#E7E5E0", "#FAF9F6"],
    selectableInRandom: false,
  },
  {
    id: "luminous-blue-hour",
    name: "Luminous Blue Hour",
    tagline: "Hora azul y destello dorado",
    swatches: ["#0B1F4D", "#1F5FD6", "#D9E6FF", "#F2B86B"],
    selectableInRandom: true,
  },
  {
    id: "energy-orange",
    name: "Energy Orange",
    tagline: "Impulso cálido y luz solar",
    swatches: ["#2A1B14", "#FF6A13", "#FFB37A", "#FFF3E6"],
    selectableInRandom: true,
  },
  {
    id: "pop-pink",
    name: "Pop Pink",
    tagline: "Contraste vivo y creativo",
    swatches: ["#3A0F2B", "#FF4F9A", "#FFB3D1", "#FFF0F5"],
    selectableInRandom: true,
  },
  {
    id: "meadowland",
    name: "Meadowland",
    tagline: "Botánica serena y aire libre",
    swatches: ["#1E3B24", "#5E9C4C", "#A9CC7A", "#EFF5E4"],
    selectableInRandom: true,
  },
  {
    id: "rose-clay",
    name: "Rose Clay",
    tagline: "Terracota suave y tacto mineral",
    swatches: ["#3B2A26", "#A8664F", "#D4A08A", "#F1E3D8"],
    selectableInRandom: true,
  },
  {
    id: "grounded-olive",
    name: "Grounded Olive",
    tagline: "Oliva pausado y papel crudo",
    swatches: ["#3A382F", "#615E50", "#E0DDBD", "#F7F5EC"],
    selectableInRandom: true,
  },
  {
    id: "cloud-dancer",
    name: "Cloud Dancer, Reworked",
    tagline: "Lienzo minimalista + acento vivo",
    swatches: ["#1C1C1E", "#FF5A1F", "#D8D4CC", "#F0EEE9"],
    selectableInRandom: true,
  },
  {
    id: "heritage-red",
    name: "Heritage Red",
    tagline: "Rojo archivo y pergamino",
    swatches: ["#1A1414", "#8E1B1F", "#D7262E", "#F6EBDD"],
    selectableInRandom: true,
  },
] as const;

export const HIGHLIGHT_PRIORITY_SPEC: readonly {
  priority: HighlightPriority;
  code: string;
  label: string;
  usage: string;
  className: string;
}[] = [
  {
    priority: 1,
    code: "P1",
    label: "Hero / CTA",
    usage: "Acción principal de conversión y creación",
    className: "hl-p1",
  },
  {
    priority: 2,
    code: "P2",
    label: "Activo",
    usage: "Pestañas activas, barras de cuota y foco",
    className: "hl-p2",
  },
  {
    priority: 3,
    code: "P3",
    label: "Contextual",
    usage: "Insignias, avisos suaves y chips de estado",
    className: "hl-p3",
  },
  {
    priority: 4,
    code: "P4",
    label: "Ambiente",
    usage: "Bordes sutiles, halos y anillo de foco",
    className: "hl-p4",
  },
] as const;

export const VALID_MOOD_IDS = new Set<string>(MOOD_PALETTES.map((m) => m.id));

export function isValidMoodPaletteId(value: string | null): value is MoodPaletteId {
  return Boolean(value && VALID_MOOD_IDS.has(value));
}

export function getMoodPalette(id: MoodPaletteId): MoodPaletteDefinition {
  return MOOD_PALETTES.find((m) => m.id === id) ?? MOOD_PALETTES[0]!;
}

export function pickRandomMoodPalette(currentId: MoodPaletteId): MoodPaletteDefinition {
  const pool = MOOD_PALETTES.filter(
    (m) => m.selectableInRandom && m.id !== currentId,
  );
  const candidates =
    pool.length > 0
      ? pool
      : MOOD_PALETTES.filter((m) => m.selectableInRandom);
  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index] ?? MOOD_PALETTES[1]!;
}

export function readStoredColorScheme(): ColorSchemePreference {
  try {
    const stored = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Ignore storage access errors
  }
  return "system";
}

export function readStoredMoodPalette(): MoodPaletteId {
  try {
    const stored = localStorage.getItem(MOOD_STORAGE_KEY);
    if (isValidMoodPaletteId(stored)) return stored;
  } catch {
    // Ignore storage access errors
  }
  return "editorial";
}

export function applyColorSchemeToDocument(pref: ColorSchemePreference): void {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (meta) {
    meta.content = pref === "system" ? "light dark" : pref;
  }
  try {
    if (pref === "system") {
      localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
    } else {
      localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, pref);
    }
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(APPEARANCE_SYNC_EVENT));
}

export function applyMoodPaletteToDocument(mood: MoodPaletteId): void {
  const root = document.documentElement;
  if (mood === "editorial") {
    root.removeAttribute("data-mood");
  } else {
    root.setAttribute("data-mood", mood);
  }
  try {
    if (mood === "editorial") {
      localStorage.removeItem(MOOD_STORAGE_KEY);
    } else {
      localStorage.setItem(MOOD_STORAGE_KEY, mood);
    }
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(APPEARANCE_SYNC_EVENT));
}
