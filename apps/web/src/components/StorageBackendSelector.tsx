"use client";

import {
  AWS_S3_MONTHLY_EGRESS_CAP_GB,
  R2_JURISDICTION_CATALOG,
  type AwsRegionCode,
  type EgressGuardMode,
  type R2Jurisdiction,
  type StorageBackend,
} from "@potoalbum/album-schema";
import { Check, Cloud, Globe2, Shield, Zap } from "lucide-react";
import { AwsRegionSelector } from "@/components/AwsRegionSelector";
import type { ConfiguredStorageCapabilities } from "@/lib/storage/s3-client";

interface StorageBackendSelectorProps {
  backend: StorageBackend;
  awsRegion: AwsRegionCode;
  r2Jurisdiction: R2Jurisdiction;
  egressGuardMode?: EgressGuardMode;
  onBackendChange: (next: StorageBackend) => void;
  onAwsRegionChange: (next: AwsRegionCode) => void;
  onR2JurisdictionChange: (next: R2Jurisdiction) => void;
  onEgressGuardChange?: (next: EgressGuardMode) => void;
  capabilities?: ConfiguredStorageCapabilities;
  disabled?: boolean;
  compact?: boolean;
}

const EGRESS_GUARD_OPTIONS: Array<{
  id: EgressGuardMode;
  label: string;
  detail: string;
}> = [
  {
    id: "alert_only",
    label: "Avisar al 80 % (40 GB)",
    detail: "Te avisamos con botón de migración a R2 en 1 clic.",
  },
  {
    id: "pause_hd",
    label: "Pausar descargas HD al 100 %",
    detail: "Evita sobrecostes AWS hasta que amplíes o migres a R2.",
  },
  {
    id: "auto_migrate_r2",
    label: "Auto-migrar a Cloudflare R2",
    detail: "Pasa automáticamente a R2 (0 € egress) si llega al límite.",
  },
];

/**
 * Use-case driven dual storage selector letting photographers choose between:
 * - AWS S3 real (private / archive / exact country residency, 50 GB/mo traffic, 1-click R2 migration)
 * - Cloudflare R2 (public / store / viral high traffic, 0 € egress, EU GDPR or Global Edge)
 */
