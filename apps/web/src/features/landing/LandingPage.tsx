import {
  QUOTA_CATEGORY_LABELS,
  type QuotaCategory,
} from "@potoalbum/album-schema";
import {
  ArrowRight,
  Backpack,
  Camera,
  EyeOff,
  LayoutGrid,
  Lock,
  MapPin,
  PackageCheck,
  Share2,
  ShieldCheck,
  Tag,
  Truck,
} from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

interface LandingPageProps {
  isAuthenticated: boolean;
  userLabel?: string;
  avatarUrl?: string | null;
}

const QUOTA_DESCRIPTIONS: Record<QuotaCategory, string> = {
  almacenamiento:
    "5 MB base por viaje, ampliables a medida en AWS S3 (eu-west-1) con tarifa real + 15% vía Stripe, BTC o ETH.",
  retencion:
    "10 días base por viaje, ampliables hasta 10 años con transición automática a S3 Standard-IA y Glacier IR.",
  ancho_de_banda: "Entrega fluida al ver o compartir recuerdos en móvil y escritorio.",
  compartir_tv: "Enlaces privados compartidos y futuras sesiones de proyección en TV.",
  tienda: "Compraventa P2P opcional de equipo fotográfico con depósito Escrow (3,5%).",
  git_pro: "Historial de versiones y sincronización técnica para usuarios avanzados.",
};

