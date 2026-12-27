"use client";

import {
  AWS_REGION_CATALOG,
  type AwsRegionCode,
} from "@potoalbum/album-schema";
import { Check, Globe2 } from "lucide-react";

interface AwsRegionSelectorProps {
  value: AwsRegionCode;
  onChange: (next: AwsRegionCode) => void;
  disabled?: boolean;
  compact?: boolean;
}

/**
 * Clean multi-region AWS S3 selector showing real regional pricing,
 * jurisdiction/GDPR residency, and transparent rate comparison.
 */
export function AwsRegionSelector({
  value,
  onChange,
  disabled = false,
  compact = false,
}: AwsRegionSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Seleccionar zona de almacenamiento AWS S3"
      className={`grid grid-cols-1 gap-2.5 ${
        compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"
      }`}
    >
      {AWS_REGION_CATALOG.map((region) => {
        const active = value === region.code;
        return (
          <button
            key={region.code}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(region.code)}
            className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)] disabled:cursor-not-allowed disabled:opacity-60 ${
              active
                ? "hl-p3"
                : "border-[var(--hairline)] bg-[var(--canvas)] text-stone-800 hover:border-stone-400"
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Globe2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-semibold leading-tight">
                    {region.shortLabel}
                  </span>
                </div>
                {active ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-stone-600">
                    {region.priceTierLabel}
                  </span>
                )}
              </div>

              <p className="mt-1 font-mono text-[10px] opacity-80">
                {region.code} · {region.jurisdiction}
              </p>

              {!compact && (
                <p className="mt-1.5 text-[11px] leading-snug opacity-80">
                  {region.complianceNote}
                </p>
              )}
            </div>

            <div className="mt-2.5 flex items-baseline justify-between gap-2 border-t border-current/10 pt-2 font-mono text-[10px]">
              <span className="opacity-75">S3 Standard</span>
              <span className="font-semibold">
                {region.ratesEur.STANDARD_GB_MONTH.toFixed(4)} €/GB·mes
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