export function StorageBackendSelector({
  backend,
  awsRegion,
  r2Jurisdiction,
  egressGuardMode = "alert_only",
  onBackendChange,
  onAwsRegionChange,
  onR2JurisdictionChange,
  onEgressGuardChange,
  capabilities,
  disabled = false,
  compact = false,
}: StorageBackendSelectorProps) {
  const enforceLive = Boolean(capabilities?.hasAnyLiveBackend);
  const awsAvailable = !enforceLive || (capabilities?.awsRegionsLive.length ?? 0) > 0;
  const r2Available =
    !enforceLive || (capabilities?.r2JurisdictionsLive.length ?? 0) > 0;

  return (
    <div className="space-y-4">
      {capabilities && !capabilities.hasAnyLiveBackend && (
        <p className="rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)]/70 px-3 py-2 text-[11px] text-stone-600">
          Entorno de pruebas activo (almacenamiento de respaldo): al añadir tus
          buckets de Cloudflare R2 o AWS S3 en Coolify se activarán
          automáticamente solo las zonas con bucket real.
        </p>
      )}

      {/* Step 1: Choose Storage Engine by Use Case */}
      <div
        role="radiogroup"
        aria-label="Seleccionar motor de almacenamiento"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        <button
          type="button"
          role="radio"
          aria-checked={backend === "aws_s3"}
          disabled={disabled || !awsAvailable}
          onClick={() => {
            if (awsAvailable) onBackendChange("aws_s3");
          }}
          className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)] ${
            !awsAvailable
              ? "cursor-not-allowed border-[var(--hairline)] bg-[var(--surface-subtle)]/50 text-stone-500 opacity-65"
              : backend === "aws_s3"
                ? "hl-p3 cursor-pointer"
                : "cursor-pointer border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400 disabled:cursor-not-allowed disabled:opacity-60"
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Privado / Archivo por país</span>
              </span>
              {!awsAvailable ? (
                <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-stone-500">
                  Próximamente
                </span>
              ) : backend === "aws_s3" ? (
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] text-stone-600">
                  AWS S3
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed opacity-85">
              Ideal para recuerdos privados, familia o elegir país exacto
              (España, Irlanda, Alemania, EE. UU.). Hasta{" "}
              <strong>{AWS_S3_MONTHLY_EGRESS_CAP_GB} GB/mes</strong> de
              tráfico; si crece, migras a Cloudflare R2 en 1 clic.
            </p>
          </div>
          <p className="mt-3 border-t border-current/10 pt-2 font-mono text-[10px] opacity-80">
            AWS S3 Real · {enforceLive ? `${capabilities?.awsRegionsLive.length} zonas activas` : "6 regiones"} · Migrable a R2
          </p>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={backend === "cloudflare_r2"}
          disabled={disabled || !r2Available}
          onClick={() => {
            if (r2Available) onBackendChange("cloudflare_r2");
          }}
          className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)] ${
            !r2Available
              ? "cursor-not-allowed border-[var(--hairline)] bg-[var(--surface-subtle)]/50 text-stone-500 opacity-65"
              : backend === "cloudflare_r2"
                ? "hl-p3 cursor-pointer"
                : "cursor-pointer border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400 disabled:cursor-not-allowed disabled:opacity-60"
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Público / Tienda / Alto tráfico</span>
              </span>
              {!r2Available ? (
                <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-stone-500">
                  Próximamente
                </span>
              ) : backend === "cloudflare_r2" ? (
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 font-mono text-[10px] text-stone-600">
                  Cloudflare R2
                </span>
              )}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed opacity-85">
              Pensado para tiendas, catálogos, dropshipping, eventos con muchos
              invitados o contenido con mucho tráfico desde el día 1.
            </p>
          </div>
          <p className="mt-3 border-t border-current/10 pt-2 font-mono text-[10px] opacity-80">
            Cloudflare R2 · 0 €/GB egress · Edge global
          </p>
        </button>
      </div>

      {/* Step 2: Engine-Specific Configuration */}
      {backend === "aws_s3" ? (
        <div className="space-y-3.5">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
              Región AWS S3
            </p>
            <AwsRegionSelector
              value={awsRegion}
              onChange={onAwsRegionChange}
              disabled={disabled}
              compact={compact}
              availableRegions={capabilities?.awsRegionsLive}
              enforceAvailableOnly={enforceLive}
            />
          </div>

          {onEgressGuardChange && (
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-3.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-800">
                <Shield className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>
                  Protección si supera {AWS_S3_MONTHLY_EGRESS_CAP_GB} GB de
                  tráfico mensual en AWS S3
                </span>
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {EGRESS_GUARD_OPTIONS.map((opt) => {
                  const active = egressGuardMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => onEgressGuardChange(opt.id)}
                      className={`cursor-pointer rounded-xl border p-2.5 text-left transition-colors ${
                        active
                          ? "hl-p2"
                          : "border-[var(--hairline)] bg-[var(--canvas)] text-stone-700 hover:border-stone-400"
                      }`}
                    >
                      <p className="text-[11px] font-semibold leading-tight">
                        {opt.label}
                      </p>
                      <p className="mt-1 text-[10px] leading-snug opacity-80">
                        {opt.detail}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-500">
            Jurisdicción Cloudflare R2
          </p>
          <div
            role="radiogroup"
            aria-label="Seleccionar jurisdicción Cloudflare R2"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            {R2_JURISDICTION_CATALOG.map((item) => {
              const active = r2Jurisdiction === item.code;
              const isJurisdictionLive =
                !enforceLive ||
                Boolean(capabilities?.r2JurisdictionsLive.includes(item.code));
              const isComingSoon = enforceLive && !isJurisdictionLive;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={disabled || isComingSoon}
                  onClick={() => {
                    if (!isComingSoon) onR2JurisdictionChange(item.code);
                  }}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-colors ${
                    isComingSoon
                      ? "cursor-not-allowed border-[var(--hairline)] bg-[var(--surface-subtle)]/50 text-stone-500 opacity-65"
                      : active
                        ? "hl-p3 cursor-pointer"
                        : "cursor-pointer border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400 disabled:cursor-not-allowed disabled:opacity-60"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <Globe2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{item.shortLabel}</span>
                      </span>
                      {isComingSoon ? (
                        <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-stone-500">
                          Próximamente
                        </span>
                      ) : active ? (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : enforceLive ? (
                        <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-stone-600">
                          Activa
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 font-mono text-[10px] opacity-80">
                      {item.jurisdiction}
                    </p>
                    {!compact && (
                      <p className="mt-1.5 text-[11px] leading-snug opacity-80">
                        {item.complianceNote}
                      </p>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between border-t border-current/10 pt-2 font-mono text-[10px]">
                    <span className="opacity-75">Egress / Tráfico CDN</span>
                    <span className="font-semibold">0,00 €/GB</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