export function LandingPage({
  isAuthenticated,
  userLabel,
  avatarUrl,
}: LandingPageProps) {
  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={isAuthenticated}
        userLabel={userLabel}
        avatarUrl={avatarUrl}
      />

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-8 sm:pt-20">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.2em] text-stone-500">
              Álbum editorial · Equipo fotográfico · Mercado P2P Escrow
            </p>
            <h1 className="mt-4 font-[family-name:var(--font-serif)] text-5xl leading-[1.06] tracking-tight text-stone-900 sm:text-6xl">
              Tus recuerdos en calma. Tu equipo y tu mirada, en un solo lugar.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-stone-600">
              POtoalbum convierte tus viajes en galerías editoriales con ritmo
              Bento, tipografía clásica, marcos analógicos y notas. Cuando tú lo
              decides, muestra el equipo con el que disparaste — y véndelo entre
              particulares con protección Escrow.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={isAuthenticated ? "/dashboard" : "/login?mode=signup"}
                className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-3 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
              >
                <span>
                  {isAuthenticated
                    ? "Ir a mi dashboard"
                    : "Crear cuenta gratuita"}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-6 py-3 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50"
              >
                <span>Explorar demo</span>
              </Link>
              <Link
                href="/market"
                className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-100/80 px-5 py-3 text-sm font-medium text-stone-700 transition-colors hover:border-stone-300 hover:text-stone-900"
              >
                <ShieldCheck
                  className="h-4 w-4 text-emerald-700"
                  aria-hidden="true"
                />
                <span>Mercado P2P</span>
              </Link>
            </div>
          </div>

          {/* Editorial visual showcase */}
          <div className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-12">
            <div className="overflow-hidden rounded-3xl border border-[var(--hairline)] bg-white p-3 shadow-xs sm:col-span-7">
              <div className="aspect-[16/11] overflow-hidden rounded-2xl bg-stone-100">
                <img
                  src="/memories/dawn-sea.svg"
                  alt="Amanecer sobre el mar en un álbum de POtoalbum"
                  width={1600}
                  height={1200}
                  fetchPriority="high"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="mt-3 flex items-baseline justify-between px-1">
                <p className="text-sm font-medium text-stone-900">
                  Cadaqués · Galería editorial con herencia de estilo
                </p>
                <span className="text-xs text-stone-400">
                  Bento · Marcos Film · Notas
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5 sm:col-span-5 sm:grid-cols-1">
              <div className="overflow-hidden rounded-3xl border border-[var(--hairline)] bg-white p-3 shadow-xs">
                <div className="aspect-[16/9] overflow-hidden rounded-2xl bg-stone-100">
                  <img
                    src="/memories/harbor-dusk.svg"
                    alt="Atardecer dorado en el puerto"
                    width={1600}
                    height={1200}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2.5 px-1 text-xs text-stone-600">
                  Calella de Palafrugell · Enlace privado y equipo usado bajo
                  demanda
                </p>
              </div>
              <div className="overflow-hidden rounded-3xl border border-[var(--hairline)] bg-white p-3 shadow-xs">
                <div className="aspect-[16/9] overflow-hidden rounded-2xl bg-stone-100">
                  <img
                    src="/memories/autumn-mist.svg"
                    alt="Niebla de montaña al amanecer"
                    width={1200}
                    height={1500}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="mt-2.5 px-1 text-xs text-stone-600">
                  Garrotxa · Trazabilidad real en nube y EXIF bajo demanda
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Philosophy & Features */}
        <section className="border-t border-[var(--hairline)] bg-white/70 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
                Coherencia de arriba a abajo
              </p>
              <h2 className="mt-2 font-[family-name:var(--font-serif)] text-3xl text-stone-900 sm:text-4xl">
                De la cámara al recuerdo, y del recuerdo a su próximo fotógrafo
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-6">
                <LayoutGrid
                  className="h-5 w-5 text-stone-800"
                  aria-hidden="true"
                />
                <h3 className="mt-4 text-base font-semibold text-stone-900">
                  Diseño editorial sin fricción
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  Mosaico o Bento hasta 8 columnas, paletas modernas y pastel,
                  tipografías hasta 8XL o 100% ancho, notas de texto y marcos
                  retro Kodak, Fuji o Slide.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-6">
                <Camera className="h-5 w-5 text-stone-800" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-stone-900">
                  Tu equipo conectado a tus fotos
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  Registra cámaras, lentes, rollos, filtros y mochilas en tu
                  perfil y asígnalos a fotos concretas o a un viaje entero en un
                  clic.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-6">
                <ShieldCheck
                  className="h-5 w-5 text-emerald-700"
                  aria-hidden="true"
                />
                <h3 className="mt-4 text-base font-semibold text-stone-900">
                  Mercado P2P con Escrow opcional
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  Si marcas una pieza para la venta, los visitantes ven fotos
                  reales tomadas con ella y pagan en depósito Escrow hasta
                  confirmar la entrega.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-6">
                <Lock className="h-5 w-5 text-stone-800" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-stone-900">
                  Privado por defecto
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  Tus viajes, direcciones y material no publicado permanecen
                  privados con políticas estrictas por usuario en base de datos.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-6">
                <Share2 className="h-5 w-5 text-stone-800" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-stone-900">
                  Comparte en un clic
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  Activa un enlace limpio para que familia o clientes recorran
                  el viaje en solo lectura, heredando el estilo exacto de su
                  galería.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-6">
                <EyeOff className="h-5 w-5 text-stone-800" aria-hidden="true" />
                <h3 className="mt-4 text-base font-semibold text-stone-900">
                  Capa técnica bajo demanda
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  EXIF, trazabilidad real en nube, cuotas y opciones de venta
                  permanecen ocultos hasta que decides activarlos.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* Dedicated P2P Photographic Gear Marketplace & Escrow Showcase */}
        <section
          aria-labelledby="marketplace-home-heading"
          className="border-t border-[var(--hairline)] bg-[var(--canvas)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-stone-500">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>Marketplace P2P opcional · Protección Escrow</span>
                </p>
                <h2
                  id="marketplace-home-heading"
                  className="mt-2 font-[family-name:var(--font-serif)] text-3xl text-stone-900 sm:text-4xl"
                >
                  Compra y vende equipo fotográfico entre particulares con
                  confianza
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-stone-600">
                  Tu inventario fotográfico vive en tu perfil y permanece
                  privado hasta que marcas una pieza como{" "}
                  <strong className="font-medium text-stone-800">
                    disponible para la venta
                  </strong>
                  . Sin ruido comercial en tus álbumes: tú decides si mostrarlo
                  y cuándo venderlo.
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <Link
                  href="/market"
                  className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800"
                >
                  <span>Explorar mercado</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href={
                    isAuthenticated
                      ? "/account?tab=gear"
                      : "/login?next=/account?tab=gear"
                  }
                  className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50"
                >
                  <span>Vender mi equipo</span>
                </Link>
              </div>
            </div>

            {/* 4 Marketplace Feature Pillars */}
            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-5">
                <Backpack
                  className="h-5 w-5 text-stone-800"
                  aria-hidden="true"
                />
                <h3 className="mt-3.5 text-sm font-semibold text-stone-900">
                  Fichas según categoría
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                  Campos específicos para cámaras (disparos, sensor), lentes
                  (montura, abertura, rosca), rollos (ISO, caducidad, frío),
                  filtros y mochilas (litros, portátil, material), con hasta 8
                  fotos y precio en EUR, USD, GBP o CHF.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-5">
                <Camera
                  className="h-5 w-5 text-stone-800"
                  aria-hidden="true"
                />
                <h3 className="mt-3.5 text-sm font-semibold text-stone-900">
                  Fotos reales disparadas con esa pieza
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                  Cada anuncio enlaza automáticamente muestras reales tomadas
                  con esa cámara, objetivo o película en los viajes compartidos
                  del vendedor.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-5">
                <Tag className="h-5 w-5 text-stone-800" aria-hidden="true" />
                <h3 className="mt-3.5 text-sm font-semibold text-stone-900">
                  Compra directa desde la galería
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                  Activa opcionalmente el equipo usado en la cabecera del viaje
                  o bajo cada foto: si una pieza está a la venta, el visitante
                  entra a su ficha en un clic.
                </p>
              </article>

              <article className="rounded-2xl border border-[var(--hairline)] bg-white p-5">
                <MapPin
                  className="h-5 w-5 text-stone-800"
                  aria-hidden="true"
                />
                <h3 className="mt-3.5 text-sm font-semibold text-stone-900">
                  Direcciones y gestión P2P completa
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                  Guarda tus direcciones de envío, gestiona compras y ventas
                  desde tu perfil, añade transportista con tracking y sigue todo
                  el historial paso a paso.
                </p>
              </article>
            </div>

            {/* Chrono24-style 3-step Escrow trust banner */}
            <div className="mt-6 rounded-3xl border border-[var(--hairline)] bg-white p-6 sm:p-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                  Cómo funciona la Protección Escrow entre particulares
                </h3>
                <span className="font-mono text-[11px] text-stone-400">
                  Comisión transparente 3,5% · Cuota Tienda
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-stone-900">
                      1. Depósito protegido
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">
                      El comprador paga en cuenta Escrow y el artículo queda
                      reservado al instante. El vendedor aún no recibe los
                      fondos.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-800">
                    <Truck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-stone-900">
                      2. Envío con seguimiento
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">
                      El vendedor envía a la dirección elegida y registra el
                      transportista y número de tracking desde su panel.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-800">
                    <PackageCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-stone-900">
                      3. Inspección y liberación
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">
                      Al recibir el paquete, el comprador verifica el estado (7
                      días) y libera los fondos Escrow — o los retiene si abre
                      incidencia.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Independent quotas & transparency */}
        <section className="mx-auto max-w-6xl border-t border-[var(--hairline)] px-4 py-16 sm:px-8 sm:py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
                Modelo transparente
              </p>
              <h2 className="mt-2 font-[family-name:var(--font-serif)] text-3xl text-stone-900 sm:text-4xl">
                Seis cuotas independientes, cero letra pequeña
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-stone-600">
                Cada recurso se mide por separado para que sepas exactamente qué
                impacto tiene guardar recuerdos, compartirlos o vender equipo.
              </p>
            </div>

            <Link
              href="/transparency"
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-stone-900 underline decoration-stone-300 underline-offset-4 hover:decoration-stone-900"
            >
              <span>Ver portal /transparency</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(QUOTA_CATEGORY_LABELS) as QuotaCategory[]).map(
              (category) => (
                <div
                  key={category}
                  className="rounded-2xl border border-[var(--hairline)] bg-white p-5"
                >
                  <h3 className="text-sm font-semibold text-stone-900">
                    {QUOTA_CATEGORY_LABELS[category]}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                    {QUOTA_DESCRIPTIONS[category]}
                  </p>
                </div>
              ),
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--hairline)] bg-[var(--canvas)] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-stone-500 sm:flex-row sm:items-center sm:px-8">
          <p>
            <span className="font-[family-name:var(--font-serif)] text-base text-stone-900">
              POtoalbum
            </span>{" "}
            · Recuerdos editoriales, trazabilidad real y mercado P2P Escrow.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/demo" className="hover:text-stone-900">
              Demo
            </Link>
            <Link href="/market" className="hover:text-stone-900">
              Mercado P2P
            </Link>
            <Link href="/transparency" className="hover:text-stone-900">
              Transparencia
            </Link>
            <Link href="/login" className="hover:text-stone-900">
              Acceso usuarios
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
