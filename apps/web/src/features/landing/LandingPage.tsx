import { ArrowRight, Upload } from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { AdvancedModeReveal } from "@/features/landing/AdvancedModeReveal";
import { GitWorkflowVisualizer } from "@/features/landing/GitWorkflowVisualizer";
import { HeroGalleryPreview } from "@/features/landing/HeroGalleryPreview";
import {
  LANDING_HERO_ALBUM,
  LANDING_HERO_TRIP,
} from "@/features/landing/landing-showcase";
import { MarketplaceShowcaseSection } from "@/features/landing/MarketplaceShowcaseSection";
import { PlansCatalogTable } from "@/features/monetization/PlansCatalogTable";

interface LandingPageProps {
  isAuthenticated: boolean;
  userLabel?: string;
  avatarUrl?: string | null;
  isPremium?: boolean;
  isAdmin?: boolean;
}

export function LandingPage({
  isAuthenticated,
  userLabel,
  avatarUrl,
  isPremium = false,
  isAdmin = false,
}: LandingPageProps) {
  const primaryHref = isAuthenticated ? "/create" : "/login?mode=signup";
  const primaryLabel = isAuthenticated
    ? "Crear nuevo viaje y subir fotos"
    : "Crear mi primer viaje";

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={isAuthenticated}
        userLabel={userLabel}
        avatarUrl={avatarUrl}
        isPremium={isPremium}
        isAdmin={isAdmin}
      />

      <main>
        {/* 1. HERO LIMPIO — Calma visual absoluta y protagonismo para la fotografía */}
        <section
          aria-labelledby="hero-heading"
          className="mx-auto max-w-6xl px-4 pb-12 pt-16 sm:px-8 sm:pt-24"
        >
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.22em] text-stone-500">
              Para fotógrafos y amantes de la fotografía
            </p>
            <h1
              id="hero-heading"
              className="mt-5 font-[family-name:var(--font-serif)] text-5xl leading-[1.06] tracking-tight text-stone-900 sm:text-6xl lg:text-[4rem]"
            >
              Guarda tus viajes y revive tus fotografías sin ruido ni anuncios.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-stone-600">
              Organiza tus recuerdos por viajes y álbumes con subida inmediata
              desde móvil o escritorio —selección múltiple o arrastrar y soltar—
              y disfrútalos en un visor limpio a pantalla completa.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href={primaryHref}
                className="hl-p1 inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{primaryLabel}</span>
              </Link>

              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-5 py-3.5 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
              >
                <span>Ver galería de ejemplo</span>
              </Link>

              <Link
                href="/transparency"
                className="text-sm text-stone-500 underline decoration-stone-300 underline-offset-4 transition-colors hover:text-stone-900 hover:decoration-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
              >
                Transparencia
              </Link>
            </div>
          </div>

          {/* Vista previa visual limpia de un viaje (Trip + Album) con visor a pantalla completa */}
          <HeroGalleryPreview
            trip={LANDING_HERO_TRIP}
            album={LANDING_HERO_ALBUM}
          />
        </section>

        {/* 2. SIMULADOR VISUAL GIT -> GALERÍA EN VIVO (debajo del Bento editorial) */}
        <GitWorkflowVisualizer isAuthenticated={isAuthenticated} />

        {/* 3. CAPA AVANZADA BAJO DEMANDA — Arquitectura, nube y economía (sin duplicar Git) */}
        <AdvancedModeReveal />

        {/* 4. MARKETPLACE FOTOGRÁFICO INTEGRADO EN GALERÍAS Y VIAJES */}
        <MarketplaceShowcaseSection />

        {/* 3B. PLANES CLAROS Y 100 PLAZAS DE FUNDADOR */}
        <section
          id="planes"
          aria-label="Planes y cuotas transparentes"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-20"
        >
          <PlansCatalogTable
            isAuthenticated={isAuthenticated}
            founderSlotsClaimed={14}
          />
        </section>

        {/* 4. CIERRE MINIMALISTA */}
        <section
          aria-labelledby="closing-heading"
          className="mx-auto max-w-4xl px-4 py-24 text-center sm:px-8 sm:py-32"
        >
          <p className="text-xs uppercase tracking-[0.22em] text-stone-500">
            Sin fricción desde el primer minuto
          </p>
          <h2
            id="closing-heading"
            className="mt-4 font-[family-name:var(--font-serif)] text-4xl leading-tight text-stone-900 sm:text-5xl"
          >
            Tus fotografías merecen un lugar tranquilo.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-stone-600">
            Empieza a ordenar tu próximo viaje en segundos y consulta siempre
            nuestros números abiertos cuando quieras.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href={isAuthenticated ? "/dashboard" : "/login?mode=signup"}
              className="hl-p1 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
            >
              <span>
                {isAuthenticated ? "Entrar a mi panel" : "Entrar a gitphoto"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              href="/transparency"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--hairline)] bg-[var(--surface)] px-6 py-3.5 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hl-ring)]"
            >
              <span>Ver /transparency</span>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--hairline)] bg-[var(--canvas)] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-stone-500 sm:flex-row sm:items-center sm:px-8">
          <p>
            <span className="font-[family-name:var(--font-serif)] text-base text-stone-900">
              gitphoto
            </span>{" "}
            · gitphoto.com · Fotografías en calma, a tu ritmo.
          </p>
          <nav
            aria-label="Navegación de pie de página"
            className="flex flex-wrap items-center gap-5"
          >
            <Link href="/demo" className="hover:text-stone-900">
              Demo
            </Link>
            <Link href="/market" className="hover:text-stone-900">
              Marketplace
            </Link>
            <Link href="/transparency" className="hover:text-stone-900">
              Transparencia
            </Link>
            <Link href="/docs" className="hover:text-stone-900">
              Docs
            </Link>
            <Link
              href={isAuthenticated ? "/dashboard" : "/login"}
              className="hover:text-stone-900"
            >
              {isAuthenticated ? "Mi panel" : "Acceso"}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
