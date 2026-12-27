"use client";

import type {
  GalleryProtectionConfig,
  GalleryWhiteLabelConfig,
} from "@potoalbum/album-schema";
import { ArrowRight, Lock } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

interface GalleryPasswordGateProps {
  galleryId: string;
  title: string;
  protection?: GalleryProtectionConfig | null;
  whiteLabel?: GalleryWhiteLabelConfig | null;
  /** Owners bypass the password gate automatically */
  bypass?: boolean;
  children: ReactNode;
}

export function GalleryPasswordGate({
  galleryId,
  title,
  protection,
  whiteLabel,
  bypass = false,
  children,
}: GalleryPasswordGateProps) {
  const needsPassword = Boolean(
    !bypass &&
      protection?.passwordEnabled &&
      protection?.accessPassword &&
      protection.accessPassword.trim().length > 0,
  );

  const storageKey = `potoalbum-unlocked-${galleryId}`;
  const [unlocked, setUnlocked] = useState(!needsPassword);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!needsPassword) {
      setUnlocked(true);
      return;
    }
    try {
      if (sessionStorage.getItem(storageKey) === "1") {
        setUnlocked(true);
      }
    } catch {
      // sessionStorage unavailable
    }
  }, [needsPassword, storageKey]);

  if (unlocked || !needsPassword) {
    return <>{children}</>;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const expected = protection?.accessPassword?.trim() ?? "";
    if (input.trim() === expected) {
      setUnlocked(true);
      setError(null);
      try {
        sessionStorage.setItem(storageKey, "1");
      } catch {
        // Ignore storage restrictions
      }
    } else {
      setError("Contraseña incorrecta. Verifica la clave con el fotógrafo.");
    }
  };

  const brandName =
    whiteLabel?.enabled && whiteLabel.brandName
      ? whiteLabel.brandName
      : whiteLabel?.enabled && whiteLabel.hidePlatformBranding
        ? ""
        : "POtoalbum";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      {whiteLabel?.enabled && whiteLabel.brandLogoUrl ? (
        <img
          src={whiteLabel.brandLogoUrl}
          alt={brandName || title}
          className="mb-5 max-h-12 max-w-44 object-contain"
        />
      ) : brandName ? (
        <p className="mb-5 font-[family-name:var(--font-serif)] text-2xl text-stone-900">
          {brandName}
        </p>
      ) : null}

      <div className="w-full rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-7 shadow-sm">
        <span className="hl-p3 mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>

        <h1 className="mt-4 font-[family-name:var(--font-serif)] text-3xl text-stone-900">
          {title}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-stone-500">
          Esta galería está protegida con contraseña privada. Introduce la clave
          compartida por el fotógrafo para entrar.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3 text-left">
          <label className="block">
            <span className="sr-only">Contraseña de la galería</span>
            <input
              type="password"
              required
              autoFocus
              placeholder="Introduce la contraseña"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError(null);
              }}
              className="w-full rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-3 text-sm text-stone-900 outline-none focus:border-stone-900"
            />
          </label>

          {error && (
            <p role="alert" className="text-xs text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            style={
              whiteLabel?.enabled && whiteLabel.primaryBrandColorHex
                ? {
                    backgroundColor: whiteLabel.primaryBrandColorHex,
                    color: "#ffffff",
                  }
                : undefined
            }
            className="hl-p1 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
          >
            <span>Entrar a la galería</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </main>
  );
}
