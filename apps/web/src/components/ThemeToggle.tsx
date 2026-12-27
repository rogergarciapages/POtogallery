"use client";

import {
  Check,
  Monitor,
  Moon,
  Palette,
  Shuffle,
  Sun,
} from "lucide-react";
import { useEffect, useId, useState } from "react";
import {
  APPEARANCE_SYNC_EVENT,
  COLOR_SCHEME_STORAGE_KEY,
  HIGHLIGHT_PRIORITY_SPEC,
  MOOD_PALETTES,
  MOOD_STORAGE_KEY,
  applyColorSchemeToDocument,
  applyMoodPaletteToDocument,
  getMoodPalette,
  pickRandomMoodPalette,
  readStoredColorScheme,
  readStoredMoodPalette,
  type ColorSchemePreference,
  type MoodPaletteId,
} from "@/lib/theme/mood-palettes";

export type { ColorSchemePreference, MoodPaletteId };

function useAppearanceState() {
  const [scheme, setScheme] = useState<ColorSchemePreference>("system");
  const [mood, setMood] = useState<MoodPaletteId>("editorial");
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">("light");
  const [randomNotice, setRandomNotice] = useState<string | null>(null);

  useEffect(() => {
    const syncFromStorage = () => {
      const nextScheme = readStoredColorScheme();
      const nextMood = readStoredMoodPalette();
      setScheme(nextScheme);
      setMood(nextMood);

      const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="color-scheme"]',
      );
      if (meta) {
        meta.content = nextScheme === "system" ? "light dark" : nextScheme;
      }
      if (nextMood === "editorial") {
        document.documentElement.removeAttribute("data-mood");
      } else {
        document.documentElement.setAttribute("data-mood", nextMood);
      }
    };

    syncFromStorage();

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemScheme(mq.matches ? "dark" : "light");

    const onMediaChange = (event: MediaQueryListEvent) => {
      setSystemScheme(event.matches ? "dark" : "light");
    };
    const onStorageChange = (event: StorageEvent) => {
      if (
        event.key === COLOR_SCHEME_STORAGE_KEY ||
        event.key === MOOD_STORAGE_KEY ||
        event.key === null
      ) {
        syncFromStorage();
      }
    };
    const onLocalSync = () => {
      setScheme(readStoredColorScheme());
      setMood(readStoredMoodPalette());
    };

    mq.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorageChange);
    window.addEventListener(APPEARANCE_SYNC_EVENT, onLocalSync);
    return () => {
      mq.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorageChange);
      window.removeEventListener(APPEARANCE_SYNC_EVENT, onLocalSync);
    };
  }, []);

  const selectScheme = (next: ColorSchemePreference) => {
    applyColorSchemeToDocument(next);
    setScheme(next);
  };

  const selectMood = (next: MoodPaletteId) => {
    applyMoodPaletteToDocument(next);
    setMood(next);
    setRandomNotice(null);
  };

  const triggerRandomMood = () => {
    const picked = pickRandomMoodPalette(mood);
    applyMoodPaletteToDocument(picked.id);
    setMood(picked.id);
    setRandomNotice(picked.name);
  };

  return {
    scheme,
    mood,
    systemScheme,
    randomNotice,
    selectScheme,
    selectMood,
    triggerRandomMood,
  };
}

/**
 * Unified Header Appearance & Mood Popover:
 * Combines Light / Dark / System mode + 8 Mood Palettes + Original + Random mood
 * using native Popover API (`popover="auto"`) with viewport-aware anchor positioning
 * and progressive fallback per Modern Web Guidance.
 */
