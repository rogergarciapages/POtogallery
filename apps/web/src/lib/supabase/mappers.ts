import {
  ALBUM_SCHEMA_VERSION,
  DEFAULT_GALLERY_CATEGORY_META,
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_PROTECTION_CONFIG,
  DEFAULT_GALLERY_RETENTION_DAYS,
  DEFAULT_GALLERY_WHITELABEL_CONFIG,
  DEFAULT_MEDIA_PRESENTATION,
  DEFAULT_TRIP_LAYOUT_CONFIG,
  FREE_ACCOUNT_STORAGE_CAP_BYTES,
  FREE_BANDWIDTH_LIMIT_BYTES,
  PREMIUM_ACCOUNT_STORAGE_CAP_BYTES,
  PREMIUM_BANDWIDTH_LIMIT_BYTES,
  QUOTA_CATEGORY_LABELS,
  parseAwsRegionCode,
  parseAwsScalingResult,
  parseEgressGuardMode,
  parseEscrowOrder,
  parseGallery,
  parseGalleryCategoryMeta,
  parseGalleryProtectionConfig,
  parseGalleryWhiteLabelConfig,
  parseGearList,
  parseMarketingCampaigns,
  parseMarketplaceListing,
  parseMediaAsset,
  parseMediaPresentation,
  parseNoteContent,
  parsePremiumSubscriptionOrder,
  parseQuotaUpgradeOrder,
  parseR2Jurisdiction,
  parseShippingAddress,
  parseStorageBackend,
  parseTrip,
  parseTripLayoutConfig,
  parseUserDashboardStats,
  parseUserProfile,
  parseUserSubscriptionState,
  resolveEffectiveAvatarUrl,
  type EscrowOrder,
  type Gallery,
  type MarketplaceListing,
  type MediaAsset,
  type PremiumSubscriptionOrder,
  type QuotaUpgradeOrder,
  type ShippingAddress,
  type Trip,
  type UserDashboardStats,
  type UserProfile,
  type UserSubscriptionState,
} from "@potoalbum/album-schema";

