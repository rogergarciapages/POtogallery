"use client";

import type {
  GitAccessTokenSummary,
  GitSyncCommitRecord,
} from "@potoalbum/album-schema";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GitBranch,
  KeyRound,
  Loader2,
  Play,
  ShieldCheck,
  Terminal,
  Trash2,
  Workflow,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

interface GitProWalkthroughProps {
  initialTokens: GitAccessTokenSummary[];
  initialCommits: GitSyncCommitRecord[];
  headlessCliReady: boolean;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "Nunca";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function GitProWalkthrough({
  initialTokens,
  initialCommits,
  headlessCliReady,
}: GitProWalkthroughProps) {
  const [tokens, setTokens] = useState<GitAccessTokenSummary[]>(initialTokens);
  const [commits, setCommits] = useState<GitSyncCommitRecord[]>(initialCommits);
  const [origin, setOrigin] = useState("https://gitphoto.com");
  const [mode, setMode] = useState<"local_cli" | "github_actions">("local_cli");

  // Token creation form
  const [tokenName, setTokenName] = useState("Mi portátil · Git CLI");
  const [expiresInDays, setExpiresInDays] = useState<string>("90");
  const [creatingToken, setCreatingToken] = useState(false);
  const [freshSecretToken, setFreshSecretToken] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Copy feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Live Dry-Run test state
  const [dryRunSlug, setDryRunSlug] = useState("costa-brava-otono");
  const [runningDryRun, setRunningDryRun] = useState(false);
  const [dryRunResult, setDryRunResult] = useState<{
    ok: boolean;
    message: string;
    tripExists?: boolean;
    validatedAssetsCount?: number;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCreateToken = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!tokenName.trim()) return;
    setCreatingToken(true);
    setErrorMsg(null);
    setFreshSecretToken(null);

    try {
      const days =
        expiresInDays === "never" ? null : Math.max(1, Number(expiresInDays));
      const res = await fetch("/api/git/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tokenName.trim(),
          expiresInDays: days,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        token?: GitAccessTokenSummary;
        secretToken?: string;
      };
      if (!res.ok || !data.token) {
        setErrorMsg(data.error ?? "No se pudo crear el token Git.");
        return;
      }
      setTokens((prev) => [data.token!, ...prev]);
      setFreshSecretToken(data.secretToken ?? null);
      setTokenName("");
    } catch {
      setErrorMsg("Error de red al crear el token Git.");
    } finally {
      setCreatingToken(false);
    }
  };

