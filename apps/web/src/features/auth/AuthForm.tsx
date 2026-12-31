"use client";

import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GitHubIcon } from "@/components/GitHubIcon";
import { createClient } from "@/lib/supabase/client";

interface AuthFormProps {
  initialMode: "login" | "signup";
  nextPath: string;
  initialError?: string | null;
}

export function AuthForm({
  initialMode,
  nextPath,
  initialError = null,
}: AuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingGithub, setLoadingGithub] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const safeNext = nextPath.startsWith("/") ? nextPath : "/dashboard";

  const handleGithubAuth = async () => {
    setLoadingGithub(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
        },
      });

      if (error) {
        setErrorMessage(
          error.message || "No se pudo iniciar la autenticación con GitHub.",
        );
        setLoadingGithub(false);
      }
      // On success, the browser redirects to GitHub OAuth immediately
    } catch {
      setErrorMessage("Error de conexión al iniciar acceso con GitHub.");
      setLoadingGithub(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setInfoMessage(null);

    try {
      const supabase = createClient();

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
            data: {
              display_name: displayName.trim() || email.split("@")[0],
            },
          },
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        if (data.session) {
          router.push(safeNext);
          router.refresh();
          return;
        }

        setInfoMessage(
          "Cuenta creada. Revisa tu correo electrónico para confirmar tu dirección y entrar a tu espacio.",
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMessage(
            error.message === "Invalid login credentials"
              ? "Correo o contraseña incorrectos."
              : error.message,
          );
          return;
        }

        router.push(safeNext);
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-6 sm:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-stone-500 transition-colors hover:text-stone-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Volver al inicio</span>
        </Link>
        <Link
          href="/"
          aria-label="gitphoto — Inicio"
          className="inline-flex items-center"
        >
          <img
            src="/brand/gitphoto-logo-light.svg"
            alt="gitphoto"
            width={560}
            height={106}
            className="brand-logo-light h-7 w-auto"
          />
          <img
            src="/brand/gitphoto-logo-dark.svg"
            alt="gitphoto"
            width={560}
            height={106}
            className="brand-logo-dark h-7 w-auto"
          />
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">
        <div className="rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-7 shadow-xs sm:p-9">
          <div className="flex rounded-full bg-stone-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMessage(null);
                setInfoMessage(null);
              }}
              className={`flex-1 cursor-pointer rounded-full py-2 transition-colors ${
                mode === "login"
                  ? "bg-white text-stone-900 shadow-xs"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMessage(null);
                setInfoMessage(null);
              }}
              className={`flex-1 cursor-pointer rounded-full py-2 transition-colors ${
                mode === "signup"
                  ? "bg-white text-stone-900 shadow-xs"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <h1 className="mt-6 font-[family-name:var(--font-serif)] text-3xl text-stone-900">
            {mode === "login" ? "Bienvenido de nuevo" : "Tu espacio de recuerdos"}
          </h1>
          <p className="mt-1.5 text-sm text-stone-500">
            {mode === "login"
              ? "Accede a tus galerías, viajes y estadísticas."
              : "Crea una cuenta privada para subir, editar y compartir viajes."}
          </p>

          {/* Primary GitHub OAuth CTA (Login & Signup) */}
          <div className="mt-6">
            <button
              type="button"
              disabled={loadingGithub || loading}
              onClick={() => void handleGithubAuth()}
              className="hl-p1 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-full px-5 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loadingGithub ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <GitHubIcon className="h-4 w-4" />
              )}
              <span>
                {mode === "login"
                  ? "Continuar con GitHub"
                  : "Crear cuenta con GitHub"}
              </span>
            </button>
            <p className="mt-2 text-center text-[11px] text-stone-500">
              {mode === "login"
                ? "Acceso en 1 clic con tu cuenta de GitHub"
                : "Hereda tu usuario y foto de GitHub al instante"}
            </p>
          </div>

          {/* Clean Divider */}
          <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-stone-400">
            <span className="h-px flex-1 bg-[var(--hairline)]" />
            <span>o con correo</span>
            <span className="h-px flex-1 bg-[var(--hairline)]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="display-name"
                  className="block text-xs font-medium text-stone-700"
                >
                  Nombre visible
                </label>
                <input
                  id="display-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Tu nombre"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-stone-900 focus:bg-white"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-stone-700"
              >
                Correo electrónico
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-stone-900 focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-stone-700"
              >
                Contraseña
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors focus:border-stone-900 focus:bg-white"
              />
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
              >
                {errorMessage}
              </p>
            )}

            {infoMessage && (
              <p
                role="status"
                className="rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2.5 text-xs text-stone-800"
              >
                {infoMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || loadingGithub}
              className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface-subtle)] px-5 py-2.5 text-sm font-medium text-stone-900 transition-colors hover:border-stone-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {mode === "login"
                  ? "Entrar con correo y contraseña"
                  : "Crear cuenta con correo"}
              </span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
