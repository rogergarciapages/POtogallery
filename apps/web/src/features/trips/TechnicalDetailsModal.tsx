"use client";

import {
  GEAR_CATEGORY_LABELS,
  formatCurrencyCents,
  formatGearLabel,
  type MarketplaceListing,
  type MediaAsset,
  type TripLayoutMode,
} from "@potoalbum/album-schema";
import { ExternalLink, Tag } from "lucide-react";
import Link from "next/link";
import { EditorModal } from "@/features/trips/EditorModal";

interface TechnicalDetailsModalProps {
  asset: MediaAsset | null;
  layoutMode: TripLayoutMode;
  schemaVersion: string;
  retentionDays?: number;
  extraLedgerInfo?: string;
  saleListingsById?: Map<string, MarketplaceListing>;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function TechnicalDetailsModal({
  asset,
  layoutMode,
  schemaVersion,
  retentionDays = 365,
  extraLedgerInfo,
  saleListingsById,
  onClose,
}: TechnicalDetailsModalProps) {
  return (
    <EditorModal
      open={asset !== null}
      title={
        asset
          ? `Detalles técnicos · ${asset.caption ?? asset.alt}`
          : "Detalles técnicos"
      }
      subtitle="Trazabilidad real de almacenamiento, metadatos EXIF y contrato album-schema."
      onClose={onClose}
    >
      {asset && (
        <div className="space-y-5 text-xs text-stone-700">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/70 p-4">
              <h2 className="font-semibold text-stone-900">
                Trazabilidad en nube
              </h2>
              <dl className="mt-2 space-y-1.5">
                <div>
                  <dt className="inline text-stone-500">Proveedor: </dt>
                  <dd className="inline uppercase">
                    {asset.storageLocation.provider}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Región: </dt>
                  <dd className="inline">{asset.storageLocation.region}</dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Bucket: </dt>
                  <dd className="inline break-all font-mono text-[11px]">
                    {asset.storageLocation.bucket}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Clase: </dt>
                  <dd className="inline">
                    {asset.storageLocation.storageClass}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Peso real: </dt>
                  <dd className="inline">
                    {formatBytes(asset.storageLocation.bytes)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/70 p-4">
              <h2 className="font-semibold text-stone-900">Metadatos EXIF</h2>
              <dl className="mt-2 space-y-1.5">
                <div>
                  <dt className="inline text-stone-500">Cámara: </dt>
                  <dd className="inline">
                    {asset.exif?.cameraMake || asset.exif?.cameraModel
                      ? `${asset.exif.cameraMake ?? ""} ${asset.exif.cameraModel ?? ""}`.trim()
                      : "Sin cámara registrada"}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Óptica: </dt>
                  <dd className="inline">
                    {asset.exif?.focalLengthMm
                      ? `${asset.exif.focalLengthMm}mm · f/${asset.exif.apertureFNumber ?? "—"} · ISO ${asset.exif.iso ?? "—"}`
                      : "Sin datos ópticos"}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Dimensiones: </dt>
                  <dd className="inline">
                    {asset.width} × {asset.height} px
                  </dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Formato: </dt>
                  <dd className="inline">{asset.mimeType}</dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">GPS: </dt>
                  <dd className="inline">
                    {asset.exif?.gpsRedacted === false
                      ? "Presente"
                      : "Redactado por privacidad"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/70 p-4">
              <h2 className="font-semibold text-stone-900">
                Presentación y esquema
              </h2>
              <dl className="mt-2 space-y-1.5">
                <div>
                  <dt className="inline text-stone-500">Layout: </dt>
                  <dd className="inline">{layoutMode}</dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Marco: </dt>
                  <dd className="inline">
                    {asset.presentation?.frameStyle ?? "none"}
                  </dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Encuadre: </dt>
                  <dd className="inline font-mono text-[11px]">
                    {asset.presentation?.focalX ?? 50}% /{" "}
                    {asset.presentation?.focalY ?? 50}% ·{" "}
                    {(asset.presentation?.zoom ?? 1).toFixed(2)}×
                  </dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Retención: </dt>
                  <dd className="inline">{retentionDays} días</dd>
                </div>
                <div>
                  <dt className="inline text-stone-500">Contrato: </dt>
                  <dd className="inline font-mono text-[11px]">
                    album-schema v{schemaVersion}
                    {extraLedgerInfo ? ` · ${extraLedgerInfo}` : ""}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {asset.gearItems && asset.gearItems.length > 0 && (
            <div className="rounded-2xl border border-[var(--hairline)] bg-stone-50/70 p-4">
              <h2 className="font-semibold text-stone-900">
                Equipo fotográfico asignado
              </h2>
              <ul className="mt-2.5 flex flex-wrap gap-2">
                {asset.gearItems.map((item) => {
                  const liveListing = saleListingsById?.get(item.id);
                  const isForSale = Boolean(
                    liveListing?.forSale || item.sale?.forSale,
                  );
                  const priceCents =
                    liveListing?.priceCents ?? item.sale?.priceCents;
                  const currency =
                    liveListing?.currency ?? item.sale?.currency ?? "EUR";

                  if (isForSale && priceCents) {
                    return (
                      <li key={item.id}>
                        <Link
                          href={`/market/${item.id}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-stone-900 bg-stone-900 px-3 py-1 text-[11px] text-stone-50 transition-colors hover:bg-stone-800"
                        >
                          <Tag className="h-3 w-3" aria-hidden="true" />
                          <span className="font-medium">
                            {formatGearLabel(item)}
                          </span>
                          <span className="text-stone-300">
                            · {formatCurrencyCents(priceCents, currency)}
                          </span>
                          <ExternalLink
                            className="h-3 w-3 text-stone-300"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={item.id}
                      className="rounded-full border border-stone-200 bg-white px-3 py-1 text-[11px] text-stone-800"
                    >
                      <span className="text-stone-400">
                        {GEAR_CATEGORY_LABELS[item.category]}:{" "}
                      </span>
                      <span className="font-medium">
                        {formatGearLabel(item)}
                      </span>
                      {item.notes ? (
                        <span className="text-stone-500"> · {item.notes}</span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="flex justify-end border-t border-[var(--hairline)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </EditorModal>
  );
}