export interface ProfileRow {
  id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  custom_avatar_url?: string | null;
  oauth_avatar_url?: string | null;
  oauth_provider?: string | null;
  gear_items?: unknown;
  subscription_tier?: string | null;
  ad_free_enabled?: boolean | null;
  premium_billing_cycle?: string | null;
  premium_activated_at?: string | null;
  premium_renews_at?: string | null;
  account_storage_cap_bytes?: number | string | null;
  preferred_aws_region?: string | null;
  preferred_storage_backend?: string | null;
  preferred_r2_jurisdiction?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GalleryRow {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  description: string | null;
  category?: string | null;
  visibility: string;
  share_token?: string | null;
  share_mode?: string | null;
  share_expires_at?: string | null;
  category_meta?: Record<string, unknown> | null;
  linked_gear_ids?: unknown;
  cover_style?: string | null;
  protection_config?: Record<string, unknown> | null;
  whitelabel_config?: Record<string, unknown> | null;
  marketing_campaigns?: unknown;
  cover_url: string | null;
  layout_config?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface TripRow {
  id: string;
  owner_id: string;
  gallery_id: string | null;
  slug: string;
  title: string;
  destination: string | null;
  summary: string | null;
  start_date: string;
  end_date: string | null;
  visibility: string;
  share_token: string;
  author_label: string;
  cover_url: string | null;
  storage_limit_bytes?: number | string | null;
  retention_days: number;
  expires_at?: string | null;
  aws_region?: string | null;
  aws_storage_class?: string | null;
  aws_lifecycle_rule_id?: string | null;
  storage_backend?: string | null;
  r2_jurisdiction?: string | null;
  egress_guard_mode?: string | null;
  monthly_egress_cap_gb?: number | null;
  share_views: number;
  inherit_gallery_style?: boolean | null;
  layout_config?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface TripMemoryRow {
  id: string;
  trip_id: string;
  owner_id: string;
  filename: string;
  mime_type: string;
  width: number;
  height: number;
  bytes: number;
  alt: string;
  caption: string | null;
  location_label: string | null;
  captured_at: string;
  preview_url: string;
  visibility: string;
  storage_location: Record<string, unknown>;
  exif: Record<string, unknown> | null;
  presentation?: Record<string, unknown> | null;
  note_content?: Record<string, unknown> | null;
  gear_items?: unknown;
  sort_order: number;
  created_at: string;
}

export function slugify(input: string, fallback = "recuerdo"): string {
  const normalized = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  return normalized.length > 0 ? normalized : fallback;
}

export function mapProfileRow(row: ProfileRow): UserProfile {
  const safeGearItems = Array.isArray(row.gear_items)
    ? parseGearList(row.gear_items)
    : [];
  const customAvatarUrl = row.custom_avatar_url ?? null;
  const oauthAvatarUrl = row.oauth_avatar_url ?? null;
  const effectiveAvatar = resolveEffectiveAvatarUrl({
    customAvatarUrl,
    oauthAvatarUrl,
    avatarUrl: row.avatar_url,
  });

  return parseUserProfile({
    id: row.id,
    displayName: row.display_name,
    username: row.username,
    avatarUrl: effectiveAvatar,
    customAvatarUrl,
    oauthAvatarUrl,
    oauthProvider: row.oauth_provider ?? null,
    gearItems: safeGearItems,
    subscriptionTier: row.subscription_tier === "premium" ? "premium" : "free",
    adFreeEnabled: Boolean(row.ad_free_enabled),
    premiumBillingCycle:
      row.premium_billing_cycle === "monthly" ||
      row.premium_billing_cycle === "annual"
        ? row.premium_billing_cycle
        : null,
    premiumActivatedAt: row.premium_activated_at
      ? new Date(row.premium_activated_at).toISOString()
      : null,
    premiumRenewsAt: row.premium_renews_at
      ? new Date(row.premium_renews_at).toISOString()
      : null,
    accountStorageCapBytes:
      row.account_storage_cap_bytes != null
        ? Number(row.account_storage_cap_bytes)
        : FREE_ACCOUNT_STORAGE_CAP_BYTES,
    preferredAwsRegion: parseAwsRegionCode(row.preferred_aws_region),
    preferredStorageBackend: parseStorageBackend(row.preferred_storage_backend),
    preferredR2Jurisdiction: parseR2Jurisdiction(row.preferred_r2_jurisdiction),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

export function extractSubscriptionState(
  row:
    | Pick<
        ProfileRow,
        | "subscription_tier"
        | "ad_free_enabled"
        | "premium_billing_cycle"
        | "premium_activated_at"
        | "premium_renews_at"
        | "account_storage_cap_bytes"
      >
    | null
    | undefined,
): UserSubscriptionState {
  return parseUserSubscriptionState({
    tier: row?.subscription_tier === "premium" ? "premium" : "free",
    adFreeEnabled: Boolean(row?.ad_free_enabled),
    billingCycle:
      row?.premium_billing_cycle === "monthly" ||
      row?.premium_billing_cycle === "annual"
        ? row.premium_billing_cycle
        : null,
    activatedAt: row?.premium_activated_at
      ? new Date(row.premium_activated_at).toISOString()
      : null,
    renewsAt: row?.premium_renews_at
      ? new Date(row.premium_renews_at).toISOString()
      : null,
    accountStorageCapBytes:
      row?.account_storage_cap_bytes != null
        ? Number(row.account_storage_cap_bytes)
        : FREE_ACCOUNT_STORAGE_CAP_BYTES,
  });
}

export function mapGalleryRow(row: GalleryRow): Gallery {
  const safeLinkedGearIds = Array.isArray(row.linked_gear_ids)
    ? row.linked_gear_ids.filter(
        (id): id is string => typeof id === "string" && id.length > 0,
      )
    : [];

  return parseGallery({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: row.id,
    ownerId: row.owner_id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category ?? "trip",
    visibility: row.visibility,
    shareToken: row.share_token ?? null,
    shareMode:
      row.share_mode === "indefinite" ||
      row.share_mode === "timed" ||
      row.share_mode === "private"
        ? row.share_mode
        : row.visibility === "shared" || row.visibility === "public"
          ? "indefinite"
          : "private",
    shareExpiresAt: row.share_expires_at
      ? new Date(row.share_expires_at).toISOString()
      : null,
    categoryMeta: row.category_meta
      ? parseGalleryCategoryMeta(row.category_meta)
      : DEFAULT_GALLERY_CATEGORY_META,
    linkedGearIds: safeLinkedGearIds,
    coverStyle: row.cover_style ?? "editorial_minimal",
    protectionConfig: row.protection_config
      ? parseGalleryProtectionConfig(row.protection_config)
      : DEFAULT_GALLERY_PROTECTION_CONFIG,
    whiteLabelConfig: row.whitelabel_config
      ? parseGalleryWhiteLabelConfig(row.whitelabel_config)
      : DEFAULT_GALLERY_WHITELABEL_CONFIG,
    marketingCampaigns: parseMarketingCampaigns(row.marketing_campaigns),
    coverUrl: row.cover_url,
    layoutConfig: row.layout_config
      ? parseTripLayoutConfig(row.layout_config)
      : DEFAULT_TRIP_LAYOUT_CONFIG,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

export function mapTripRow(row: TripRow): Trip {
  return parseTrip({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: row.id,
    ownerId: row.owner_id,
    galleryId: row.gallery_id,
    slug: row.slug,
    title: row.title,
    destination: row.destination ?? undefined,
    summary: row.summary ?? undefined,
    startDate: row.start_date.slice(0, 10),
    endDate: row.end_date ? row.end_date.slice(0, 10) : undefined,
    visibility: row.visibility,
    shareToken: row.share_token,
    authorLabel: row.author_label || undefined,
    coverUrl: row.cover_url,
    storageLimitBytes:
      row.storage_limit_bytes != null
        ? Number(row.storage_limit_bytes)
        : DEFAULT_GALLERY_LIMIT_BYTES,
    retentionDays: row.retention_days ?? DEFAULT_GALLERY_RETENTION_DAYS,
    expiresAt: row.expires_at
      ? new Date(row.expires_at).toISOString()
      : new Date(
          new Date(row.created_at).getTime() +
            (row.retention_days ?? DEFAULT_GALLERY_RETENTION_DAYS) *
              24 *
              60 *
              60 *
              1000,
        ).toISOString(),
    awsRegion: parseAwsRegionCode(row.aws_region),
    awsStorageClass:
      row.aws_storage_class === "STANDARD_IA" ||
      row.aws_storage_class === "GLACIER_IR"
        ? row.aws_storage_class
        : "STANDARD",
    awsLifecycleRuleId: row.aws_lifecycle_rule_id ?? null,
    storageBackend: parseStorageBackend(row.storage_backend),
    r2Jurisdiction: parseR2Jurisdiction(row.r2_jurisdiction),
    egressGuardMode: parseEgressGuardMode(row.egress_guard_mode),
    monthlyEgressCapGb:
      typeof row.monthly_egress_cap_gb === "number" &&
      row.monthly_egress_cap_gb > 0
        ? row.monthly_egress_cap_gb
        : 50,
    shareViews: row.share_views,
    inheritGalleryStyle: row.inherit_gallery_style ?? true,
    layoutConfig: row.layout_config
      ? parseTripLayoutConfig(row.layout_config)
      : DEFAULT_TRIP_LAYOUT_CONFIG,
    albumIds: [],
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

export function mapMemoryRow(row: TripMemoryRow): MediaAsset {
  return parseMediaAsset({
    id: row.id,
    filename: row.filename,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
    bytes: Number(row.bytes),
    alt: row.alt,
    caption: row.caption ?? undefined,
    locationLabel: row.location_label ?? undefined,
    capturedAt: new Date(row.captured_at).toISOString(),
    uploadedAt: new Date(row.created_at).toISOString(),
    previewUrl: row.preview_url,
    visibility: row.visibility,
    storageLocation: row.storage_location,
    exif: row.exif ?? undefined,
    presentation: row.presentation
      ? parseMediaPresentation(row.presentation)
      : DEFAULT_MEDIA_PRESENTATION,
    noteContent: row.note_content
      ? parseNoteContent(row.note_content)
      : undefined,
    gearItems: Array.isArray(row.gear_items)
      ? parseGearList(row.gear_items)
      : [],
  });
}

export interface GearListingRow {
  id: string;
  seller_id: string;
  seller_display_name: string;
  seller_avatar_url: string | null;
  category: string;
  brand: string | null;
  name: string;
  notes: string | null;
  specs: Record<string, unknown> | null;
  for_sale: boolean;
  status: string;
  price_cents: number;
  currency: string;
  shipping_cents: number;
  condition: string;
  description: string | null;
  photos: unknown;
  location_city: string | null;
  accepts_escrow: boolean;
  escrow_fee_percent: number | string;
  created_at: string;
  updated_at: string;
}

export interface ShippingAddressRow {
  id: string;
  user_id: string;
  label: string;
  recipient_name: string;
  line1: string;
  line2: string | null;
  city: string;
  postal_code: string;
  region: string | null;
  country: string;
  phone: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface EscrowOrderRow {
  id: string;
  order_code: string;
  listing_id: string;
  seller_id: string;
  buyer_id: string;
  seller_label: string;
  buyer_label: string;
  item_snapshot: Record<string, unknown>;
  item_price_cents: number;
  shipping_cents: number;
  escrow_fee_cents: number;
  total_cents: number;
  currency: string;
  shipping_address: Record<string, unknown>;
  status: string;
  carrier: string | null;
  tracking_number: string | null;
  dispute_reason: string | null;
  inspection_deadline_at: string | null;
  timeline: unknown;
  created_at: string;
  updated_at: string;
}

export function mapGearListingRow(row: GearListingRow): MarketplaceListing {
  return parseMarketplaceListing({
    id: row.id,
    sellerId: row.seller_id,
    sellerDisplayName: row.seller_display_name || "Fotógrafo",
    sellerAvatarUrl: row.seller_avatar_url,
    category: row.category,
    brand: row.brand,
    name: row.name,
    notes: row.notes,
    specs: row.specs ?? {},
    forSale: row.for_sale,
    status: row.status,
    priceCents: Number(row.price_cents),
    currency: row.currency,
    shippingCents: Number(row.shipping_cents),
    condition: row.condition,
    description: row.description,
    photos: Array.isArray(row.photos) ? row.photos : [],
    locationCity: row.location_city,
    acceptsEscrow: row.accepts_escrow,
    escrowFeePercent: Number(row.escrow_fee_percent),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

export function mapShippingAddressRow(
  row: ShippingAddressRow,
): ShippingAddress {
  return parseShippingAddress({
    id: row.id,
    userId: row.user_id,
    label: row.label,
    recipientName: row.recipient_name,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    postalCode: row.postal_code,
    region: row.region,
    country: row.country,
    phone: row.phone,
    isDefault: row.is_default,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

export function mapEscrowOrderRow(row: EscrowOrderRow): EscrowOrder {
  return parseEscrowOrder({
    id: row.id,
    orderCode: row.order_code,
    listingId: row.listing_id,
    sellerId: row.seller_id,
    buyerId: row.buyer_id,
    sellerLabel: row.seller_label,
    buyerLabel: row.buyer_label,
    itemSnapshot: row.item_snapshot,
    itemPriceCents: Number(row.item_price_cents),
    shippingCents: Number(row.shipping_cents),
    escrowFeeCents: Number(row.escrow_fee_cents),
    totalCents: Number(row.total_cents),
    currency: row.currency,
    shippingAddress: row.shipping_address,
    status: row.status,
    carrier: row.carrier,
    trackingNumber: row.tracking_number,
    disputeReason: row.dispute_reason,
    inspectionDeadlineAt: row.inspection_deadline_at
      ? new Date(row.inspection_deadline_at).toISOString()
      : null,
    timeline: Array.isArray(row.timeline) ? row.timeline : [],
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

export interface QuotaUpgradeOrderRow {
  id: string;
  order_code: string;
  trip_id: string;
  user_id: string;
  previous_limit_bytes: number | string;
  new_limit_bytes: number | string;
  previous_retention_days: number;
  new_retention_days: number;
  amount_cents: number;
  currency: string;
  payment_method: string;
  payment_status: string;
  payment_reference: string | null;
  crypto_amount: string | null;
  crypto_address: string | null;
  aws_scaling_result: Record<string, unknown> | null;
  created_at: string;
  completed_at: string | null;
}

export function mapQuotaUpgradeOrderRow(
  row: QuotaUpgradeOrderRow,
): QuotaUpgradeOrder {
  return parseQuotaUpgradeOrder({
    id: row.id,
    orderCode: row.order_code,
    tripId: row.trip_id,
    userId: row.user_id,
    previousLimitBytes: Number(row.previous_limit_bytes),
    newLimitBytes: Number(row.new_limit_bytes),
    previousRetentionDays: Number(row.previous_retention_days),
    newRetentionDays: Number(row.new_retention_days),
    amountCents: Number(row.amount_cents),
    currency: "EUR",
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paymentReference: row.payment_reference,
    cryptoAmount: row.crypto_amount,
    cryptoAddress: row.crypto_address,
    awsScalingResult: row.aws_scaling_result
      ? parseAwsScalingResult(row.aws_scaling_result)
      : null,
    createdAt: new Date(row.created_at).toISOString(),
    completedAt: row.completed_at
      ? new Date(row.completed_at).toISOString()
      : null,
  });
}

export interface PremiumSubscriptionOrderRow {
  id: string;
  order_code: string;
  user_id: string;
  billing_cycle: string;
  amount_cents: number;
  currency: string;
  payment_method: string;
  payment_status: string;
  payment_reference: string | null;
  crypto_amount: string | null;
  crypto_address: string | null;
  upgraded_trips_count: number;
  created_at: string;
  completed_at: string | null;
}

export function mapPremiumSubscriptionOrderRow(
  row: PremiumSubscriptionOrderRow,
): PremiumSubscriptionOrder {
  return parsePremiumSubscriptionOrder({
    id: row.id,
    orderCode: row.order_code,
    userId: row.user_id,
    billingCycle: row.billing_cycle === "annual" ? "annual" : "monthly",
    amountCents: Number(row.amount_cents),
    currency: "EUR",
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    paymentReference: row.payment_reference,
    cryptoAmount: row.crypto_amount,
    cryptoAddress: row.crypto_address,
    upgradedTripsCount: Number(row.upgraded_trips_count ?? 0),
    createdAt: new Date(row.created_at).toISOString(),
    completedAt: row.completed_at
      ? new Date(row.completed_at).toISOString()
      : null,
  });
}

export function computeUserDashboardStats(params: {
  galleries: Gallery[];
  trips: Trip[];
  memories: MediaAsset[];
  storeItemsCount?: number;
  gitCommitsCount?: number;
  isPremium?: boolean;
}): UserDashboardStats {
  const totalStoredBytes = params.memories.reduce(
    (sum, item) => sum + item.bytes,
    0,
  );
  const sharedTripsCount = params.trips.filter(
    (trip) => trip.visibility === "shared" || trip.visibility === "public",
  ).length;
  const privateTripsCount = params.trips.length - sharedTripsCount;
  const maxRetention = params.trips.reduce(
    (max, trip) => Math.max(max, trip.retentionDays ?? 10),
    params.isPremium ? 365 : 10,
  );
  const totalShareViews = params.trips.reduce(
    (sum, trip) => sum + (trip.shareViews ?? 0),
    0,
  );
  const estimatedBandwidthBytes =
    totalStoredBytes * Math.max(1, totalShareViews + 1);

  const summedTripStorage = params.trips.reduce(
    (sum, t) => sum + (t.storageLimitBytes ?? DEFAULT_GALLERY_LIMIT_BYTES),
    0,
  );
  const storageLimit = params.isPremium
    ? Math.max(PREMIUM_ACCOUNT_STORAGE_CAP_BYTES, summedTripStorage)
    : Math.max(DEFAULT_GALLERY_LIMIT_BYTES, summedTripStorage);
  const bandwidthLimit = params.isPremium
    ? PREMIUM_BANDWIDTH_LIMIT_BYTES
    : FREE_BANDWIDTH_LIMIT_BYTES;

  return parseUserDashboardStats({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    galleriesCount: params.galleries.length,
    tripsCount: params.trips.length,
    memoriesCount: params.memories.length,
    sharedTripsCount,
    privateTripsCount,
    totalStoredBytes,
    quotas: [
      {
        category: "almacenamiento",
        label: QUOTA_CATEGORY_LABELS.almacenamiento,
        used: totalStoredBytes,
        limit: storageLimit,
        unit: "bytes",
        revenueLedgerWeight: 0.34,
      },
      {
        category: "retencion",
        label: QUOTA_CATEGORY_LABELS.retencion,
        used: maxRetention,
        limit: 3650,
        unit: "days",
        revenueLedgerWeight: 0.16,
      },
      {
        category: "ancho_de_banda",
        label: QUOTA_CATEGORY_LABELS.ancho_de_banda,
        used: estimatedBandwidthBytes,
        limit: bandwidthLimit,
        unit: "bytes",
        revenueLedgerWeight: 0.18,
      },
      {
        category: "compartir_tv",
        label: QUOTA_CATEGORY_LABELS.compartir_tv,
        used: sharedTripsCount,
        limit: 25,
        unit: "shares",
        revenueLedgerWeight: 0.12,
      },
      {
        category: "tienda",
        label: QUOTA_CATEGORY_LABELS.tienda,
        used: params.storeItemsCount ?? 0,
        limit: 50,
        unit: "items",
        revenueLedgerWeight: 0.1,
      },
      {
        category: "git_pro",
        label: QUOTA_CATEGORY_LABELS.git_pro,
        used: params.gitCommitsCount ?? 0,
        limit: 100,
        unit: "commits",
        revenueLedgerWeight: 0.1,
      },
    ],
  });
}
