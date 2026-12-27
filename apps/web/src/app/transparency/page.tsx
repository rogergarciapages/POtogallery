import {
  ALBUM_SCHEMA_VERSION,
  QUOTA_CATEGORY_LABELS,
  parseTransparencyAggregate,
  type TransparencyAggregate,
} from "@potoalbum/album-schema";
import { SiteHeader } from "@/components/SiteHeader";
import { TransparencyView } from "@/components/TransparencyView";
import { INITIAL_TRANSPARENCY_AGGREGATE } from "@/lib/demo-seed";
import { resolveUserHeaderAvatar } from "@/lib/supabase/avatar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Transparencia — POtoalbum",
  description:
    "Métricas agregadas y anónimas de almacenamiento en nube, cuotas independientes y pesos de referencia para revenue-ledger.",
};

interface TransparencyMetricsRow {
  active_albums_count: number;
  shared_trips_count: number;
  stored_memories_count: number;
  total_stored_bytes: number | string;
  store_items_count: number;
  escrow_orders_count: number;
  max_retention_days: number;
  cloud_distribution: Array<{
    provider: "gcp" | "aws" | "local";
    region: string;
    totalBytes: number;
    objectCount: number;
    sharePercent: number;
  }>;
  updated_at: string;
}

export default async function TransparencyPage() {
  const supabase = await createClient();
  const [{ data: userData }, { data: metricsRow }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("transparency_metrics").select("*").eq("id", 1).maybeSingle(),
  ]);

  const user = userData.user;
  let userLabel: string | undefined;
  let avatarUrl: string | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, avatar_url, custom_avatar_url, oauth_avatar_url")
      .eq("id", user.id)
      .maybeSingle();
    userLabel =
      profile?.display_name || user.email?.split("@")[0] || undefined;
    avatarUrl = resolveUserHeaderAvatar({
      customAvatarUrl: profile?.custom_avatar_url,
      oauthAvatarUrl: profile?.oauth_avatar_url,
      avatarUrl: profile?.avatar_url,
      user,
    });
  }

  let aggregate: TransparencyAggregate = INITIAL_TRANSPARENCY_AGGREGATE;
  let isLiveData = false;

  if (metricsRow) {
    const payload = metricsRow as TransparencyMetricsRow;
    const memoriesCount = Number(payload.stored_memories_count ?? 0);
    const activeAlbums = Number(payload.active_albums_count ?? 0);
    const totalBytes = Number(payload.total_stored_bytes ?? 0);
    const sharedTrips = Number(payload.shared_trips_count ?? 0);
    const storeItems = Number(payload.store_items_count ?? 0);
    const maxRetention = Math.max(1, Number(payload.max_retention_days ?? 365));

    if (activeAlbums > 0 || memoriesCount > 0 || storeItems > 0) {
      const now = new Date(payload.updated_at || Date.now());
      const period = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
      const cloudDistribution =
        Array.isArray(payload.cloud_distribution) &&
        payload.cloud_distribution.length > 0
          ? payload.cloud_distribution.map((entry) => ({
              provider:
                entry.provider === "gcp" ||
                entry.provider === "aws" ||
                entry.provider === "local"
                  ? entry.provider
                  : ("aws" as const),
              region: entry.region || "eu-west-1",
              totalBytes: Math.max(0, Number(entry.totalBytes ?? 0)),
              objectCount: Math.max(0, Number(entry.objectCount ?? 0)),
              sharePercent: Math.min(
                100,
                Math.max(0, Number(entry.sharePercent ?? 0)),
              ),
            }))
          : [
              {
                provider: "aws" as const,
                region: "eu-west-1",
                totalBytes: 0,
                objectCount: 0,
                sharePercent: 100,
              },
            ];

      aggregate = parseTransparencyAggregate({
        schemaVersion: ALBUM_SCHEMA_VERSION,
        anonymousOnly: true,
        period,
        generatedAt: now.toISOString(),
        activeAlbumsCount: activeAlbums,
        storedMemoriesCount: memoriesCount,
        totalStoredBytes: totalBytes,
        cloudDistribution,
        quotaAggregates: [
          {
            category: "almacenamiento",
            label: QUOTA_CATEGORY_LABELS.almacenamiento,
            aggregateUsed: totalBytes,
            unit: "bytes",
            revenueLedgerWeight: 0.34,
          },
          {
            category: "retencion",
            label: QUOTA_CATEGORY_LABELS.retencion,
            aggregateUsed: maxRetention,
            unit: "days",
            revenueLedgerWeight: 0.16,
          },
          {
            category: "ancho_de_banda",
            label: QUOTA_CATEGORY_LABELS.ancho_de_banda,
            aggregateUsed: totalBytes * Math.max(1, sharedTrips + 1),
            unit: "bytes",
            revenueLedgerWeight: 0.18,
          },
          {
            category: "compartir_tv",
            label: QUOTA_CATEGORY_LABELS.compartir_tv,
            aggregateUsed: sharedTrips,
            unit: "shares",
            revenueLedgerWeight: 0.12,
          },
          {
            category: "tienda",
            label: QUOTA_CATEGORY_LABELS.tienda,
            aggregateUsed: storeItems,
            unit: "items",
            revenueLedgerWeight: 0.1,
          },
          {
            category: "git_pro",
            label: QUOTA_CATEGORY_LABELS.git_pro,
            aggregateUsed: 0,
            unit: "commits",
            revenueLedgerWeight: 0.1,
          },
        ],
        revenueLedgerReference: [
          {
            category: "almacenamiento",
            weight: 0.34,
            basis: "GB-mes activo verificado en bucket",
          },
          {
            category: "retencion",
            weight: 0.16,
            basis: "Política de preservación a largo plazo",
          },
          {
            category: "ancho_de_banda",
            weight: 0.18,
            basis: "Entrega optimizada móvil/escritorio",
          },
          {
            category: "compartir_tv",
            weight: 0.12,
            basis: "Viajes compartidos y sesiones de proyección",
          },
          {
            category: "tienda",
            weight: 0.1,
            basis: "Marketplace P2P de equipo con protección Escrow",
          },
          {
            category: "git_pro",
            weight: 0.1,
            basis: "Historial de versiones y metadatos técnicos",
          },
        ],
      });
      isLiveData = true;
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={Boolean(user)}
        userLabel={userLabel}
        avatarUrl={avatarUrl}
      />
      <TransparencyView aggregate={aggregate} isLiveData={isLiveData} />
    </div>
  );
}