export function ThemeToggle() {
  const popoverId = useId();
  const {
    scheme,
    mood,
    systemScheme,
    randomNotice,
    selectScheme,
    selectMood,
    triggerRandomMood,
  } = useAppearanceState();

  const activePalette = getMoodPalette(mood);

  const schemeOptions: Array<{
    id: ColorSchemePreference;
    label: string;
    Icon: typeof Sun;
  }> = [
    { id: "system", label: "Sistema", Icon: Monitor },
    { id: "light", label: "Claro", Icon: Sun },
    { id: "dark", label: "Oscuro", Icon: Moon },
  ];

  return (
    <div className="relative inline-flex items-center">
      {/* Compact trigger button revealing a popover button group (no ARIA menu role) */}
      <button
        type="button"
        {...({ popovertarget: popoverId } as Record<string, unknown>)}
        title={`Apariencia y Mood: ${activePalette.name}`}
        aria-label={`Abrir selector de tema y mood (${activePalette.name})`}
        className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2.5 text-xs font-medium text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-900"
      >
        {/* Active 2-dot swatch preview */}
        <span className="inline-flex items-center -space-x-1" aria-hidden="true">
          <span
            className="mood-swatch-dot h-3 w-3 rounded-full border border-black/15"
            style={{ backgroundColor: activePalette.swatches[1] }}
          />
          <span
            className="mood-swatch-dot h-3 w-3 rounded-full border border-black/15"
            style={{ backgroundColor: activePalette.swatches[2] }}
          />
        </span>

        {/* Flicker-free light/dark icon */}
        <span className="theme-icon-to-dark items-center justify-center">
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="theme-icon-to-light items-center justify-center">
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>

        <span className="hidden max-w-[84px] truncate text-[11px] xl:inline">
          {mood === "editorial" ? "Mood" : activePalette.name.split(" ")[0]}
        </span>
      </button>

      {/* Native top-layer popover panel */}
      <div
        id={popoverId}
        {...({ popover: "auto" } as Record<string, unknown>)}
        className="appearance-popover z-50 w-[min(92vw,344px)] max-h-[82dvh] overflow-y-auto rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4 text-[var(--ink)] shadow-xl"
      >
        {/* Section 1: Light / Dark / System */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
              Modo de luz
            </p>
            <span className="text-[10px] text-stone-400">
              Sistema: {systemScheme === "dark" ? "oscuro" : "claro"}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--surface-subtle)] p-1">
            {schemeOptions.map(({ id, label, Icon }) => {
              const active = scheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectScheme(id)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "hl-p2 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 2: Mood Palettes + Random button */}
        <div className="mt-4 border-t border-[var(--hairline)] pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mood de color</span>
            </p>

            <button
              type="button"
              onClick={triggerRandomMood}
              className="hl-p1 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold"
              title="Elegir una paleta de mood al azar"
            >
              <Shuffle className="h-3 w-3" aria-hidden="true" />
              <span>Random</span>
            </button>
          </div>

          {randomNotice && (
            <p className="mt-2 rounded-lg px-2.5 py-1 text-[11px] hl-p3">
              Mood aleatorio aplicado:{" "}
              <strong className="font-semibold">{randomNotice}</strong>
            </p>
          )}

          <div className="mt-2.5 grid grid-cols-1 gap-1.5">
            {MOOD_PALETTES.map((palette) => {
              const active = mood === palette.id;
              return (
                <button
                  key={palette.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectMood(palette.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${
                    active
                      ? "hl-p3"
                      : "border-transparent bg-[var(--surface-subtle)]/50 hover:border-[var(--hairline)] hover:bg-[var(--surface-subtle)]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold">
                        {palette.name}
                      </span>
                      {active && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="truncate text-[10px] opacity-75">
                      {palette.tagline}
                    </p>
                  </div>

                  {/* Exact 4-color mood swatch strip */}
                  <span
                    className="flex shrink-0 items-center overflow-hidden rounded-full border border-black/15"
                    aria-hidden="true"
                  >
                    {palette.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="mood-swatch-dot h-4 w-3.5"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: Live 4-Tier Highlight Priority Preview */}
        <div className="mt-4 border-t border-[var(--hairline)] pt-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
            Jerarquía de destacados activa
          </p>
          <div className="mt-2 grid grid-cols-4 gap-1.5 text-center text-[10px] font-semibold">
            {HIGHLIGHT_PRIORITY_SPEC.map((tier) => (
              <span
                key={tier.code}
                title={`${tier.code} (${tier.label}): ${tier.usage}`}
                className={`rounded-lg px-1.5 py-1 ${tier.className}`}
              >
                {tier.code} · {tier.label.split(" ")[0]}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Full Appearance, Mood & Highlight Priority settings control for /account,
 * kept in live sync with the header Appearance popover.
 */
export function ThemePreferenceControl() {
  const {
    scheme,
    mood,
    systemScheme,
    randomNotice,
    selectScheme,
    selectMood,
    triggerRandomMood,
  } = useAppearanceState();

  const schemeOptions: Array<{
    id: ColorSchemePreference;
    label: string;
    detail: string;
    Icon: typeof Sun;
  }> = [
    {
      id: "system",
      label: "Sistema",
      detail: `Ahora: ${systemScheme === "dark" ? "oscuro" : "claro"}`,
      Icon: Monitor,
    },
    {
      id: "light",
      label: "Claro",
      detail: "Lienzo luminoso",
      Icon: Sun,
    },
    {
      id: "dark",
      label: "Oscuro",
      detail: "Cuarto oscuro",
      Icon: Moon,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Light / Dark / System */}
      <div>
        <p className="text-xs font-semibold text-stone-800">Modo de luz</p>
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {schemeOptions.map(({ id, label, detail, Icon }) => {
            const active = scheme === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => selectScheme(id)}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                  active
                    ? "hl-p2"
                    : "border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-tight">{label}</p>
                  <p className="mt-0.5 truncate text-[11px] opacity-80">
                    {detail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mood Palettes + Random */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-stone-800">
              Paleta de mood de la app
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              Adapta fondos, superficies y las 4 prioridades de destacado sin
              alterar las paletas propias de tus galerías.
            </p>
          </div>
          <button
            type="button"
            onClick={triggerRandomMood}
            className="hl-p1 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mood aleatorio</span>
          </button>
        </div>

        {randomNotice && (
          <p className="mt-2.5 rounded-xl px-3 py-2 text-xs hl-p3">
            Mood elegido al azar: <strong>{randomNotice}</strong>
          </p>
        )}

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {MOOD_PALETTES.map((palette) => {
            const active = mood === palette.id;
            return (
              <button
                key={palette.id}
                type="button"
                aria-pressed={active}
                onClick={() => selectMood(palette.id)}
                className={`flex cursor-pointer flex-col gap-2.5 rounded-2xl border p-3.5 text-left transition-colors ${
                  active
                    ? "hl-p3"
                    : "border-[var(--hairline)] bg-[var(--canvas)] hover:border-stone-400"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold">
                    {palette.name}
                  </span>
                  {active && (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                </div>

                {/* 4-swatch visual bar */}
                <div
                  className="grid h-5 w-full grid-cols-4 overflow-hidden rounded-lg border border-black/15"
                  aria-hidden="true"
                >
                  {palette.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="mood-swatch-dot h-full w-full"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>

                <p className="text-[10px] opacity-75">{palette.tagline}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Highlight Priority System Reference */}
      <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
        <p className="text-xs font-semibold text-stone-900">
          Sistema de prioridades de destacado (P1 → P4)
        </p>
        <p className="mt-0.5 text-[11px] text-stone-500">
          Cada mood recalcula automáticamente estas cuatro jerarquías con
          contraste WCAG AA tanto en modo claro como oscuro:
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHT_PRIORITY_SPEC.map((tier) => (
            <div
              key={tier.code}
              className={`rounded-xl p-3 text-xs ${tier.className}`}
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider">
                {tier.code} · {tier.label}
              </p>
              <p className="mt-1 text-[11px] leading-snug opacity-90">
                {tier.usage}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