  const handleRevokeToken = async (id: string) => {
    setRevokingId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/git/tokens/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        error?: string;
        revokedAt?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error ?? "No se pudo revocar el token.");
        return;
      }
      setTokens((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, revokedAt: data.revokedAt ?? new Date().toISOString() }
            : t,
        ),
      );
    } finally {
      setRevokingId(null);
    }
  };

  const handleRunDryRun = async () => {
    const cleanSlug =
      dryRunSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "viaje-prueba";
    setDryRunSlug(cleanSlug);
    setRunningDryRun(true);
    setErrorMsg(null);
    setDryRunResult(null);

    try {
      const sampleSha =
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
      const res = await fetch("/api/git/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripSlug: cleanSlug,
          tripTitle: cleanSlug.replace(/-/g, " "),
          branch: `trip/${cleanSlug}`,
          commitSha: "a1b2c3d4e5f6",
          commitMessage: "test(git-pro): verificación Dry-run desde cuenta",
          stripGps: true,
          dryRun: true,
          assets: [
            {
              filename: "amanecer-01.jpg",
              sha256: sampleSha,
              bytes: 1_240_000,
              mimeType: "image/jpeg",
              caption: "Foto de prueba Dry-run",
            },
          ],
          notes: [
            {
              filename: "diario.md",
              body: "# Nota de prueba\nValidada contra @potoalbum/album-schema.",
              kind: "note",
            },
          ],
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        tripExists?: boolean;
        validatedAssetsCount?: number;
        commit?: GitSyncCommitRecord | null;
      };
      if (!res.ok) {
        setDryRunResult({
          ok: false,
          message: data.error ?? "La validación devolvió un error.",
        });
        return;
      }
      setDryRunResult({
        ok: true,
        message:
          data.message ??
          "Conexión y validación Zod verificadas correctamente.",
        tripExists: data.tripExists,
        validatedAssetsCount: data.validatedAssetsCount,
      });
      if (data.commit) {
        setCommits((prev) => [data.commit!, ...prev]);
      }
    } catch {
      setDryRunResult({
        ok: false,
        message: "Error de red al ejecutar la prueba Dry-run.",
      });
    } finally {
      setRunningDryRun(false);
    }
  };

  const tokenPlaceholder = freshSecretToken ?? "poto_git_TU_TOKEN_AQUI";

  const localCliSnippet = `# 1. Descarga el CLI ligero de gitphoto (Node 20+, cero dependencias)
curl -fsSL ${origin}/api/git/script -o .git/gitphoto-sync.mjs

# 2. Exporta tu token personal (nunca lo subas a Git)
export GITPHOTO_GIT_TOKEN="${tokenPlaceholder}"

# 3. Prueba sin modificar tu viaje (--dry-run)
node .git/gitphoto-sync.mjs --trip ${dryRunSlug} --dir ./albums/${dryRunSlug} --dry-run

# 4. Sincroniza fotos nuevas (deduplicadas por SHA-256) + notas .md sin GPS
node .git/gitphoto-sync.mjs --trip ${dryRunSlug} --dir ./albums/${dryRunSlug} --title "Mi viaje"`;

  const prePushHookSnippet = `#!/bin/sh
# Guarda este archivo en .git/hooks/pre-push y dale permisos: chmod +x .git/hooks/pre-push
if [ -n "$GITPHOTO_GIT_TOKEN" ]; then
  node .git/gitphoto-sync.mjs --trip ${dryRunSlug} --dir ./albums/${dryRunSlug}
fi`;

  const githubActionSnippet = `name: gitphoto Git Sync
on:
  push:
    branches: [main, "trip/*"]
    paths:
      - "albums/**"

jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Descargar gitphoto Sync CLI
        run: curl -fsSL ${origin}/api/git/script -o gitphoto-sync.mjs
      - name: Sincronizar viaje con gitphoto (GPS eliminado por defecto)
        env:
          GITPHOTO_GIT_TOKEN: \${{ secrets.GITPHOTO_GIT_TOKEN }}
          GITPHOTO_API_URL: ${origin}
        run: node gitphoto-sync.mjs --trip ${dryRunSlug} --dir ./albums/${dryRunSlug}`;

  const activeTokensCount = tokens.filter((t) => !t.revokedAt).length;

  return (
    <div className="mt-6 space-y-6">
      {/* Intro banner */}
      <section className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="hl-p3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em]">
              <GitBranch className="h-3 w-3" aria-hidden="true" />
              <span>Git Pro · Sincronización sin servidor Git propio</span>
            </span>
            <h2 className="mt-3 font-[family-name:var(--font-serif)] text-3xl text-stone-900">
              Sube y actualiza fotos desde tu terminal o GitHub
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Versiona tus viajes, orden y notas Markdown con Git mientras los
              archivos multimedia se suben directamente al bucket mediante URLs
              prefirmadas y deduplicación por{" "}
              <code className="font-mono text-xs">SHA-256</code>. Por defecto se
              elimina el GPS en cada subida.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-3 text-xs">
            <p className="text-stone-500">Estado Git Pro</p>
            <p className="mt-1 font-mono font-semibold text-stone-900">
              {activeTokensCount} tokens activos · {commits.length} commits
            </p>
            <Link
              href="/docs/git-repositorios"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-stone-800 underline decoration-stone-300 underline-offset-4 hover:text-stone-950"
            >
              <span>Ver docs completas (docs.gitphoto.com)</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {!headlessCliReady && (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
            <strong>Entorno local detectado:</strong> el botón de prueba{" "}
            <em>Dry-run</em> funciona ahora mismo con tu sesión activa. Para
            ejecutar el CLI o GitHub Actions con{" "}
            <code className="font-mono">Authorization: Bearer poto_git_...</code>{" "}
            sin cookies, añade{" "}
            <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> al
            entorno del servidor.
          </div>
        )}
      </section>

      {errorMsg && (
        <p
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          {errorMsg}
        </p>
      )}

      {/* STEP 1: Personal Access Tokens */}
      <section
        aria-labelledby="git-step-1"
        className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex items-center gap-2.5">
          <span className="hl-p2 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold">
            1
          </span>
          <h3
            id="git-step-1"
            className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
          >
            Genera tu token personal (PAT)
          </h3>
        </div>
        <p className="mt-1.5 text-xs text-stone-600">
          Solo guardamos el hash SHA-256 en Supabase con RLS. El token completo
          se muestra una única vez al crearlo y puedes revocarlo en 1 clic.
        </p>

        <form
          onSubmit={(e) => void handleCreateToken(e)}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <label className="flex-1 text-xs">
            <span className="font-medium text-stone-700">Nombre del token</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="Ej. MacBook Pro · GitHub Actions"
              className="mt-1.5 w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-stone-900"
            />
          </label>
          <label className="w-full text-xs sm:w-44">
            <span className="font-medium text-stone-700">Caducidad</span>
            <select
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2.5 text-sm text-stone-900"
            >
              <option value="30">30 días</option>
              <option value="90">90 días</option>
              <option value="365">1 año</option>
              <option value="never">Sin caducidad</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={creatingToken}
            className="hl-p1 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            {creatingToken ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Generar token</span>
          </button>
        </form>

        {freshSecretToken && (
          <div
            role="status"
            className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                Copia tu token ahora (no volverá a mostrarse):
              </span>
              <button
                type="button"
                onClick={() => void copyText("fresh-token", freshSecretToken)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-900 px-3 py-1 text-[11px] font-medium text-white hover:bg-emerald-800"
              >
                {copiedKey === "fresh-token" ? (
                  <>
                    <Check className="h-3 w-3" aria-hidden="true" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copiar token</span>
                  </>
                )}
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-white/80 px-3 py-2 font-mono text-xs text-emerald-950">
              <code>{freshSecretToken}</code>
            </pre>
          </div>
        )}

        {/* Active / Revoked tokens list */}
        {tokens.length > 0 && (
          <div className="mt-5 divide-y divide-[var(--hairline)] rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)]">
            {tokens.map((t) => {
              const isRevoked = Boolean(t.revokedAt);
              return (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-stone-900">
                      {t.name}{" "}
                      <span className="ml-1.5 font-mono text-[11px] font-normal text-stone-500">
                        {t.tokenPrefix}…
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      Creado {formatDateTime(t.createdAt)} · Último uso:{" "}
                      {formatDateTime(t.lastUsedAt)}
                      {t.expiresAt
                        ? ` · Caduca ${formatDateTime(t.expiresAt)}`
                        : ""}
                    </p>
                  </div>

                  {isRevoked ? (
                    <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
                      Revocado
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={revokingId === t.id}
                      onClick={() => void handleRevokeToken(t.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Revocar</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* STEP 2: Interactive Walkthrough (Local CLI / Git Hook vs GitHub Actions) */}
      <section
        aria-labelledby="git-step-2"
        className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="hl-p2 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold">
              2
            </span>
            <h3
              id="git-step-2"
              className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
            >
              Conecta tu flujo de trabajo
            </h3>
          </div>

          <div
            role="group"
            aria-label="Elegir flujo de sincronización Git"
            className="inline-flex rounded-full border border-[var(--hairline)] bg-[var(--canvas)] p-1 text-xs"
          >
            <button
              type="button"
              aria-pressed={mode === "local_cli"}
              onClick={() => setMode("local_cli")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium ${
                mode === "local_cli" ? "hl-p2" : "text-stone-600"
              }`}
            >
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Terminal / Git Hook</span>
            </button>
            <button
              type="button"
              aria-pressed={mode === "github_actions"}
              onClick={() => setMode("github_actions")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium ${
                mode === "github_actions" ? "hl-p2" : "text-stone-600"
              }`}
            >
              <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
              <span>GitHub Actions</span>
            </button>
          </div>
        </div>

        {mode === "local_cli" ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-stone-900">
                  A. Descargar CLI ligero y sincronizar una carpeta
                </p>
                <button
                  type="button"
                  onClick={() => void copyText("local-cli", localCliSnippet)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400"
                >
                  {copiedKey === "local-cli" ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copiar comandos</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-[11px] leading-relaxed text-stone-800">
                <code>{localCliSnippet}</code>
              </pre>
            </div>

            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-stone-900">
                  B. Automatizar en cada <code className="font-mono">git push</code>{" "}
                  (<code className="font-mono">.git/hooks/pre-push</code>)
                </p>
                <button
                  type="button"
                  onClick={() => void copyText("pre-push", prePushHookSnippet)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400"
                >
                  {copiedKey === "pre-push" ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copiar hook</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-[11px] leading-relaxed text-stone-800">
                <code>{prePushHookSnippet}</code>
              </pre>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-stone-900">
                  Archivo{" "}
                  <code className="font-mono">
                    .github/workflows/gitphoto-sync.yml
                  </code>
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void copyText("gh-action", githubActionSnippet)
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400"
                >
                  {copiedKey === "gh-action" ? (
                    <>
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copiar YAML</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-[var(--surface-subtle)] p-3.5 font-mono text-[11px] leading-relaxed text-stone-800">
                <code>{githubActionSnippet}</code>
              </pre>
              <p className="mt-3 text-[11px] text-stone-500">
                Añade tu token en{" "}
                <strong>
                  GitHub → Settings → Secrets and variables → Actions →{" "}
                  <code className="font-mono">GITPHOTO_GIT_TOKEN</code>
                </strong>
                . También dispones del endpoint webhook{" "}
                <code className="font-mono">{origin}/api/git/webhook/github</code>{" "}
                con verificación <code className="font-mono">X-Hub-Signature-256</code>.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* STEP 3: Live Dry-Run Verification */}
      <section
        aria-labelledby="git-step-3"
        className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex items-center gap-2.5">
          <span className="hl-p2 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold">
            3
          </span>
          <h3
            id="git-step-3"
            className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
          >
            Probar conexión y validación Zod (Dry-run)
          </h3>
        </div>
        <p className="mt-1.5 text-xs text-stone-600">
          Envía un manifiesto de prueba a{" "}
          <code className="font-mono">POST /api/git/sync</code> con{" "}
          <code className="font-mono">dryRun: true</code> para verificar
          permisos, validación{" "}
          <code className="font-mono">@potoalbum/album-schema</code> y registro
          de auditoría sin crear ni alterar viajes.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 text-xs">
            <span className="font-medium text-stone-700">
              Slug del viaje de prueba
            </span>
            <input
              type="text"
              value={dryRunSlug}
              onChange={(e) => setDryRunSlug(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 font-mono text-xs text-stone-900"
            />
          </label>
          <button
            type="button"
            disabled={runningDryRun}
            onClick={() => void handleRunDryRun()}
            className="hl-p1 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            {runningDryRun ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Probar conexión (Dry-run)</span>
          </button>
        </div>

        {dryRunResult && (
          <div
            role="status"
            className={`mt-4 flex items-start gap-2.5 rounded-2xl border p-4 text-xs ${
              dryRunResult.ok
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">{dryRunResult.message}</p>
              {dryRunResult.ok && (
                <p className="mt-1 opacity-85">
                  Viaje existente: {dryRunResult.tripExists ? "Sí" : "No (se crearía al sincronizar)"} ·
                  Activos validados: {dryRunResult.validatedAssetsCount ?? 0} ·
                  GPS eliminado automáticamente.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* STEP 4: Synced Commit History feeding git_pro quota */}
      <section
        aria-labelledby="git-step-4"
        className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="hl-p2 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold">
              4
            </span>
            <h3
              id="git-step-4"
              className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
            >
              Historial de commits sincronizados (cuota{" "}
              <code className="font-mono text-base">git_pro</code>)
            </h3>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-stone-500">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Trazabilidad real en Supabase</span>
          </span>
        </div>

        <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[var(--hairline)] bg-[var(--surface-subtle)] text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Commit / Rama</th>
                <th className="px-4 py-3 font-medium">Viaje</th>
                <th className="px-4 py-3 font-medium">Cambios</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium">Fecha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {commits.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-7 text-center text-stone-500"
                  >
                    Todavía no hay commits sincronizados. Pulsa{" "}
                    <strong>Probar conexión (Dry-run)</strong> arriba para
                    registrar tu primera verificación.
                  </td>
                </tr>
              ) : (
                commits.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-stone-900">
                        {c.commitSha.slice(0, 8)}
                        <span className="ml-2 rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] font-normal text-stone-600">
                          {c.branch}
                        </span>
                      </p>
                      {c.commitMessage && (
                        <p className="mt-0.5 max-w-xs truncate text-[11px] text-stone-500">
                          {c.commitMessage}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-stone-800">
                      {c.tripId ? (
                        <Link
                          href={`/trips/${c.tripId}`}
                          className="inline-flex items-center gap-1 underline decoration-stone-300 underline-offset-4 hover:text-stone-950"
                        >
                          <span>{c.tripSlug}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ) : (
                        c.tripSlug
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-stone-700">
                      +{c.filesAdded} / ~{c.filesUpdated} / −{c.filesRemoved}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          c.status === "synced"
                            ? "bg-emerald-100 text-emerald-900"
                            : c.status === "dry_run"
                              ? "bg-sky-100 text-sky-900"
                              : "bg-rose-100 text-rose-900"
                        }`}
                      >
                        {c.status === "synced"
                          ? "Sincronizado"
                          : c.status === "dry_run"
                            ? "Dry-run OK"
                            : "Rechazado"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-stone-500">
                      {formatDateTime(c.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
