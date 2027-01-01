"use client";

import {
  AWS_REGION_CATALOG,
  MARKETPLACE_MIN_PRICE_EUR,
  PLAN_CATALOG_LIST,
} from "@potoalbum/album-schema";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Info,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  DOC_GROUPS,
  DOC_PAGES,
  getDocHref,
  type DocCodeBlock,
  type DocPageDefinition,
} from "@/features/docs/docs-content";

interface DocsShellProps {
  page: DocPageDefinition;
  isDocsSubdomain: boolean;
}

function formatStorageLabel(gb: number): string {
  return gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`;
}

function CodeBlockCard({ block }: { block: DocCodeBlock }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(block.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--hairline)] bg-[var(--surface-subtle)] px-4 py-2.5 text-xs">
        <span className="font-medium text-stone-700">{block.label}</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
            {block.language}
          </span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-stone-700 transition-colors hover:border-stone-400"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" aria-hidden="true" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Copiar</span>
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto bg-[var(--canvas)] p-4 font-mono text-xs leading-relaxed text-stone-800">
        <code>{block.code}</code>
      </pre>
    </div>
  );
}

function LivePlansSpecTable() {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-[var(--surface)]">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="border-b border-[var(--hairline)] bg-[var(--surface-subtle)] text-stone-500">
          <tr>
            <th className="px-4 py-3 font-medium">Plan</th>
            <th className="px-4 py-3 font-medium">Precio</th>
            <th className="px-4 py-3 font-medium">Almacenamiento</th>
            <th className="px-4 py-3 font-medium">CDN / mes</th>
            <th className="px-4 py-3 font-medium">Viajes</th>
            <th className="px-4 py-3 font-medium">Marketplace</th>
            <th className="px-4 py-3 font-medium">Ciclos</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--hairline)]">
          {PLAN_CATALOG_LIST.map((plan) => (
            <tr key={plan.id}>
              <td className="px-4 py-3 font-semibold text-stone-900">
                {plan.name}
              </td>
              <td className="px-4 py-3 font-mono text-stone-800">
                {plan.id === "free"
                  ? "0 €"
                  : plan.monthlyEur !== null
                    ? `${plan.annualMonthlyEquivalentEur?.toFixed(2).replace(".", ",")} € anual · ${plan.monthlyEur.toFixed(2).replace(".", ",")} €/mes`
                    : `${plan.annualTotalEur?.toFixed(2).replace(".", ",")} €/año (solo anual)`}
              </td>
              <td className="px-4 py-3 font-mono font-semibold text-stone-900">
                {formatStorageLabel(plan.storageLimitGb)}
              </td>
              <td className="px-4 py-3 font-mono text-stone-800">
                {formatStorageLabel(plan.cdnBandwidthLimitGb)}
              </td>
              <td className="px-4 py-3 text-stone-700">
                {plan.maxTrips === null ? "Ilimitados" : `${plan.maxTrips}`}
              </td>
              <td className="px-4 py-3 font-mono text-stone-700">
                {(plan.marketplaceFeeRate * 100).toFixed(0)} % (&gt;=
                {MARKETPLACE_MIN_PRICE_EUR} €)
              </td>
              <td className="px-4 py-3 font-mono text-[11px] text-stone-600">
                {plan.allowedBillingIntervals.join(", ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LiveAwsRegionsTable() {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-[var(--surface)]">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="border-b border-[var(--hairline)] bg-[var(--surface-subtle)] text-stone-500">
          <tr>
            <th className="px-4 py-3 font-medium">Región AWS</th>
            <th className="px-4 py-3 font-medium">Jurisdicción</th>
            <th className="px-4 py-3 font-medium">Bucket estándar</th>
            <th className="px-4 py-3 font-medium">STANDARD / IA / GLACIER (€/GB·mes)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--hairline)]">
          {AWS_REGION_CATALOG.map((region) => (
            <tr key={region.code}>
              <td className="px-4 py-3 font-mono font-semibold text-stone-900">
                {region.code}
                <p className="font-sans text-[11px] font-normal text-stone-500">
                  {region.shortLabel}
                </p>
              </td>
              <td className="px-4 py-3 text-stone-700">
                {region.jurisdiction}
              </td>
              <td className="px-4 py-3 font-mono text-[11px] text-stone-600">
                gitphoto-{region.code}-vault
              </td>
              <td className="px-4 py-3 font-mono text-[11px] text-stone-800">
                {region.ratesEur.STANDARD_GB_MONTH.toFixed(4)} /{" "}
                {region.ratesEur.STANDARD_IA_GB_MONTH.toFixed(4)} /{" "}
                {region.ratesEur.GLACIER_IR_GB_MONTH.toFixed(4)} €
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DocsShell({ page, isDocsSubdomain }: DocsShellProps) {
  const [query, setQuery] = useState("");

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_PAGES;
    return DOC_PAGES.filter((p) => {
      const hay = [
        p.title,
        p.navTitle,
        p.subtitle,
        ...p.keywords,
        ...p.sections.map((s) => s.heading),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query]);

  const currentIdx = DOC_PAGES.findIndex((p) => p.slug === page.slug);
  const prevPage = currentIdx > 0 ? DOC_PAGES[currentIdx - 1] : null;
  const nextPage =
    currentIdx >= 0 && currentIdx < DOC_PAGES.length - 1
      ? DOC_PAGES[currentIdx + 1]
      : null;

  const mainSiteUrl = isDocsSubdomain ? "https://gitphoto.com" : "/";

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      {/* Sticky Docs Header */}
      <header className="sticky top-0 z-20 border-b border-[var(--hairline)]/80 bg-[var(--canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              href={getDocHref("inicio", isDocsSubdomain)}
              aria-label="docs.gitphoto.com — Documentación"
              className="inline-flex items-center gap-2.5"
            >
              <img
                src="/brand/gitphoto-logo-light.svg"
                alt="gitphoto"
                width={560}
                height={106}
                className="brand-logo-light h-6 w-auto sm:h-7"
              />
              <img
                src="/brand/gitphoto-logo-dark.svg"
                alt="gitphoto"
                width={560}
                height={106}
                className="brand-logo-dark h-6 w-auto sm:h-7"
              />
              <span className="hl-p3 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold">
                docs
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href={mainSiteUrl}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 transition-colors hover:text-stone-900"
            >
              <span>gitphoto.com</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <Link
              href={isDocsSubdomain ? "https://gitphoto.com/account?tab=git" : "/account?tab=git"}
              className="hidden rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-stone-800 transition-colors hover:border-stone-400 sm:inline-flex"
            >
              Panel Git Pro
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-8 sm:px-8 lg:grid-cols-12 lg:py-12">
        {/* LEFT SIDEBAR: Search + Grouped Docs Navigation */}
        <aside className="lg:col-span-3">
          <div className="lg:sticky lg:top-24">
            <label className="relative block">
              <span className="sr-only">Buscar en la documentación</span>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar guías (Git, AWS, CDN)..."
                className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--surface)] py-2 pl-9 pr-3 text-xs text-stone-900 outline-none transition-colors focus:border-stone-500"
              />
            </label>

            <nav
              aria-label="Índice de documentación"
              className="mt-6 space-y-5"
            >
              {DOC_GROUPS.map((group) => {
                const items = filteredPages.filter((p) => p.group === group.id);
                if (items.length === 0) return null;
                return (
                  <div key={group.id}>
                    <p className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-500">
                      {group.label}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {items.map((item) => {
                        const active = item.slug === page.slug;
                        return (
                          <li key={item.slug}>
                            <Link
                              href={getDocHref(item.slug, isDocsSubdomain)}
                              aria-current={active ? "page" : undefined}
                              className={`block rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                                active
                                  ? "hl-p2"
                                  : "text-stone-600 hover:bg-[var(--surface)] hover:text-stone-900"
                              }`}
                            >
                              {item.navTitle}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}

              {filteredPages.length === 0 && (
                <p className="px-2.5 text-xs text-stone-500">
                  Sin resultados para «{query}».
                </p>
              )}
            </nav>

            {/* Quick section anchor TOC on desktop */}
            <div className="mt-8 hidden border-t border-[var(--hairline)] pt-5 lg:block">
              <p className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-500">
                En esta página
              </p>
              <ul className="mt-2 space-y-1.5 px-2.5 text-xs text-stone-500">
                {page.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block truncate transition-colors hover:text-stone-900"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        {/* MAIN ARTICLE */}
        <main className="min-w-0 lg:col-span-9">
          <article className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 shadow-xs sm:p-10">
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-stone-700">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>docs.gitphoto.com</span>
              </span>
              <span>·</span>
              <span>Lectura aprox. {page.readTime}</span>
            </div>

            <h1 className="mt-3 font-[family-name:var(--font-serif)] text-3xl leading-tight text-stone-900 sm:text-4xl">
              {page.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-stone-600 sm:text-base">
              {page.subtitle}
            </p>

            <div className="mt-8 space-y-10 border-t border-[var(--hairline)] pt-8">
              {page.sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 space-y-4"
                >
                  <h2 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                    {section.heading}
                  </h2>

                  {section.paragraphs?.map((para) => (
                    <p
                      key={para}
                      className="text-sm leading-relaxed text-stone-600"
                    >
                      {para}
                    </p>
                  ))}

                  {section.bullets && (
                    <ul className="space-y-2 text-sm leading-relaxed text-stone-600">
                      {section.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5">
                          <Check
                            className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                            aria-hidden="true"
                          />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.dynamicWidget === "plans_table" && (
                    <LivePlansSpecTable />
                  )}

                  {section.dynamicWidget === "aws_regions_table" && (
                    <LiveAwsRegionsTable />
                  )}

                  {section.table && (
                    <div className="overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)]">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="border-b border-[var(--hairline)] bg-[var(--surface-subtle)] text-stone-500">
                          <tr>
                            {section.table.headers.map((header) => (
                              <th
                                key={header}
                                className="px-4 py-3 font-medium"
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--hairline)]">
                          {section.table.rows.map((row) => (
                            <tr key={row.join("|")}>
                              {row.map((cell, idx) => (
                                <td
                                  key={`${cell}-${idx}`}
                                  className={`px-4 py-3 ${
                                    idx === 0
                                      ? "font-mono font-semibold text-stone-900"
                                      : "text-stone-600"
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {section.codeBlocks?.map((block) => (
                    <CodeBlockCard key={block.label} block={block} />
                  ))}

                  {section.callout && (
                    <div
                      className={`flex items-start gap-3 rounded-2xl border p-4 text-xs leading-relaxed ${
                        section.callout.tone === "warning"
                          ? "border-amber-200 bg-amber-50/80 text-amber-950"
                          : section.callout.tone === "tip"
                            ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
                            : "hl-p4 border-[var(--hl-border)] text-stone-800"
                      }`}
                    >
                      {section.callout.tone === "warning" ? (
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                      ) : section.callout.tone === "tip" ? (
                        <Sparkles
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                      ) : (
                        <Info
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p className="font-semibold">{section.callout.title}</p>
                        <p className="mt-1 opacity-90">
                          {section.callout.body}
                        </p>
                      </div>
                    </div>
                  )}
                </section>
              ))}
            </div>

            {/* Previous / Next article footer */}
            <nav
              aria-label="Navegación entre guías"
              className="mt-12 grid grid-cols-1 gap-3 border-t border-[var(--hairline)] pt-6 sm:grid-cols-2"
            >
              {prevPage ? (
                <Link
                  href={getDocHref(prevPage.slug, isDocsSubdomain)}
                  className="flex flex-col rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4 transition-colors hover:border-stone-400"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                    <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    <span>Anterior</span>
                  </span>
                  <span className="mt-1 text-sm font-semibold text-stone-900">
                    {prevPage.navTitle}
                  </span>
                </Link>
              ) : (
                <div />
              )}

              {nextPage && (
                <Link
                  href={getDocHref(nextPage.slug, isDocsSubdomain)}
                  className="flex flex-col items-end rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4 text-right transition-colors hover:border-stone-400"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                    <span>Siguiente</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="mt-1 text-sm font-semibold text-stone-900">
                    {nextPage.navTitle}
                  </span>
                </Link>
              )}
            </nav>
          </article>
        </main>
      </div>
    </div>
  );
}
