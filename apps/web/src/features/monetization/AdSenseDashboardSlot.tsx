"use client";

import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSenseDashboardSlotProps {
  isPremium: boolean;
  onUpgradeClick: () => void;
  slotId?: string;
}

const ADSENSE_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID ?? "";
const DEFAULT_DASHBOARD_SLOT =
  process.env.NEXT_PUBLIC_ADSENSE_DASHBOARD_SLOT ?? "";

function isConfiguredClientId(clientId: string): boolean {
  return (
    clientId.startsWith("ca-pub-") &&
    clientId !== "ca-pub-0000000000000000" &&
    clientId.length > 14
  );
}

/**
 * Dedicated Google AdSense monetization zone for the authenticated Dashboard.
 * - Completely unmounted (0 DOM, 0 scripts) for Premium Sin Anuncios users.
 * - Reserves fixed minimum height (CLS-safe) to avoid layout shift.
 * - Never rendered inside photo galleries or shared trip pages.
 */
export function AdSenseDashboardSlot({
  isPremium,
  onUpgradeClick,
  slotId,
}: AdSenseDashboardSlotProps) {
  const effectiveSlot = slotId || DEFAULT_DASHBOARD_SLOT;
  const isLiveAdSense =
    isConfiguredClientId(ADSENSE_CLIENT_ID) &&
    effectiveSlot.length > 0 &&
    effectiveSlot !== "0000000000";

  const pushedRef = useRef(false);
  const [adLoadFailed, setAdLoadFailed] = useState(false);

  useEffect(() => {
    if (isPremium || !isLiveAdSense || pushedRef.current) return;
    if (typeof window === "undefined") return;

    const scriptSelector = `script[data-potoalbum-adsense="${ADSENSE_CLIENT_ID}"]`;
    if (!document.querySelector(scriptSelector)) {
      const script = document.createElement("script");
      script.async = true;
      script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADSENSE_CLIENT_ID)}`;
      script.dataset.potoalbumAdsense = ADSENSE_CLIENT_ID;
      script.onerror = () => setAdLoadFailed(true);
      document.head.appendChild(script);
    }

    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      setAdLoadFailed(true);
    }
  }, [isPremium, isLiveAdSense]);

  // Premium Sin Anuncios: zero ads, zero DOM footprint
  if (isPremium) {
    return null;
  }

  return (
    <aside
      aria-label="Espacio publicitario de Google AdSense"
      className="mt-8 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface)]"
    >
      {/* Honest disclosure + discreet ad-free upgrade link */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] bg-stone-50/80 px-4 py-2 text-[11px] text-stone-500">
        <div className="flex items-center gap-2">
          <span className="rounded bg-stone-200/80 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-stone-700">
            Anuncio
          </span>
          <span>
            Google AdSense · Solo en el panel gratuito (nunca en tus galerías
            compartidas)
          </span>
        </div>
        <button
          type="button"
          onClick={onUpgradeClick}
          className="inline-flex cursor-pointer items-center gap-1 font-medium text-stone-800 underline decoration-stone-300 underline-offset-4 transition-colors hover:text-stone-950"
        >
          <Sparkles className="h-3 w-3 text-amber-600" aria-hidden="true" />
          <span>Quitar anuncios con Premium</span>
        </button>
      </div>

      {/* CLS-safe reserved container */}
      <div className="flex min-h-[108px] w-full items-center justify-center px-4 py-4">
        {isLiveAdSense && !adLoadFailed ? (
          <ins
            className="adsbygoogle block w-full text-center"
            style={{ display: "block", minHeight: "90px" }}
            data-ad-client={ADSENSE_CLIENT_ID}
            data-ad-slot={effectiveSlot}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        ) : (
          <div className="flex w-full flex-col items-center justify-between gap-4 rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-5 py-4 sm:flex-row">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white font-mono text-xs font-semibold text-stone-700">
                Ad
              </div>
              <div>
                <p className="text-xs font-semibold text-stone-800">
                  Zona Google AdSense lista para monetizar (728×90 / Responsive)
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-stone-500">
                  {adLoadFailed
                    ? "Bloqueador de anuncios detectado o sin respuesta de AdSense."
                    : "Configura NEXT_PUBLIC_ADSENSE_CLIENT_ID y NEXT_PUBLIC_ADSENSE_DASHBOARD_SLOT en tu entorno para servir anuncios reales."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onUpgradeClick}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-800 transition-colors hover:border-stone-500 hover:bg-stone-100"
            >
              <span>Ocultar este espacio · 5 GB/viaje</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
