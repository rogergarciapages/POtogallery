import { Crown, Plus, User } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

interface SiteHeaderProps {
  isAuthenticated: boolean;
  userLabel?: string;
  avatarUrl?: string | null;
  isPremium?: boolean;
  isAdmin?: boolean;
}

export function SiteHeader({
  isAuthenticated,
  userLabel,
  avatarUrl,
  isPremium = false,
  isAdmin = false,
}: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--hairline)]/80 bg-[var(--canvas)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <Link
          href={isAuthenticated ? "/dashboard" : "/"}
          aria-label="gitphoto — Inicio"
          className="inline-flex shrink-0 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--hl-ring)]"
        >
          <img
            src="/brand/gitphoto-logo-light.svg"
            alt="gitphoto"
            width={560}
            height={106}
            className="brand-logo-light h-7 w-auto sm:h-8"
          />
          <img
            src="/brand/gitphoto-logo-dark.svg"
            alt="gitphoto"
            width={560}
            height={106}
            className="brand-logo-dark h-7 w-auto sm:h-8"
          />
        </Link>

        <nav
          aria-label="Navegación principal"
          className="flex items-center gap-3 sm:gap-5"
        >
          {isAuthenticated ? (
            <>
              <Link
                href="/dashboard"
                className="text-sm text-stone-600 transition-colors hover:text-stone-900"
              >
                Dashboard
              </Link>
              <Link
                href="/clients"
                className="hidden text-sm text-stone-600 transition-colors hover:text-stone-900 sm:inline"
              >
                Clientes
              </Link>
              <Link
                href="/market"
                className="text-sm text-stone-600 transition-colors hover:text-stone-900"
              >
                Mercado
              </Link>
              <Link
                href="/transparency"
                className="hidden text-sm text-stone-500 transition-colors hover:text-stone-900 md:inline"
              >
                Transparencia
              </Link>
              <Link
                href="/docs"
                className="hidden text-sm text-stone-500 transition-colors hover:text-stone-900 md:inline"
              >
                Docs
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="hidden text-sm text-stone-500 transition-colors hover:text-stone-900 lg:inline"
                >
                  Admin
                </Link>
              )}
              <Link
                href="/account"
                className="inline-flex items-center gap-2 text-sm text-stone-600 transition-colors hover:text-stone-900"
                title={userLabel ?? "Cuenta"}
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={userLabel ?? "Foto de perfil"}
                    width={28}
                    height={28}
                    className="h-7 w-7 rounded-full border border-stone-200 object-cover"
                  />
                ) : (
                  <User className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden max-w-[120px] truncate md:inline">
                  {userLabel ?? "Cuenta"}
                </span>
                {isPremium && (
                  <span
                    title="gitphoto Premium · Sin anuncios"
                    className="hl-p3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                  >
                    <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>PRO</span>
                  </span>
                )}
              </Link>
              <ThemeToggle />
              <Link
                href="/create"
                className="hl-p1 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Nuevo viaje</span>
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/demo"
                className="text-sm text-stone-500 transition-colors hover:text-stone-900"
              >
                Demo
              </Link>
              <Link
                href="/market"
                className="text-sm text-stone-500 transition-colors hover:text-stone-900"
              >
                Mercado
              </Link>
              <Link
                href="/transparency"
                className="hidden text-sm text-stone-500 transition-colors hover:text-stone-900 sm:inline"
              >
                Transparencia
              </Link>
              <Link
                href="/docs"
                className="hidden text-sm text-stone-500 transition-colors hover:text-stone-900 sm:inline"
              >
                Docs
              </Link>
              <ThemeToggle />
              <Link
                href="/login"
                className="text-sm font-medium text-stone-700 transition-colors hover:text-stone-900"
              >
                Entrar
              </Link>
              <Link
                href="/login?mode=signup"
                className="hl-p1 inline-flex items-center rounded-full px-4 py-2 text-sm font-medium"
              >
                Empezar
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
