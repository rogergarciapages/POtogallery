"use client";

import {
  CINEMATIC_COVER_CATALOG,
  MARKETING_CAMPAIGN_TEMPLATES,
  type CinematicCoverStyle,
  type GalleryProtectionConfig,
  type GalleryWhiteLabelConfig,
  type MarketingCampaign,
  type WatermarkPosition,
} from "@potoalbum/album-schema";
import {
  Crown,
  Lock,
  Megaphone,
  Shield,
  Sparkles,
} from "lucide-react";
import { ProtectedMediaLayer } from "@/features/galleries/ProtectedMediaLayer";

interface ProtectionSettingsSectionProps {
  value: GalleryProtectionConfig;
  onChange: (next: GalleryProtectionConfig) => void;
}

export function ProtectionSettingsSection({
  value,
  onChange,
}: ProtectionSettingsSectionProps) {
  const patch = (partial: Partial<GalleryProtectionConfig>) =>
    onChange({ ...value, ...partial });

  return (
    <div className="space-y-5">
      {/* Live Watermark & Right-Click Preview */}
      <div className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-3">
        <p className="mb-2 text-[11px] font-medium text-stone-500">
          Vista previa en vivo (prueba clic derecho si lo activas)
        </p>
        <ProtectedMediaLayer protection={value} enforce={true}>
          <div className="aspect-[16/7] w-full overflow-hidden rounded-xl bg-stone-200">
            <img
              src="/memories/dawn-sea.svg"
              alt="Vista previa de marca de agua"
              className="h-full w-full object-cover"
            />
          </div>
        </ProtectedMediaLayer>
      </div>

      {/* 1. Watermarking */}
      <div className="space-y-3 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-stone-900">
          <span className="inline-flex items-center gap-2">
            <Shield className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Activar marca de agua (Watermarking)</span>
          </span>
          <input
            type="checkbox"
            checked={value.watermarkEnabled}
            onChange={(e) => patch({ watermarkEnabled: e.target.checked })}
          />
        </label>

        {value.watermarkEnabled && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "text", label: "Texto personalizado" },
                  { id: "logo", label: "Logo PNG/SVG (URL)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => patch({ watermarkType: opt.id })}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium ${
                    value.watermarkType === opt.id
                      ? "hl-p2"
                      : "border-[var(--hairline)] bg-[var(--surface)] text-stone-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {value.watermarkType === "text" ? (
              <label className="block text-xs">
                <span className="text-stone-600">Texto de la marca de agua</span>
                <input
                  type="text"
                  maxLength={80}
                  value={value.watermarkText}
                  onChange={(e) => patch({ watermarkText: e.target.value })}
                  placeholder="© Estudio Clara Vidal"
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
            ) : (
              <label className="block text-xs">
                <span className="text-stone-600">URL del logo (PNG/SVG transparente)</span>
                <input
                  type="url"
                  value={value.watermarkLogoUrl ?? ""}
                  onChange={(e) =>
                    patch({ watermarkLogoUrl: e.target.value || null })
                  }
                  placeholder="https://.../logo-watermark.png"
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] text-stone-600">Posición</p>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "tiled", label: "Mosaico diagonal" },
                      { id: "center", label: "Centro" },
                      { id: "bottom_right", label: "Inf. derecha" },
                      { id: "bottom_left", label: "Inf. izquierda" },
                    ] as Array<{ id: WatermarkPosition; label: string }>
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => patch({ watermarkPosition: pos.id })}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                        value.watermarkPosition === pos.id
                          ? "hl-p2"
                          : "border-[var(--hairline)] bg-[var(--surface)] text-stone-700"
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-xs">
                <span className="flex justify-between text-stone-600">
                  <span>Opacidad</span>
                  <span className="font-mono">
                    {Math.round(value.watermarkOpacity * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={0.85}
                  step={0.05}
                  value={value.watermarkOpacity}
                  onChange={(e) =>
                    patch({ watermarkOpacity: Number(e.target.value) })
                  }
                  className="mt-3 w-full"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* 2. Right-Click Protection */}
      <div className="space-y-3 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-stone-900">
          <span>Bloqueo de clic derecho y arrastre + mensaje personalizado</span>
          <input
            type="checkbox"
            checked={value.rightClickProtected}
            onChange={(e) => patch({ rightClickProtected: e.target.checked })}
          />
        </label>
        {value.rightClickProtected && (
          <label className="block text-xs">
            <span className="text-stone-600">Mensaje al pulsar clic derecho</span>
            <input
              type="text"
              maxLength={220}
              value={value.rightClickMessage}
              onChange={(e) => patch({ rightClickMessage: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
            />
          </label>
        )}
      </div>

      {/* 3. Gallery Password Gate */}
      <div className="space-y-3 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-stone-900">
          <span className="inline-flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Proteger toda la galería con contraseña</span>
          </span>
          <input
            type="checkbox"
            checked={value.passwordEnabled}
            onChange={(e) => patch({ passwordEnabled: e.target.checked })}
          />
        </label>
        {value.passwordEnabled && (
          <label className="block text-xs">
            <span className="text-stone-600">Contraseña de acceso para invitados/clientes</span>
            <input
              type="text"
              maxLength={64}
              value={value.accessPassword ?? ""}
              onChange={(e) =>
                patch({ accessPassword: e.target.value || null })
              }
              placeholder="Ej. BODA-2026"
              className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 font-mono text-xs"
            />
          </label>
        )}
      </div>
    </div>
  );
}

interface WhiteLabelAndCoverSectionProps {
  whiteLabel: GalleryWhiteLabelConfig;
  coverStyle: CinematicCoverStyle;
  onChangeWhiteLabel: (next: GalleryWhiteLabelConfig) => void;
  onChangeCoverStyle: (next: CinematicCoverStyle) => void;
}

export function WhiteLabelAndCoverSection({
  whiteLabel,
  coverStyle,
  onChangeWhiteLabel,
  onChangeCoverStyle,
}: WhiteLabelAndCoverSectionProps) {
  const patch = (partial: Partial<GalleryWhiteLabelConfig>) =>
    onChangeWhiteLabel({ ...whiteLabel, ...partial });

  return (
    <div className="space-y-5">
      {/* 1. Cinematic Cover Selector */}
      <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
          Portada cinematográfica de la galería
        </p>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CINEMATIC_COVER_CATALOG.map((cover) => {
            const active = coverStyle === cover.id;
            return (
              <button
                key={cover.id}
                type="button"
                onClick={() => onChangeCoverStyle(cover.id)}
                className={`cursor-pointer rounded-2xl border p-3 text-left transition-colors ${
                  active
                    ? "hl-p2"
                    : "border-[var(--hairline)] bg-[var(--surface)] text-stone-800 hover:border-stone-400"
                }`}
              >
                <p className="text-xs font-semibold">{cover.label}</p>
                <p className="mt-0.5 text-[10px] leading-snug opacity-80">
                  {cover.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. White-Label Brand Identity */}
      <div className="space-y-4 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
        <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-stone-900">
          <span className="inline-flex items-center gap-2">
            <Crown className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Activar White-Label (tu propia marca o estudio)</span>
          </span>
          <input
            type="checkbox"
            checked={whiteLabel.enabled}
            onChange={(e) => patch({ enabled: e.target.checked })}
          />
        </label>

        {whiteLabel.enabled && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="text-stone-600">Nombre del estudio o marca</span>
                <input
                  type="text"
                  placeholder="Estudio Clara Vidal"
                  value={whiteLabel.brandName ?? ""}
                  onChange={(e) => patch({ brandName: e.target.value || null })}
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="text-stone-600">Subtítulo / Tagline</span>
                <input
                  type="text"
                  placeholder="Fotografía editorial · Barcelona"
                  value={whiteLabel.brandTagline ?? ""}
                  onChange={(e) =>
                    patch({ brandTagline: e.target.value || null })
                  }
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="text-stone-600">URL del logotipo (PNG/SVG)</span>
                <input
                  type="url"
                  placeholder="https://.../mi-logo.svg"
                  value={whiteLabel.brandLogoUrl ?? ""}
                  onChange={(e) =>
                    patch({ brandLogoUrl: e.target.value || null })
                  }
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="text-stone-600">Dominio personalizado (etiqueta)</span>
                <input
                  type="text"
                  placeholder="galerias.tuestudio.com"
                  value={whiteLabel.customDomainLabel ?? ""}
                  onChange={(e) =>
                    patch({ customDomainLabel: e.target.value || null })
                  }
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 font-mono text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="text-stone-600">Fuente personalizada (nombre CSS)</span>
                <input
                  type="text"
                  placeholder="Ej. Playfair Display"
                  value={whiteLabel.customFontFamily ?? ""}
                  onChange={(e) =>
                    patch({ customFontFamily: e.target.value || null })
                  }
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="text-stone-600">URL CSS de fuente (Google Fonts / woff2)</span>
                <input
                  type="url"
                  placeholder="https://fonts.googleapis.com/css2?family=..."
                  value={whiteLabel.customFontCssUrl ?? ""}
                  onChange={(e) =>
                    patch({ customFontCssUrl: e.target.value || null })
                  }
                  className="mt-1 w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-2.5 text-xs">
              <span className="font-medium text-stone-800">
                Ocultar marca POtoalbum en el enlace compartido (/g/...)
              </span>
              <input
                type="checkbox"
                checked={whiteLabel.hidePlatformBranding}
                onChange={(e) =>
                  patch({ hidePlatformBranding: e.target.checked })
                }
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}

interface MarketingAutomationsSectionProps {
  campaigns: MarketingCampaign[];
  onChange: (next: MarketingCampaign[]) => void;
}

export function MarketingAutomationsSection({
  campaigns,
  onChange,
}: MarketingAutomationsSectionProps) {
  // Merge saved user campaigns with the 11 standard Pic-Time-grade presets
  const mergedList: MarketingCampaign[] = MARKETING_CAMPAIGN_TEMPLATES.map(
    (tpl) => campaigns.find((c) => c.preset === tpl.preset) ?? { ...tpl },
  );

  const updateCampaign = (
    preset: MarketingCampaign["preset"],
    partial: Partial<MarketingCampaign>,
  ) => {
    const next = mergedList.map((item) =>
      item.preset === preset ? { ...item, ...partial } : item,
    );
    // Persist all enabled or modified campaigns
    onChange(next.filter((c) => c.enabled || c.preset === preset));
  };

  const lifecycle = mergedList.filter((c) => c.category === "lifecycle");
  const seasonal = mergedList.filter((c) => c.category === "seasonal");

  const renderGroup = (
    title: string,
    subtitle: string,
    list: MarketingCampaign[],
  ) => (
    <div className="space-y-2.5">
      <div>
        <p className="text-xs font-semibold text-stone-900">{title}</p>
        <p className="text-[11px] text-stone-500">{subtitle}</p>
      </div>
      <div className="space-y-2">
        {list.map((camp) => (
          <div
            key={camp.preset}
            className={`rounded-2xl border p-3.5 transition-colors ${
              camp.enabled
                ? "hl-p4"
                : "border-[var(--hairline)] bg-[var(--canvas)]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-stone-900">
                <input
                  type="checkbox"
                  checked={camp.enabled}
                  onChange={(e) =>
                    updateCampaign(camp.preset, { enabled: e.target.checked })
                  }
                />
                <span>{camp.title}</span>
              </label>
              <span className="font-mono text-[10px] text-stone-500">
                -{camp.discountPercent}% · {camp.couponCode} ·{" "}
                {camp.triggerSummary}
              </span>
            </div>

            {camp.enabled && (
              <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[var(--hairline)] pt-3 sm:grid-cols-12">
                <input
                  type="text"
                  value={camp.headline}
                  onChange={(e) =>
                    updateCampaign(camp.preset, { headline: e.target.value })
                  }
                  placeholder="Titular de la oferta"
                  className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs sm:col-span-6"
                />
                <input
                  type="text"
                  value={camp.couponCode}
                  onChange={(e) =>
                    updateCampaign(camp.preset, {
                      couponCode: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="CUPÓN"
                  className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 font-mono text-xs uppercase sm:col-span-3"
                />
                <label className="flex items-center gap-1 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-2.5 py-1.5 text-xs sm:col-span-3">
                  <span className="text-[10px] text-stone-500">Dto.</span>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={camp.discountPercent}
                    onChange={(e) =>
                      updateCampaign(camp.preset, {
                        discountPercent: Math.min(
                          80,
                          Math.max(0, Number(e.target.value) || 0),
                        ),
                      })
                    }
                    className="w-full bg-transparent font-mono text-xs outline-none"
                  />
                  <span className="text-[10px] text-stone-500">%</span>
                </label>
                <input
                  type="text"
                  value={camp.message}
                  onChange={(e) =>
                    updateCampaign(camp.preset, { message: e.target.value })
                  }
                  placeholder="Mensaje personalizado para el cliente"
                  className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs sm:col-span-12"
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-3.5 text-xs text-stone-600">
        <Megaphone
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
          aria-hidden="true"
        />
        <p>
          Activa campañas automáticas por comportamiento del cliente o fechas
          estacionales. Cada campaña activa aparece con discreción en la tienda
          conectada de esta galería y aplica su cupón automáticamente.
        </p>
      </div>

      {renderGroup(
        "Campañas por ciclo del cliente",
        "Early Bird, Carrito abandonado, Print Incentive, Caducidad, Rolling Publish, Aniversario y Simple Sales",
        lifecycle,
      )}

      <div className="flex items-center gap-1.5 pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Campañas estacionales</span>
      </div>
      {renderGroup(
        "Fechas clave del año",
        "San Valentín, Día de la Madre, Black Friday y Navidad",
        seasonal,
      )}
    </div>
  );
}
