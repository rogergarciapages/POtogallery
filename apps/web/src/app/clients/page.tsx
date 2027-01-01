import {
  evaluateGalleryShareAccess,
  getActiveGalleryCampaign,
  getGalleryCategoryMeta,
  isUserPremiumActive,
} from "@potoalbum/album-schema";
import {
  ArrowRight,
  Clock,
  Crown,
  ExternalLink,
  Globe,
  Lock,
  Megaphone,
  Plus,
  Shield,
  Users,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { isSiteAdmin } from "@/lib/auth/admin";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import {
  extractSubscriptionState,
  mapGalleryRow,
  type GalleryRow,
  type ProfileRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Clients Hub — gitphoto",
  description:
    "Centro de entregas para clientes, eventos, protección con contraseña, white-label y campañas de marketing.",
};

export default async function ClientsHubPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/clients");
  }

  const [profileRes, galleriesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "display_name, avatar_url, custom_avatar_url, oauth_avatar_url, subscription_tier, ad_free_enabled",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("galleries")
      .select("*")
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false }),
  ]);

  const galleries = ((galleriesRes.data ?? []) as GalleryRow[]).map(
    mapGalleryRow,
  );

  const displayName =
    profileRes.data?.display_name || user.email?.split("@")[0] || "Usuario";
  const avatarUrl = resolveUserHeaderAvatar({
    customAvatarUrl: profileRes.data?.custom_avatar_url,
    oauthAvatarUrl: profileRes.data?.oauth_avatar_url,
    avatarUrl: profileRes.data?.avatar_url,
    user,
  });
  const isPremium = isUserPremiumActive(
    extractSubscriptionState(profileRes.data as Partial<ProfileRow> | null),
  );

  const protectedCount = galleries.filter(
    (g) =>
      g.protectionConfig?.watermarkEnabled ||
      g.protectionConfig?.passwordEnabled ||
      g.protectionConfig?.rightClickProtected,
  ).length;
  const whiteLabelCount = galleries.filter(
    (g) => g.whiteLabelConfig?.enabled,
  ).length;
  const activeCampaignsCount = galleries.filter((g) =>
    Boolean(getActiveGalleryCampaign(g.marketingCampaigns)),
  ).length;

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={true}
        userLabel={displayName}
        avatarUrl={avatarUrl}
        isPremium={isPremium}
        isAdmin={isSiteAdmin(user)}
      />

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 sm:pt-14">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-stone-500">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clients Hub</span>
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-serif)] text-4xl text-stone-900 sm:text-5xl">
              Entregas, protección y campañas
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-stone-600">
              Controla desde un solo lugar tus galerías de clientes, eventos,
              estudios y tiendas: contraseñas, marcas de agua, white-label,
              caducidad de enlaces y automatizaciones activas.
            </p>
          </div>

          <Link
            href="/create"
            className="hl-p1 inline-flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nueva galería de cliente</span>
          </Link>
        </section>

        {/* Quick Hub Summary */}
        <section className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4">
            <p className="text-xs text-stone-500">Galerías totales</p>
            <p className="mt-1.5 text-3xl font-light text-stone-900">
              {galleries.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4">
            <p className="text-xs text-stone-500">Protegidas (WM / Clave)</p>
            <p className="mt-1.5 text-3xl font-light text-stone-900">
              {protectedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4">
            <p className="text-xs text-stone-500">White-Label activas</p>
            <p className="mt-1.5 text-3xl font-light text-stone-900">
              {whiteLabelCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4">
            <p className="text-xs text-stone-500">Campañas activas</p>
            <p className="mt-1.5 text-3xl font-light text-stone-900">
              {activeCampaignsCount}
            </p>
          </div>
        </section>

        {/* Gallery Deliverables Table / Cards */}
        <section className="mt-10 space-y-3">
          {galleries.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--hairline)] bg-[var(--surface)] px-6 py-14 text-center">
              <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                Aún no tienes galerías creadas
              </p>
              <p className="mt-2 text-xs text-stone-500">
                Crea tu primera galería de cliente, evento o estudio para
                gestionar contraseñas, marcas de agua y campañas.
              </p>
            </div>
          ) : (
            galleries.map((gallery) => {
              const cat = getGalleryCategoryMeta(gallery.category);
              const share = evaluateGalleryShareAccess(gallery);
              const activeCamp = getActiveGalleryCampaign(
                gallery.marketingCampaigns,
              );
              const hasWatermark = Boolean(
                gallery.protectionConfig?.watermarkEnabled,
              );
              const hasPassword = Boolean(
                gallery.protectionConfig?.passwordEnabled,
              );
              const hasWhiteLabel = Boolean(gallery.whiteLabelConfig?.enabled);

              return (
                <article
                  key={gallery.id}
                  className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="hl-p3 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                        {cat.shortLabel}
                      </span>
                      {gallery.categoryMeta?.clientName && (
                        <span className="text-xs font-medium text-stone-700">
                          Cliente: {gallery.categoryMeta.clientName}
                        </span>
                      )}
                      {hasWhiteLabel && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--hairline)] bg-[var(--canvas)] px-2.5 py-0.5 text-[10px] font-medium text-stone-700">
                          <Crown className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {gallery.whiteLabelConfig?.brandName ||
                              "White-Label"}
                          </span>
                        </span>
                      )}
                    </div>

                    <h2 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
                      {gallery.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                      <span className="inline-flex items-center gap-1">
                        {gallery.shareMode === "indefinite" ? (
                          <>
                            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Enlace indefinido</span>
                          </>
                        ) : gallery.shareMode === "timed" ? (
                          <>
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {share.isExpired
                                ? "Enlace caducado"
                                : `Caduca en ${share.daysRemaining}d`}
                            </span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Privada</span>
                          </>
                        )}
                      </span>

                      {hasWatermark && (
                        <span className="inline-flex items-center gap-1 text-stone-700">
                          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Marca de agua</span>
                        </span>
                      )}

                      {hasPassword && (
                        <span className="inline-flex items-center gap-1 text-stone-700">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Con contraseña</span>
                        </span>
                      )}

                      {activeCamp && (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {activeCamp.title} (-{activeCamp.discountPercent}%)
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {gallery.shareToken && share.isAccessible && (
                      <Link
                        href={`/g/${gallery.shareToken}`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2 text-xs font-medium text-stone-700 hover:border-stone-400"
                      >
                        <span>Ver enlace cliente</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                    <Link
                      href={`/galleries/${gallery.id}`}
                      className="hl-p2 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                    >
                      <span>Gestionar</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}
