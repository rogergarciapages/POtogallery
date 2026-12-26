import type { TransparencyAggregate } from "@potoalbum/album-schema";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

interface TransparencyViewProps {
  aggregate: TransparencyAggregate;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatQuotaValue(value: number, unit: string): string {
  if (unit === "bytes") return formatBytes(value);
  if (unit === "days") return `${value} días`;
  if (unit === "shares") return `${value} sesiones`;
  if (unit === "commits") return `${value} registros`;
  return `${value} uds.`;
}

export function TransparencyView({ aggregate }: TransparencyViewProps) {
  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <header className="border-b border-[var(--hairline)] bg-[var(--canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-stone-600 transition-colors hover:text-stone-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Volver al álbum</span>
          </Link>
          <span className="font-[family-name:var(--font-serif)] text-xl text-stone-900">
            POtoalbum
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-20 pt-10 sm:px-8 sm:pt-14">
        <section className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
            Datos agregados y anónimos · Periodo {aggregate.period}
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-serif)] text-4xl text-stone-900 sm:text-5xl">
            Transparencia y trazabilidad
          </h1>
          <p className="mt-3 text-base leading-relaxed text-stone-600">
            Resumen público validado con{" "}
            <code className="rounded bg-stone-200/70 px-1.5 py-0.5 text-xs">
              packages/album-schema
            </code>
            . Sin datos personales: únicamente volumen agregado en nube,
            cuotas independientes y pesos de referencia para{" "}
            <code className="rounded bg-stone-200/70 px-1.5 py-0.5 text-xs">
              revenue-ledger
            </code>
            .
          </p>
        </section>

        {/* Summary cards */}
        <section
          aria-label="Métricas agregadas"
          className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
            <p className="text-xs text-stone-500">Álbumes activos</p>
            <p className="mt-2 text-3xl font-light text-stone-900">
              {aggregate.activeAlbumsCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
            <p className="text-xs text-stone-500">Recuerdos almacenados</p>
            <p className="mt-2 text-3xl font-light text-stone-900">
              {aggregate.storedMemoriesCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5">
            <p className="text-xs text-stone-500">Volumen total verificado</p>
            <p className="mt-2 text-3xl font-light text-stone-900">
              {formatBytes(aggregate.totalStoredBytes)}
            </p>
          </div>
        </section>

        {/* Cloud storage distribution */}
        <section aria-labelledby="cloud-heading" className="mt-12">
          <h2
            id="cloud-heading"
            className="text-sm font-semibold uppercase tracking-[0.12em] text-stone-500"
          >
            Distribución real en nube (GCP / AWS)
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {aggregate.cloudDistribution.map((entry) => (
              <div
                key={`${entry.provider}-${entry.region}`}
                className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5"
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold uppercase text-stone-900">
                    {entry.provider} · {entry.region}
                  </span>
                  <span className="text-sm text-stone-600">
                    {entry.sharePercent.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-stone-800"
                    style={{ width: `${entry.sharePercent}%` }}
                  />
                </div>
                <p className="mt-3 text-xs text-stone-500">
                  {formatBytes(entry.totalBytes)} · {entry.objectCount} objetos
                  verificados
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 6 Independent Quotas & revenue-ledger reference */}
        <section aria-labelledby="quotas-heading" className="mt-12">
          <h2
            id="quotas-heading"
            className="text-sm font-semibold uppercase tracking-[0.12em] text-stone-500"
          >
            Cuotas independientes y referencia de peso (revenue-ledger)
          </h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface)]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-[var(--hairline)] bg-stone-50/70 text-xs text-stone-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Cuota</th>
                  <th className="px-5 py-3 font-medium">Uso agregado</th>
                  <th className="px-5 py-3 font-medium">Peso revenue-ledger</th>
                  <th className="hidden px-5 py-3 font-medium sm:table-cell">
                    Criterio de atribución
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {aggregate.quotaAggregates.map((quota) => {
                  const ledger = aggregate.revenueLedgerReference.find(
                    (ref) => ref.category === quota.category,
                  );
                  return (
                    <tr key={quota.category}>
                      <td className="px-5 py-3.5 font-medium text-stone-900">
                        {quota.label}
                      </td>
                      <td className="px-5 py-3.5 text-stone-600">
                        {formatQuotaValue(quota.aggregateUsed, quota.unit)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-stone-800">
                        {(quota.revenueLedgerWeight * 100).toFixed(0)}%
                      </td>
                      <td className="hidden px-5 py-3.5 text-xs text-stone-500 sm:table-cell">
                        {ledger?.basis ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
