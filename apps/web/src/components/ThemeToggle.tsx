"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export type ColorSchemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "color-scheme";

function getSystemScheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function readStoredPreference(): ColorSchemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Storage unavailable (e.g. private mode restrictions)
  }
  return "system";
}

function applyPreferenceToDocument(pref: ColorSchemePreference) {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (meta) {
    meta.content = pref === "system" ? "light dark" : pref;
  }
  try {
    if (pref === "system") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Theme still applies to current document even if persistence fails
  }
}

/**
 * Discreet 2-state header toggle following Modern Web Guidance:
 * toggles to the opposite of the currently rendered scheme; when returning to
 * the system preference, clears the override so the site follows the OS again.
 */
export function ThemeToggle() {
  const [preference, setPreference] = useState<ColorSchemePreference>("system");
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    setPreference(readStoredPreference());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemScheme(mq.matches ? "dark" : "light");

    const onMediaChange = (event: MediaQueryListEvent) => {
      setSystemScheme(event.matches ? "dark" : "light");
    };
    const onStorageChange = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const next = readStoredPreference();
      setPreference(next);
      const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="color-scheme"]',
      );
      if (meta) {
        meta.content = next === "system" ? "light dark" : next;
      }
    };

    mq.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorageChange);
    return () => {
      mq.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorageChange);
    };
  }, []);

  const handleToggle = () => {
    const currentRendered: "light" | "dark" =
      preference === "system" ? getSystemScheme() : preference;
    const target: "light" | "dark" =
      currentRendered === "dark" ? "light" : "dark";
    const sys = getSystemScheme();
    const nextPref: ColorSchemePreference = target === sys ? "system" : target;

    applyPreferenceToDocument(nextPref);
    setPreference(nextPref);
  };

  const rendered = preference === "system" ? systemScheme : preference;

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={
        rendered === "dark"
          ? "Cambiar a modo claro"
          : "Cambiar a modo oscuro"
      }
      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] text-stone-600 transition-colors hover:border-stone-400 hover:text-stone-900"
    >
      <span className="theme-icon-to-dark items-center justify-center">
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sr-only">Cambiar a modo oscuro</span>
      </span>
      <span className="theme-icon-to-light items-center justify-center">
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sr-only">Cambiar a modo claro</span>
      </span>
    </button>
  );
}

/**
 * Explicit 3-state appearance preference control (System / Light / Dark)
 * for the /account settings surface, showing the active OS scheme clearly.
 */
export function ThemePreferenceControl() {
  const [preference, setPreference] = useState<ColorSchemePreference>("system");
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    setPreference(readStoredPreference());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemScheme(mq.matches ? "dark" : "light");

    const onMediaChange = (event: MediaQueryListEvent) => {
      setSystemScheme(event.matches ? "dark" : "light");
    };
    const onStorageChange = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const next = readStoredPreference();
      setPreference(next);
      const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="color-scheme"]',
      );
      if (meta) {
        meta.content = next === "system" ? "light dark" : next;
      }
    };

    mq.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorageChange);
    return () => {
      mq.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorageChange);
    };
  }, []);

  const select = (next: ColorSchemePreference) => {
    applyPreferenceToDocument(next);
    setPreference(next);
  };

  const options: Array<{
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
      detail: "Papel alabastro",
      Icon: Sun,
    },
    {
      id: "dark",
      label: "Oscuro",
      detail: "Cuarto oscuro cálido",
      Icon: Moon,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
      {options.map(({ id, label, detail, Icon }) => {
        const active = preference === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => select(id)}
            className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
              active
                ? "border-stone-900 bg-stone-900 text-stone-50"
                : "border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold leading-tight">{label}</p>
              <p
                className={`mt-0.5 truncate text-[11px] ${
                  active ? "text-stone-300" : "text-stone-500"
                }`}
              >
                {detail}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
