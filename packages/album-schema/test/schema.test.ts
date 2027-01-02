import assert from "node:assert/strict";
import test from "node:test";
import {
  ALBUM_SCHEMA_VERSION,
  AWS_REGION_CATALOG,
  BADGE_PRIORITY_ORDER,
  CDN_ALERT_THRESHOLD_PERCENT,
  CONTRIBUTOR_PAYOUT_THRESHOLD_EUR,
  CONTRIBUTOR_POOL_BASE_SHARE,
  CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS,
  CONTRIBUTOR_POOL_SCALE_SHARE,
  DEFAULT_AWS_REGION,
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
  FOUNDER_SLOTS_TOTAL,
  FREE_ACCOUNT_STORAGE_CAP_BYTES,
  GIT_ENABLED_PLAN_IDS,
  GIT_TOKEN_PREFIX,
  MARKETING_CAMPAIGN_TEMPLATES,
  MARKETPLACE_MIN_PRICE_CENTS,
  MARKETPLACE_MIN_PRICE_EUR,
  PLAN_CATALOG,
  PLAN_CATALOG_LIST,
  PREMIUM_ACCOUNT_STORAGE_CAP_BYTES,
  PREMIUM_TRIP_LIMIT_BYTES,
  PREMIUM_TRIP_RETENTION_DAYS,
  QUOTA_CATEGORY_LABELS,
  calculateContributorPoolBreakdown,
  calculateContributorPoolEur,
  calculateMarketplaceDirectCharge,
  calculatePremiumPlanQuote,
  calculateQuotaUpgradeQuote,
  calculateStorageMigrationQuote,
  computeEscrowBreakdown,
  evaluateGalleryShareAccess,
  getActiveGalleryCampaign,
  getAwsBucketNameForRegion,
  getAwsRegionSpec,
  isBillingIntervalAllowedForPlan,
  isGitSyncEnabledForPlan,
  isUserPremiumActive,
  parseAlbum,
  parseAwsScalingResult,
  parseEscrowOrder,
  parseGallery,
  parseGalleryCategoryMeta,
  parseGalleryProtectionConfig,
  parseGalleryWhiteLabelConfig,
  parseGearList,
  parseGitCreateTokenRequest,
  parseGitPresignRequest,
  parseGitSyncCommitRecord,
  parseGitSyncManifest,
  parseMarketingCampaigns,
  parseMarketplaceConnectCheckoutRequest,
  parseMarketplaceListing,
  parseMarketplacePublishableProduct,
  DEFAULT_PHOTO_ADJUSTMENTS,
  PHOTO_PRESET_CATALOG,
  hasActivePhotoAdjustments,
  hasActiveTonalAdjustments,
  parsePhotoAdjustments,
  resolvePhotoPreset,
  parseMediaAsset,
  parseMediaPresentation,
  parseNoteContent,
  parsePremiumCheckoutRequest,
  parsePremiumSubscriptionOrder,
  parseQuotaUpgradeOrder,
  parseShippingAddress,
  parseStorageLocation,
  parseSubscriptionCheckoutRequest,
  parseTransparencyAggregate,
  parseTrip,
  parseTripLayoutConfig,
  parseUserDashboardStats,
  parseUserProfile,
  resolveEffectiveAvatarUrl,
  resolveContributorPoolShare,
  resolveHighestPriorityBadge,
  resolveTripDefaultLimits,
  serializeAlbum,
  serializeTransparencyAggregate,
  serializeTrip,
  type Album,
  type TransparencyAggregate,
  type Trip,
} from "../src/index.js";

const nowIso = "2026-12-26T18:00:00.000Z";

test("Trip validates and round-trips cleanly through JSON serialization", () => {
  const trip: Trip = {
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: "trip-costa-brava-2026",
    slug: "costa-brava-2026",
    title: "Costa Brava en otoño",
    destination: "Girona, España",
    summary: "Tres días de luz tranquila junto al mar.",
    startDate: "2026-10-12",
    endDate: "2026-10-15",
    albumIds: ["album-calas-silencio"],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const json = serializeTrip(trip);
  const parsed = parseTrip(JSON.parse(json));
  assert.deepEqual(parsed, trip);
});

test("Album and StorageLocation validate cloud traceability cleanly", () => {
  const location = parseStorageLocation({
    provider: "gcp",
    bucket: "gitphoto-eu-west1-memories",
    region: "europe-west1",
    objectKey: "albums/calas-silencio/dawn-01.webp",
    storageClass: "standard",
    bytes: 428190,
    traceId: "gcp-trace-001",
    recordedAt: nowIso,
  });

  const album: Album = {
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: "album-calas-silencio",
    slug: "calas-silencio",
    title: "Calas en silencio",
    subtitle: "Primeras luces de octubre",
    tripId: "trip-costa-brava-2026",
    coverAssetId: "mem-01",
    assets: [
      {
        id: "mem-01",
        filename: "dawn-01.webp",
        mimeType: "image/webp",
        width: 1600,
        height: 1200,
        bytes: 428190,
        alt: "Amanecer suave sobre el agua en calma",
        caption: "Primer café frente al mar",
        locationLabel: "Cadaqués",
        capturedAt: nowIso,
        uploadedAt: nowIso,
        previewUrl: "/memories/dawn-sea.svg",
        visibility: "private",
        storageLocation: location,
        exif: {
          cameraMake: "Fujifilm",
          cameraModel: "X100VI",
          focalLengthMm: 23,
          apertureFNumber: 2.8,
          iso: 200,
          shutterSpeed: "1/500",
          gpsRedacted: true,
        },
      },
    ],
    storageLocations: [location],
    quotaImpact: {
      primaryCategory: "almacenamiento",
      estimatedBytes: 428190,
      retentionDays: 365,
      revenueLedgerWeight: 0.34,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const json = serializeAlbum(album);
  const parsed = parseAlbum(JSON.parse(json));
  assert.equal(parsed.assets.length, 1);
  assert.equal(parsed.storageLocations[0]?.provider, "gcp");
});

test("TransparencyAggregate enforces anonymousOnly and all 6 independent quotas", () => {
  const aggregate: TransparencyAggregate = {
    schemaVersion: ALBUM_SCHEMA_VERSION,
    anonymousOnly: true,
    period: "2026-12",
    generatedAt: nowIso,
    activeAlbumsCount: 1,
    storedMemoriesCount: 4,
    totalStoredBytes: 1_840_000,
    cloudDistribution: [
      {
        provider: "gcp",
        region: "europe-west1",
        totalBytes: 1_240_000,
        objectCount: 3,
        sharePercent: 67.4,
      },
      {
        provider: "aws",
        region: "eu-west-1",
        totalBytes: 600_000,
        objectCount: 1,
        sharePercent: 32.6,
      },
    ],
    quotaAggregates: [
      {
        category: "almacenamiento",
        label: QUOTA_CATEGORY_LABELS.almacenamiento,
        aggregateUsed: 1_840_000,
        unit: "bytes",
        revenueLedgerWeight: 0.34,
      },
      {
        category: "retencion",
        label: QUOTA_CATEGORY_LABELS.retencion,
        aggregateUsed: 365,
        unit: "days",
        revenueLedgerWeight: 0.16,
      },
      {
        category: "ancho_de_banda",
        label: QUOTA_CATEGORY_LABELS.ancho_de_banda,
        aggregateUsed: 5_120_000,
        unit: "bytes",
        revenueLedgerWeight: 0.18,
      },
      {
        category: "compartir_tv",
        label: QUOTA_CATEGORY_LABELS.compartir_tv,
        aggregateUsed: 2,
        unit: "shares",
        revenueLedgerWeight: 0.12,
      },
      {
        category: "tienda",
        label: QUOTA_CATEGORY_LABELS.tienda,
        aggregateUsed: 0,
        unit: "items",
        revenueLedgerWeight: 0.1,
      },
      {
        category: "git_pro",
        label: QUOTA_CATEGORY_LABELS.git_pro,
        aggregateUsed: 1,
        unit: "commits",
        revenueLedgerWeight: 0.1,
      },
    ],
    revenueLedgerReference: [
      { category: "almacenamiento", weight: 0.34, basis: "GB-mes activo en bucket" },
      { category: "retencion", weight: 0.16, basis: "Política de archivo frío/retención" },
      { category: "ancho_de_banda", weight: 0.18, basis: "Egress CDN / entrega optimizada" },
      { category: "compartir_tv", weight: 0.12, basis: "Sesiones de proyección y enlaces" },
      { category: "tienda", weight: 0.1, basis: "Gestión de licencias e impresión" },
      { category: "git_pro", weight: 0.1, basis: "Historial de versiones y metadatos Git" },
    ],
  };

  const json = serializeTransparencyAggregate(aggregate);
  const parsed = parseTransparencyAggregate(JSON.parse(json));
  assert.equal(parsed.anonymousOnly, true);
  assert.equal(parsed.quotaAggregates.length, 6);

  assert.throws(() =>
    parseTransparencyAggregate({ ...aggregate, anonymousOnly: false }),
  );
});

test("Gallery and UserDashboardStats validate cleanly for RAMA-01", () => {
  const gallery = parseGallery({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: "gal-otono-2026",
    ownerId: "user-001",
    slug: "otono-2026",
    title: "Escapadas de otoño",
    description: "Colección privada de viajes cortos.",
    visibility: "private",
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  assert.equal(gallery.visibility, "private");

  const stats = parseUserDashboardStats({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    generatedAt: nowIso,
    galleriesCount: 1,
    tripsCount: 2,
    memoriesCount: 12,
    sharedTripsCount: 1,
    privateTripsCount: 1,
    totalStoredBytes: 8_400_000,
    quotas: [
      { category: "almacenamiento", label: QUOTA_CATEGORY_LABELS.almacenamiento, used: 8_400_000, limit: 1_073_741_824, unit: "bytes", revenueLedgerWeight: 0.34 },
      { category: "retencion", label: QUOTA_CATEGORY_LABELS.retencion, used: 365, limit: 3650, unit: "days", revenueLedgerWeight: 0.16 },
      { category: "ancho_de_banda", label: QUOTA_CATEGORY_LABELS.ancho_de_banda, used: 12_000_000, limit: 5_368_709_120, unit: "bytes", revenueLedgerWeight: 0.18 },
      { category: "compartir_tv", label: QUOTA_CATEGORY_LABELS.compartir_tv, used: 1, limit: 25, unit: "shares", revenueLedgerWeight: 0.12 },
      { category: "tienda", label: QUOTA_CATEGORY_LABELS.tienda, used: 0, limit: 50, unit: "items", revenueLedgerWeight: 0.1 },
      { category: "git_pro", label: QUOTA_CATEGORY_LABELS.git_pro, used: 0, limit: 100, unit: "commits", revenueLedgerWeight: 0.1 },
    ],
  });

  assert.equal(stats.quotas.length, 6);
  assert.equal(stats.sharedTripsCount, 1);
});

test("TripLayoutConfig, MediaPresentation retro frames, EXIF stamp, and video assets validate cleanly", () => {
  const layout = parseTripLayoutConfig({
    mode: "bento",
    gap: "airy",
    defaultBorderRadius: "subtle",
  });
  assert.equal(layout.mode, "bento");

  const presentation = parseMediaPresentation({
    fullWidth: true,
    bentoSpan: "featured",
    borderWidth: "thin",
    borderStyle: "double",
    margin: "md",
    frameStyle: "kodak_film",
    stampExifOnFrame: true,
  });
  assert.equal(presentation.frameStyle, "kodak_film");
  assert.equal(presentation.stampExifOnFrame, true);

  const videoAsset = parseMediaAsset({
    id: "vid-01",
    filename: "olas-atardecer.mp4",
    mimeType: "video/mp4",
    width: 1920,
    height: 1080,
    bytes: 4_200_000,
    alt: "Olas suaves al atardecer",
    capturedAt: nowIso,
    uploadedAt: nowIso,
    previewUrl: "https://example.com/olas-atardecer.mp4",
    visibility: "shared",
    storageLocation: {
      provider: "aws",
      bucket: "trip-memories",
      region: "eu-west-1",
      objectKey: "u1/t1/olas-atardecer.mp4",
      storageClass: "standard",
      bytes: 4_200_000,
      recordedAt: nowIso,
    },
    presentation,
  });
  assert.equal(videoAsset.mimeType, "video/mp4");
  assert.equal(videoAsset.presentation?.fullWidth, true);
});

test("Typographic text note MediaAsset validates cleanly with Bodoni/Bebas/Helvetica", () => {
  const noteAsset = parseMediaAsset({
    id: "note-01",
    filename: "nota-cadaques.md",
    mimeType: "text/markdown",
    width: 1600,
    height: 1200,
    bytes: 124,
    alt: "Nota de viaje",
    caption: "Diario del día 2",
    capturedAt: nowIso,
    uploadedAt: nowIso,
    previewUrl: "note://note-01",
    visibility: "shared",
    storageLocation: {
      provider: "aws",
      bucket: "postgres-trip-memories",
      region: "eu-west-1",
      objectKey: "notes/note-01.md",
      storageClass: "standard",
      bytes: 124,
      recordedAt: nowIso,
    },
    noteContent: {
      body: "# Día 2 en Cadaqués\n## Lo mejor\n- Café en el puerto\n- Tramontana suave",
      fontFamily: "bodoni",
      tone: "cream",
      align: "left",
    },
  });

  assert.equal(noteAsset.mimeType, "text/markdown");
  assert.equal(noteAsset.noteContent?.fontFamily, "bodoni");
});

test("MediaPresentation validates fillVertically, focalX/focalY pan, and zoom bounds", () => {
  const cropped = parseMediaPresentation({
    fillVertically: true,
    showCaption: false,
    focalX: 32,
    focalY: 68,
    zoom: 1.85,
  });

  assert.equal(cropped.fillVertically, true);
  assert.equal(cropped.showCaption, false);
  assert.equal(cropped.focalX, 32);
  assert.equal(cropped.focalY, 68);
  assert.equal(cropped.zoom, 1.85);

  const defaults = parseMediaPresentation({});
  assert.equal(defaults.fillVertically, false);
  assert.equal(defaults.showCaption, true);
  assert.equal(defaults.focalX, 50);
  assert.equal(defaults.focalY, 50);
  assert.equal(defaults.zoom, 1);

  assert.throws(() => parseMediaPresentation({ zoom: 5 }));
  assert.throws(() => parseMediaPresentation({ focalX: 120 }));
});

test("TripLayoutConfig validates columns (1..8), titleFont, theme preset, and customBackgroundHex", () => {
  const custom = parseTripLayoutConfig({
    mode: "bento",
    columns: 6,
    gap: "tight",
    defaultBorderRadius: "none",
    showCaptions: false,
    titleFont: "bebas",
    titleSize: "xl",
    titleSizePx: 210,
    titleFullWidth: true,
    titleTransform: "capitalize",
    titleItalic: true,
    titleUnderline: true,
    titleStrikethrough: true,
    titleTracking: "editorial",
    descriptionFont: "garamond",
    descriptionSize: "lg",
    descriptionTracking: "wide",
    theme: "charcoal",
    customBackgroundHex: "#0b28ff",
    customTitleColorHex: "#ffffff",
    customTextColorHex: "#dbe4ff",
    coverShowDescription: true,
    coverShowDestination: false,
    coverShowStats: true,
    coverCustomText: "Colección analógica de invierno",
    coverZoom: 1.65,
    coverFocalX: 35,
    coverFocalY: 60,
  });

  assert.equal(custom.columns, 6);
  assert.equal(custom.titleFont, "bebas");
  assert.equal(custom.titleSize, "xl");
  assert.equal(custom.titleSizePx, 210);
  assert.equal(custom.titleFullWidth, true);
  assert.equal(custom.titleTransform, "capitalize");
  assert.equal(custom.titleItalic, true);
  assert.equal(custom.titleUnderline, true);
  assert.equal(custom.titleStrikethrough, true);
  assert.equal(custom.titleTracking, "editorial");
  assert.equal(custom.descriptionFont, "garamond");
  assert.equal(custom.coverShowDestination, false);
  assert.equal(custom.coverCustomText, "Colección analógica de invierno");
  assert.equal(custom.coverZoom, 1.65);
  assert.equal(custom.coverFocalX, 35);
  assert.equal(custom.coverFocalY, 60);
  assert.equal(custom.theme, "charcoal");
  assert.equal(custom.customBackgroundHex, "#0b28ff");
  assert.equal(custom.customTitleColorHex, "#ffffff");
  assert.equal(custom.customTextColorHex, "#dbe4ff");

  assert.throws(() => parseTripLayoutConfig({ columns: 9 }));
  assert.throws(() => parseTripLayoutConfig({ columns: 0 }));
  assert.throws(() => parseTripLayoutConfig({ titleSizePx: 260 }));
  assert.throws(() => parseTripLayoutConfig({ coverZoom: 4 }));
  assert.throws(() => parseTripLayoutConfig({ coverFocalX: 110 }));
  assert.throws(() =>
    parseTripLayoutConfig({ customBackgroundHex: "not-a-hex" }),
  );
  assert.throws(() =>
    parseTripLayoutConfig({ customTitleColorHex: "blue" }),
  );
});

test("UserProfile avatar priority (custom overrides OAuth) and photographic gear kit validate cleanly", () => {
  const gearItems = parseGearList([
    {
      id: "gear-cam-1",
      category: "camera",
      brand: "Fujifilm",
      name: "X100VI",
      createdAt: nowIso,
    },
    {
      id: "gear-film-1",
      category: "film",
      brand: "Kodak",
      name: "Portra 400",
      notes: "Forzado +1 paso",
      createdAt: nowIso,
    },
    {
      id: "gear-filter-1",
      category: "filter",
      brand: "Tiffen",
      name: "Black Pro-Mist 1/4",
      createdAt: nowIso,
    },
  ]);

  const inheritedOnly = parseUserProfile({
    id: "user-001",
    displayName: "Roger",
    oauthProvider: "google",
    oauthAvatarUrl: "https://lh3.googleusercontent.com/avatar.png",
    customAvatarUrl: null,
    gearItems,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  assert.equal(
    resolveEffectiveAvatarUrl(inheritedOnly),
    "https://lh3.googleusercontent.com/avatar.png",
  );

  const editedCustom = parseUserProfile({
    ...inheritedOnly,
    customAvatarUrl: "https://example.supabase.co/storage/v1/object/public/trip-memories/u1/avatars/custom.jpg",
  });
  assert.equal(
    resolveEffectiveAvatarUrl(editedCustom),
    "https://example.supabase.co/storage/v1/object/public/trip-memories/u1/avatars/custom.jpg",
  );
  assert.equal(editedCustom.gearItems.length, 3);
});

test("Category-specific gear listing, shipping address, and P2P Escrow order validate cleanly", () => {
  const lensListing = parseMarketplaceListing({
    id: "gear-lens-35",
    sellerId: "seller-001",
    sellerDisplayName: "Roger",
    category: "lens",
    brand: "Leica",
    name: "Summilux-M 35mm f/1.4 ASPH",
    specs: {
      mount: "Leica M",
      focalLength: "35mm",
      maxAperture: "f/1.4",
      filterThreadMm: 46,
      focusType: "manual",
      year: 2022,
      material: "Latón anodizado negro",
    },
    forSale: true,
    status: "available",
    priceCents: 385000,
    currency: "EUR",
    shippingCents: 2500,
    condition: "mint",
    description: "Óptica impecable con parasol y caja original.",
    photos: ["https://example.com/lens-1.jpg"],
    locationCity: "Barcelona, España",
    acceptsEscrow: true,
    escrowFeePercent: 3.5,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const bagListing = parseMarketplaceListing({
    id: "gear-bag-01",
    sellerId: "seller-001",
    sellerDisplayName: "Roger",
    category: "bag",
    brand: "Peak Design",
    name: "Everyday Backpack 20L",
    specs: {
      capacityLiters: 20,
      laptopSizeInches: 16,
      material: "Nylon reciclado 400D",
      weatherSealed: true,
      cameraCapacity: "1 cuerpo + 3 lentes",
    },
    forSale: true,
    status: "available",
    priceCents: 18500,
    currency: "EUR",
    shippingCents: 0,
    condition: "excellent",
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  assert.equal(lensListing.specs.mount, "Leica M");
  assert.equal(bagListing.specs.capacityLiters, 20);

  const address = parseShippingAddress({
    id: "addr-1",
    label: "Estudio",
    recipientName: "Marta Puig",
    line1: "Carrer d'Enric Granados 42",
    city: "Barcelona",
    postalCode: "08008",
    country: "España",
    isDefault: true,
  });

  const breakdown = computeEscrowBreakdown({
    itemPriceCents: lensListing.priceCents,
    shippingCents: lensListing.shippingCents,
    escrowFeePercent: lensListing.escrowFeePercent,
  });

  const order = parseEscrowOrder({
    id: "ord-1",
    orderCode: "PO-2026-4812",
    listingId: lensListing.id,
    sellerId: lensListing.sellerId,
    buyerId: "buyer-002",
    sellerLabel: "Roger",
    buyerLabel: "Marta Puig",
    itemSnapshot: {
      listingId: lensListing.id,
      category: lensListing.category,
      brand: lensListing.brand,
      name: lensListing.name,
      condition: lensListing.condition,
      photoUrl: lensListing.photos[0],
      locationCity: lensListing.locationCity,
    },
    itemPriceCents: breakdown.itemPriceCents,
    shippingCents: breakdown.shippingCents,
    escrowFeeCents: breakdown.escrowFeeCents,
    totalCents: breakdown.totalCents,
    currency: "EUR",
    shippingAddress: address,
    status: "escrow_funded",
    timeline: [
      {
        status: "escrow_funded",
        label: "Pago protegido en depósito Escrow",
        actor: "buyer",
        at: nowIso,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  assert.equal(order.status, "escrow_funded");
  assert.equal(order.escrowFeeCents, 13475);
  assert.equal(order.totalCents, 400975);
});

test("Per-gallery 5MB/10-day quota scaling quote, AWS scaling result, and Stripe/BTC/ETH orders validate cleanly", () => {
  assert.equal(DEFAULT_GALLERY_LIMIT_BYTES, 5 * 1024 * 1024);
  assert.equal(DEFAULT_GALLERY_RETENTION_DAYS, 10);

  const quote = calculateQuotaUpgradeQuote({
    currentLimitBytes: DEFAULT_GALLERY_LIMIT_BYTES,
    targetLimitBytes: 100 * 1024 * 1024,
    currentRetentionDays: DEFAULT_GALLERY_RETENTION_DAYS,
    targetRetentionDays: 365,
  });

  assert.equal(quote.storageTierMb, 100);
  assert.equal(quote.retentionDays, 365);
  assert.equal(quote.recommendedAwsClass, "STANDARD_IA");
  assert.equal(quote.appMarginPercent, 15);
  assert.ok(quote.totalCents >= 50);
  assert.ok(Number(quote.btcAmount) > 0);
  assert.ok(Number(quote.ethAmount) > 0);

  // Verify larger 10 GB x 10 years Glacier IR tier stays ultra-competitive (~€8-€12)
  const longArchiveQuote = calculateQuotaUpgradeQuote({
    currentLimitBytes: DEFAULT_GALLERY_LIMIT_BYTES,
    targetLimitBytes: 10 * 1024 * 1024 * 1024,
    currentRetentionDays: DEFAULT_GALLERY_RETENTION_DAYS,
    targetRetentionDays: 3650,
  });
  assert.equal(longArchiveQuote.recommendedAwsClass, "GLACIER_IR");
  assert.ok(longArchiveQuote.totalCents < 1500);

  const awsResult = parseAwsScalingResult({
    provider: "aws",
    region: "eu-west-1",
    bucket: "gitphoto-eu-west-1-vault",
    prefix: "trips/trip-1/",
    storageClass: "STANDARD_IA",
    lifecycleRuleId: "poto-trip-trip-1-365d",
    maxBytes: 100 * 1024 * 1024,
    retentionDays: 365,
    executionMode: "simulated_verified",
    awsRequestId: "aws-req-001",
    appliedAt: nowIso,
  });

  const upgradeOrder = parseQuotaUpgradeOrder({
    id: "qu-1",
    orderCode: "QU-2026-1024",
    tripId: "trip-1",
    userId: "user-1",
    previousLimitBytes: DEFAULT_GALLERY_LIMIT_BYTES,
    newLimitBytes: 100 * 1024 * 1024,
    previousRetentionDays: 10,
    newRetentionDays: 365,
    amountCents: quote.totalCents,
    currency: "EUR",
    paymentMethod: "bitcoin",
    paymentStatus: "paid",
    paymentReference: "btc-tx-demo",
    cryptoAmount: quote.btcAmount,
    cryptoAddress: "bc1qgitphotovault00000000000000000000",
    awsScalingResult: awsResult,
    createdAt: nowIso,
    completedAt: nowIso,
  });

  assert.equal(upgradeOrder.paymentMethod, "bitcoin");
  assert.equal(upgradeOrder.awsScalingResult?.storageClass, "STANDARD_IA");
});

test("Premium Sin Anuncios pricing, AWS storage counterpart, and subscription order validate cleanly", () => {
  const monthly = calculatePremiumPlanQuote("monthly");
  const annual = calculatePremiumPlanQuote("annual");

  assert.equal(monthly.amountCents, 490);
  assert.equal(annual.amountCents, 4900);
  assert.ok(annual.annualSavingsPercent >= 16);
  assert.equal(monthly.includedStorageGb, 50);
  assert.equal(monthly.perTripStorageGb, 5);
  assert.equal(monthly.perTripRetentionDays, 365);
  assert.ok(monthly.estimatedAwsInfraMonthlyCents > 100);
  assert.ok(Number(monthly.btcAmount) > 0);
  assert.ok(Number(annual.ethAmount) > 0);

  const freeDefaults = resolveTripDefaultLimits(false);
  const premiumDefaults = resolveTripDefaultLimits(true);
  assert.equal(freeDefaults.storageLimitBytes, DEFAULT_GALLERY_LIMIT_BYTES);
  assert.equal(freeDefaults.retentionDays, DEFAULT_GALLERY_RETENTION_DAYS);
  assert.equal(premiumDefaults.storageLimitBytes, PREMIUM_TRIP_LIMIT_BYTES);
  assert.equal(premiumDefaults.retentionDays, PREMIUM_TRIP_RETENTION_DAYS);
  assert.equal(premiumDefaults.awsStorageClass, "STANDARD_IA");

  assert.equal(
    isUserPremiumActive({ tier: "free", adFreeEnabled: false }),
    false,
  );
  assert.equal(
    isUserPremiumActive({ tier: "premium", adFreeEnabled: true }),
    true,
  );

  const checkoutReq = parsePremiumCheckoutRequest({
    billingCycle: "annual",
    paymentMethod: "stripe",
  });
  assert.equal(checkoutReq.billingCycle, "annual");

  const premiumOrder = parsePremiumSubscriptionOrder({
    id: "pm-1",
    orderCode: "PM-2026-8841",
    userId: "user-1",
    billingCycle: "monthly",
    amountCents: 490,
    currency: "EUR",
    paymentMethod: "stripe",
    paymentStatus: "paid",
    paymentReference: "cs_test_123456",
    upgradedTripsCount: 3,
    createdAt: nowIso,
    completedAt: nowIso,
  });
  assert.equal(premiumOrder.upgradedTripsCount, 3);

  const profile = parseUserProfile({
    id: "user-premium-1",
    displayName: "Ana",
    subscriptionTier: "premium",
    adFreeEnabled: true,
    premiumBillingCycle: "annual",
    premiumActivatedAt: nowIso,
    premiumRenewsAt: "2027-12-26T18:00:00.000Z",
    accountStorageCapBytes: PREMIUM_ACCOUNT_STORAGE_CAP_BYTES,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  assert.equal(profile.subscriptionTier, "premium");
  assert.equal(profile.adFreeEnabled, true);
  assert.equal(
    profile.accountStorageCapBytes,
    PREMIUM_ACCOUNT_STORAGE_CAP_BYTES,
  );

  const freeProfile = parseUserProfile({
    id: "user-free-1",
    displayName: "Luis",
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  assert.equal(freeProfile.subscriptionTier, "free");
  assert.equal(freeProfile.adFreeEnabled, false);
  assert.equal(
    freeProfile.accountStorageCapBytes,
    FREE_ACCOUNT_STORAGE_CAP_BYTES,
  );
  assert.equal(freeProfile.preferredAwsRegion, DEFAULT_AWS_REGION);
});

test("Multi-region AWS S3 catalog, regional quota pricing, and bucket naming validate cleanly", () => {
  assert.equal(AWS_REGION_CATALOG.length, 7);
  assert.equal(getAwsBucketNameForRegion("eu-north-1"), "gitphoto-eu-north-1-vault");
  assert.equal(getAwsRegionSpec("eu-north-1").shortLabel, "Estocolmo (EU)");
  assert.equal(getAwsBucketNameForRegion("eu-south-2"), "gitphoto-eu-south-2-vault");
  assert.equal(getAwsRegionSpec("eu-south-2").shortLabel, "España (EU)");

  const virginia = calculateQuotaUpgradeQuote({
    currentLimitBytes: DEFAULT_GALLERY_LIMIT_BYTES,
    targetLimitBytes: 10 * 1024 * 1024 * 1024,
    currentRetentionDays: DEFAULT_GALLERY_RETENTION_DAYS,
    targetRetentionDays: 365,
    awsRegion: "us-east-1",
  });
  const spain = calculateQuotaUpgradeQuote({
    currentLimitBytes: DEFAULT_GALLERY_LIMIT_BYTES,
    targetLimitBytes: 10 * 1024 * 1024 * 1024,
    currentRetentionDays: DEFAULT_GALLERY_RETENTION_DAYS,
    targetRetentionDays: 365,
    awsRegion: "eu-south-2",
  });
  const saoPaulo = calculateQuotaUpgradeQuote({
    currentLimitBytes: DEFAULT_GALLERY_LIMIT_BYTES,
    targetLimitBytes: 10 * 1024 * 1024 * 1024,
    currentRetentionDays: DEFAULT_GALLERY_RETENTION_DAYS,
    targetRetentionDays: 365,
    awsRegion: "sa-east-1",
  });

  assert.equal(virginia.awsRegion, "us-east-1");
  assert.equal(spain.awsRegion, "eu-south-2");
  assert.equal(saoPaulo.awsRegion, "sa-east-1");
  assert.ok(virginia.totalCents <= spain.totalCents);
  assert.ok(spain.totalCents < saoPaulo.totalCents);

  const regionalTrip = parseTrip({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: "trip-spain-aws",
    slug: "pirineo-aragon",
    title: "Pirineo de Aragón",
    startDate: "2026-11-01",
    awsRegion: "eu-south-2",
    albumIds: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  assert.equal(regionalTrip.awsRegion, "eu-south-2");
});

test("Redefined Gallery categories, timed sharing, merch/Pixabay resellers, and simple text/headline notes validate cleanly", () => {
  const eventGallery = parseGallery({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: "gal-boda-2026",
    ownerId: "user-1",
    slug: "boda-marta-y-alex",
    title: "Boda Marta & Álex",
    category: "event",
    visibility: "shared",
    shareToken: "tok-boda-001",
    shareMode: "timed",
    shareExpiresAt: "2027-01-15T23:59:59.000Z",
    categoryMeta: parseGalleryCategoryMeta({
      cardWidth: "full",
      showCategoryCard: true,
      eventDate: "2026-09-19",
      eventStartTime: "18:00",
      eventEndTime: "03:00",
      eventVenue: "Masía La Garriga, Barcelona",
    }),
    linkedGearIds: ["gear-cam-1", "gear-lens-35"],
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  assert.equal(eventGallery.category, "event");
  assert.equal(eventGallery.categoryMeta?.cardWidth, "full");
  assert.equal(eventGallery.linkedGearIds.length, 2);

  const activeShare = evaluateGalleryShareAccess(
    eventGallery,
    new Date("2026-12-27T00:00:00.000Z").getTime(),
  );
  assert.equal(activeShare.isAccessible, true);
  assert.equal(activeShare.isExpired, false);
  assert.ok((activeShare.daysRemaining ?? 0) > 10);

  const expiredShare = evaluateGalleryShareAccess(
    eventGallery,
    new Date("2027-02-01T00:00:00.000Z").getTime(),
  );
  assert.equal(expiredShare.isAccessible, false);
  assert.equal(expiredShare.isExpired, true);

  const generalShopGallery = parseGallery({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: "gal-shop-01",
    ownerId: "user-1",
    slug: "coleccion-mar-norte",
    title: "Colección Mar del Norte",
    category: "general",
    visibility: "public",
    shareToken: "tok-shop-001",
    shareMode: "indefinite",
    categoryMeta: parseGalleryCategoryMeta({
      merchEnabled: true,
      enabledMerchProducts: ["print", "mug", "tshirt", "calendar"],
      resellerLinks: [
        {
          platform: "pixabay",
          url: "https://pixabay.com/users/claravidal-12345/",
          label: "Perfil en Pixabay",
          comingSoon: true,
        },
      ],
    }),
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  assert.equal(generalShopGallery.categoryMeta?.merchEnabled, true);
  assert.equal(generalShopGallery.categoryMeta?.resellerLinks[0]?.platform, "pixabay");

  const headlineBlock = parseNoteContent({
    kind: "headline",
    body: "Capítulo II · Luz del norte",
    fontFamily: "bodoni",
    tone: "transparent",
    align: "center",
    textSize: "xl",
    fullWidth: true,
  });
  assert.equal(headlineBlock.kind, "headline");
  assert.equal(headlineBlock.tone, "transparent");
  assert.equal(headlineBlock.fullWidth, true);

  const photoWithReseller = parseMediaPresentation({
    resellerLinks: [
      {
        platform: "pixabay",
        url: "https://pixabay.com/photos/sea-dawn-987654/",
        comingSoon: true,
      },
    ],
  });
  assert.equal(photoWithReseller.resellerLinks[0]?.platform, "pixabay");
});

test("Pro gallery protection, white-label branding, cinematic covers, per-photo privacy, and marketing automations validate cleanly", () => {
  const protection = parseGalleryProtectionConfig({
    watermarkEnabled: true,
    watermarkType: "text",
    watermarkText: "© Estudio Clara Vidal",
    watermarkPosition: "tiled",
    watermarkOpacity: 0.35,
    rightClickProtected: true,
    rightClickMessage: "Imagen protegida. Disponible en nuestra tienda.",
    passwordEnabled: true,
    accessPassword: "CLARA-2026",
  });
  assert.equal(protection.watermarkEnabled, true);
  assert.equal(protection.rightClickProtected, true);
  assert.equal(protection.passwordEnabled, true);

  const whiteLabel = parseGalleryWhiteLabelConfig({
    enabled: true,
    brandName: "Estudio Clara Vidal",
    brandTagline: "Fotografía editorial y bodas",
    customDomainLabel: "galerias.claravidal.com",
    primaryBrandColorHex: "#1F5FD6",
    hidePlatformBranding: true,
  });
  assert.equal(whiteLabel.hidePlatformBranding, true);

  const campaigns = parseMarketingCampaigns([
    { ...MARKETING_CAMPAIGN_TEMPLATES[0]!, enabled: true },
    { ...MARKETING_CAMPAIGN_TEMPLATES[9]!, enabled: false },
  ]);
  assert.equal(campaigns.length, 2);
  assert.equal(getActiveGalleryCampaign(campaigns)?.preset, "early_bird");

  const lockedPhoto = parseMediaPresentation({
    privacyLevel: "password_protected",
    itemPassword: "VIP",
    aiTags: ["atardecer", "retrato", "mar"],
  });
  assert.equal(lockedPhoto.privacyLevel, "password_protected");
  assert.equal(lockedPhoto.aiTags.length, 3);

  const proGallery = parseGallery({
    schemaVersion: ALBUM_SCHEMA_VERSION,
    id: "gal-pro-01",
    ownerId: "user-1",
    slug: "estudio-clara-editorial",
    title: "Editorial Primavera",
    category: "client",
    coverStyle: "cinematic_fullbleed",
    protectionConfig: protection,
    whiteLabelConfig: whiteLabel,
    marketingCampaigns: campaigns,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  assert.equal(proGallery.coverStyle, "cinematic_fullbleed");
  assert.equal(proGallery.whiteLabelConfig?.brandName, "Estudio Clara Vidal");
});

test("PLAN_CATALOG enforces exact quotas, billing cycles, adsEnabled=false, and badge priority", () => {
  assert.equal(PLAN_CATALOG_LIST.length, 4);
  assert.equal(FOUNDER_SLOTS_TOTAL, 100);
  assert.equal(CDN_ALERT_THRESHOLD_PERCENT, 80);

  // Free
  assert.equal(PLAN_CATALOG.free.basePriceEur, 0);
  assert.equal(PLAN_CATALOG.free.storageLimitGb, 1);
  assert.equal(PLAN_CATALOG.free.maxTrips, 1);
  assert.equal(PLAN_CATALOG.free.cdnBandwidthLimitGb, 5);
  assert.equal(PLAN_CATALOG.free.marketplaceFeeRate, 0.08);
  assert.deepEqual(PLAN_CATALOG.free.allowedBillingIntervals, ["none"]);
  assert.equal(PLAN_CATALOG.free.adsEnabled, false);

  // Archive (annual only)
  assert.equal(PLAN_CATALOG.archive.annualMonthlyEquivalentEur, 2.9);
  assert.equal(PLAN_CATALOG.archive.annualTotalEur, 34.8);
  assert.equal(PLAN_CATALOG.archive.monthlyEur, null);
  assert.equal(PLAN_CATALOG.archive.storageLimitGb, 200);
  assert.equal(PLAN_CATALOG.archive.cdnBandwidthLimitGb, 200);
  assert.equal(PLAN_CATALOG.archive.marketplaceFeeRate, 0.08);
  assert.deepEqual(PLAN_CATALOG.archive.allowedBillingIntervals, ["year"]);
  assert.equal(PLAN_CATALOG.archive.adsEnabled, false);

  // Photographer + Git
  assert.equal(PLAN_CATALOG.photographer_git.annualMonthlyEquivalentEur, 6.9);
  assert.equal(PLAN_CATALOG.photographer_git.annualTotalEur, 82.8);
  assert.equal(PLAN_CATALOG.photographer_git.monthlyEur, 7.9);
  assert.equal(PLAN_CATALOG.photographer_git.storageLimitGb, 450);
  assert.equal(PLAN_CATALOG.photographer_git.cdnBandwidthLimitGb, 450);
  assert.equal(PLAN_CATALOG.photographer_git.marketplaceFeeRate, 0.03);
  assert.deepEqual(PLAN_CATALOG.photographer_git.allowedBillingIntervals, [
    "year",
    "month",
  ]);
  assert.equal(PLAN_CATALOG.photographer_git.adsEnabled, false);

  // Studio
  assert.equal(PLAN_CATALOG.studio.annualMonthlyEquivalentEur, 14.9);
  assert.equal(PLAN_CATALOG.studio.annualTotalEur, 178.8);
  assert.equal(PLAN_CATALOG.studio.monthlyEur, 16.9);
  assert.equal(PLAN_CATALOG.studio.storageLimitGb, 1000);
  assert.equal(PLAN_CATALOG.studio.cdnBandwidthLimitGb, 1000);
  assert.equal(PLAN_CATALOG.studio.marketplaceFeeRate, 0.03);
  assert.deepEqual(PLAN_CATALOG.studio.allowedBillingIntervals, [
    "year",
    "month",
  ]);
  assert.equal(PLAN_CATALOG.studio.adsEnabled, false);

  // Badge priority: core_dev > studio > photographer_git > archive > community
  assert.deepEqual(BADGE_PRIORITY_ORDER, [
    "core_dev",
    "studio",
    "photographer_git",
    "archive",
    "community",
  ]);
  assert.equal(
    resolveHighestPriorityBadge(["community", "archive", "core_dev", "studio"]),
    "core_dev",
  );
  assert.equal(
    resolveHighestPriorityBadge(["community", "photographer_git", "studio"]),
    "studio",
  );
  assert.equal(
    resolveHighestPriorityBadge(["community", "archive", "photographer_git"]),
    "photographer_git",
  );
  assert.equal(resolveHighestPriorityBadge(["community", "archive"]), "archive");
  assert.equal(resolveHighestPriorityBadge([]), "community");
});

test("Subscription checkout validation blocks monthly billing for archive plan", () => {
  assert.equal(isBillingIntervalAllowedForPlan("archive", "month"), false);
  assert.equal(isBillingIntervalAllowedForPlan("archive", "year"), true);
  assert.equal(isBillingIntervalAllowedForPlan("photographer_git", "month"), true);
  assert.equal(isBillingIntervalAllowedForPlan("studio", "month"), true);
  assert.equal(isBillingIntervalAllowedForPlan("free", "none"), true);
  assert.equal(isBillingIntervalAllowedForPlan("free", "month"), false);

  // Reject monthly billing for archive
  assert.throws(() =>
    parseSubscriptionCheckoutRequest({
      planId: "archive",
      billingInterval: "month",
    }),
  );

  // Allow annual for archive and monthly/annual for photographer_git & studio
  const archiveAnnual = parseSubscriptionCheckoutRequest({
    planId: "archive",
    billingInterval: "year",
  });
  assert.equal(archiveAnnual.planId, "archive");
  assert.equal(archiveAnnual.billingInterval, "year");

  const proMonthly = parseSubscriptionCheckoutRequest({
    planId: "photographer_git",
    billingInterval: "month",
  });
  assert.equal(proMonthly.billingInterval, "month");
});

test("Marketplace enforces MARKETPLACE_MIN_PRICE_EUR = 10 and computes Stripe Connect direct charge fees", () => {
  assert.equal(MARKETPLACE_MIN_PRICE_EUR, 10);
  assert.equal(MARKETPLACE_MIN_PRICE_CENTS, 1000);

  // Reject publishable product below 10 €
  assert.throws(() =>
    parseMarketplacePublishableProduct({
      title: "Copia 10x15",
      kind: "print",
      priceEur: 9.99,
    }),
  );

  // Accept publishable product at exactly 10 €
  const minProduct = parseMarketplacePublishableProduct({
    title: "Pack 3 postales analógicas",
    kind: "pack",
    priceEur: 10,
  });
  assert.equal(minProduct.priceEur, 10);

  // Reject MarketplaceListing forSale below 10 € (999 cents)
  assert.throws(() =>
    parseMarketplaceListing({
      id: "gear-cheap-1",
      sellerId: "seller-001",
      category: "accessory",
      brand: "Generic",
      name: "Tapa de objetivo",
      forSale: true,
      priceCents: 999,
      currency: "EUR",
      createdAt: nowIso,
      updatedAt: nowIso,
    }),
  );

  // Reject Stripe Connect checkout below 10 €
  assert.throws(() =>
    parseMarketplaceConnectCheckoutRequest({
      productTitle: "Descarga suelta",
      amountEur: 5,
      sellerPlanId: "free",
      connectedAccountId: "acct_1234567890",
    }),
  );

  assert.throws(() =>
    calculateMarketplaceDirectCharge({
      amountEur: 9.5,
      sellerPlanId: "studio",
    }),
  );

  // Direct charge fees: 8% for free/archive, 3% for photographer_git/studio
  const freeCharge = calculateMarketplaceDirectCharge({
    amountEur: 25,
    sellerPlanId: "free",
  });
  assert.equal(freeCharge.amountCents, 2500);
  assert.equal(freeCharge.marketplaceFeeRate, 0.08);
  assert.equal(freeCharge.applicationFeeAmountCents, 200);

  const archiveCharge = calculateMarketplaceDirectCharge({
    amountEur: 10,
    sellerPlanId: "archive",
  });
  assert.equal(archiveCharge.applicationFeeAmountCents, 80);

  const proCharge = calculateMarketplaceDirectCharge({
    amountEur: 100,
    sellerPlanId: "photographer_git",
  });
  assert.equal(proCharge.marketplaceFeeRate, 0.03);
  assert.equal(proCharge.applicationFeeAmountCents, 300);

  const studioCharge = calculateMarketplaceDirectCharge({
    amountEur: 150,
    sellerPlanId: "studio",
  });
  assert.equal(studioCharge.applicationFeeAmountCents, 450);
});

test("resolveContributorPoolShare & calculateContributorPoolEur apply tiered 15%/20% shares (0, 500, 501) and clamp negative margin to 0", () => {
  assert.equal(CONTRIBUTOR_POOL_BASE_SHARE, 0.15);
  assert.equal(CONTRIBUTOR_POOL_SCALE_SHARE, 0.2);
  assert.equal(CONTRIBUTOR_POOL_SCALE_PAID_SUBSCRIBERS, 500);
  assert.equal(CONTRIBUTOR_PAYOUT_THRESHOLD_EUR, 50);

  // Boundary checks for resolveContributorPoolShare: 0, 500 -> 0.15; 501 -> 0.20
  assert.equal(resolveContributorPoolShare(0), 0.15);
  assert.equal(resolveContributorPoolShare(500), 0.15);
  assert.equal(resolveContributorPoolShare(501), 0.2);
  assert.equal(resolveContributorPoolShare(1200), 0.2);

  // Zod validation: reject negative or non-integer subscriber counts
  assert.throws(() => resolveContributorPoolShare(-1));
  assert.throws(() => resolveContributorPoolShare(500.5));
  assert.throws(() => resolveContributorPoolShare(Number.NaN));

  // Default activePaidSubscribers = 0 -> 15% of 800.00 = 120.00
  const defaultZero = calculateContributorPoolEur({
    netSubscriptionRevenueEur: 1000,
    actualStripeFeesEur: 45.2,
    storageCostEur: 120.5,
    cdnEgressCostEur: 34.3,
  });
  assert.equal(defaultZero.appliedShare, 0.15);
  assert.equal(defaultZero.contributorPoolEur, 120);

  // Explicit 0 subscribers -> 15%
  const atZero = calculateContributorPoolEur({
    netSubscriptionRevenueEur: 1000,
    actualStripeFeesEur: 45.2,
    storageCostEur: 120.5,
    cdnEgressCostEur: 34.3,
    activePaidSubscribers: 0,
  });
  assert.equal(atZero.appliedShare, 0.15);
  assert.equal(atZero.contributorPoolEur, 120);

  // Exactly 500 subscribers -> still 15% (scale tier requires strictly > 500)
  const at500 = calculateContributorPoolEur({
    netSubscriptionRevenueEur: 1000,
    actualStripeFeesEur: 45.2,
    storageCostEur: 120.5,
    cdnEgressCostEur: 34.3,
    activePaidSubscribers: 500,
  });
  assert.equal(at500.appliedShare, 0.15);
  assert.equal(at500.contributorPoolEur, 120);

  // 501 subscribers -> automatically scales to 20% of 800.00 = 160.00
  const at501 = calculateContributorPoolEur({
    netSubscriptionRevenueEur: 1000,
    actualStripeFeesEur: 45.2,
    storageCostEur: 120.5,
    cdnEgressCostEur: 34.3,
    activePaidSubscribers: 501,
  });
  assert.equal(at501.appliedShare, 0.2);
  assert.equal(at501.contributorPoolEur, 160);

  // Full breakdown verification at 501 subscribers
  const breakdown501 = calculateContributorPoolBreakdown({
    netSubscriptionRevenueEur: 1000,
    actualStripeFeesEur: 45.2,
    storageCostEur: 120.5,
    cdnEgressCostEur: 34.3,
    activePaidSubscribers: 501,
  });
  assert.equal(breakdown501.grossMarginEur, 800);
  assert.equal(breakdown501.appliedShare, 0.2);
  assert.equal(breakdown501.contributorPoolEur, 160);
  assert.equal(breakdown501.subscribersRemainingForScale, 0);
  assert.equal(breakdown501.scaleProgressPercent, 100);
  assert.equal(breakdown501.payoutThresholdEur, 50);
  assert.equal(breakdown501.isPayoutEligible, true);

  // Positive margin below payout threshold (< 50 €) at 0 subscribers: 15% of 230 = 34.50
  const smallBreakdown = calculateContributorPoolBreakdown({
    netSubscriptionRevenueEur: 300,
    actualStripeFeesEur: 12,
    storageCostEur: 40,
    cdnEgressCostEur: 18,
    activePaidSubscribers: 0,
  });
  assert.equal(smallBreakdown.grossMarginEur, 230);
  assert.equal(smallBreakdown.appliedShare, 0.15);
  assert.equal(smallBreakdown.contributorPoolEur, 34.5);
  assert.equal(smallBreakdown.isPayoutEligible, false);

  // Negative gross margin MUST return 0 € (even when activePaidSubscribers > 500)
  const negativeMarginPool = calculateContributorPoolEur({
    netSubscriptionRevenueEur: 100,
    actualStripeFeesEur: 15,
    storageCostEur: 70,
    cdnEgressCostEur: 45,
    activePaidSubscribers: 501,
  });
  assert.equal(negativeMarginPool.appliedShare, 0.2);
  assert.equal(negativeMarginPool.contributorPoolEur, 0);

  const negativeBreakdown = calculateContributorPoolBreakdown({
    netSubscriptionRevenueEur: 100,
    actualStripeFeesEur: 15,
    storageCostEur: 70,
    cdnEgressCostEur: 45,
    activePaidSubscribers: 500,
  });
  assert.equal(negativeBreakdown.grossMarginEur, -30);
  assert.equal(negativeBreakdown.appliedShare, 0.15);
  assert.equal(negativeBreakdown.contributorPoolEur, 0);
  assert.equal(negativeBreakdown.isPayoutEligible, false);
});

test("Git Pro sync contracts validate manifests, sha256 presign requests, tokens, and plan gating", () => {
  assert.equal(GIT_TOKEN_PREFIX, "poto_git_");
  assert.deepEqual(GIT_ENABLED_PLAN_IDS, ["photographer_git", "studio"]);
  assert.equal(isGitSyncEnabledForPlan("free"), false);
  assert.equal(isGitSyncEnabledForPlan("archive"), false);
  assert.equal(isGitSyncEnabledForPlan("photographer_git"), true);
  assert.equal(isGitSyncEnabledForPlan("studio"), true);

  const tokenReq = parseGitCreateTokenRequest({
    name: "MacBook Pro CLI",
    expiresInDays: 90,
  });
  assert.equal(tokenReq.scopes.length, 3);

  const sampleSha =
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

  const presignReq = parseGitPresignRequest({
    tripSlug: "costa-brava-otono",
    files: [
      {
        filename: "dawn-01.jpg",
        sha256: sampleSha,
        bytes: 1_240_000,
        mimeType: "image/jpeg",
      },
    ],
  });
  assert.equal(presignReq.files.length, 1);

  // Reject invalid sha256 or non-media mimeType in presign
  assert.throws(() =>
    parseGitPresignRequest({
      tripSlug: "costa-brava-otono",
      files: [
        {
          filename: "secret.txt",
          sha256: "not-a-sha256",
          bytes: 120,
          mimeType: "text/plain",
        },
      ],
    }),
  );

  const manifest = parseGitSyncManifest({
    tripSlug: "costa-brava-otono",
    tripTitle: "Costa Brava en otoño",
    branch: "trip/costa-brava-otono",
    commitSha: "a1b2c3d4e5f6",
    commitMessage: "feat(trip): añadir selección Costa Brava",
    assets: [
      {
        filename: "dawn-01.jpg",
        sha256: sampleSha,
        bytes: 1_240_000,
        mimeType: "image/jpeg",
        caption: "Primera luz en Cadaqués",
      },
    ],
    notes: [
      {
        filename: "diario.md",
        body: "# Día 1\nLuz suave en la cala.",
        kind: "note",
      },
    ],
  });
  assert.equal(manifest.stripGps, true);
  assert.equal(manifest.dryRun, false);
  assert.equal(manifest.assets.length, 1);
  assert.equal(manifest.notes.length, 1);

  const commitRecord = parseGitSyncCommitRecord({
    id: "gsc-001",
    userId: "user-001",
    tripId: "trip-001",
    tripSlug: "costa-brava-otono",
    commitSha: "a1b2c3d4e5f6",
    branch: "trip/costa-brava-otono",
    filesAdded: 1,
    bytesDelta: 1_240_000,
    source: "cli",
    status: "synced",
    // Verify Postgres/Supabase +00:00 offset timestamps validate cleanly
    createdAt: "2027-01-01T11:14:16.216904+00:00",
  });
  assert.equal(commitRecord.status, "synced");
});

test("General product category validates specs and enforces 10 EUR marketplace minimum", () => {
  const validProducts = parseGearList([
    {
      id: "prod-photobook-01",
      category: "general_product",
      brand: "Mack Books",
      name: "Fotolibro Edición Limitada Costa Brava",
      specs: {
        productType: "Libro / Fotolibro",
        dimensions: "30 x 24 x 2.5 cm",
        color: "Tapa dura lino arena",
        material: "Papel algodón 170g",
        year: 2026,
        weightGrams: 1150,
        warranty: "Ejemplar numerado y firmado",
        includesBox: true,
      },
      sale: {
        forSale: true,
        status: "available",
        priceCents: 4500,
        currency: "EUR",
        shippingCents: 500,
        condition: "mint",
        acceptsEscrow: true,
      },
      createdAt: "2027-01-01T11:45:00+00:00",
    },
  ]);

  assert.equal(validProducts.length, 1);
  assert.equal(validProducts[0]?.category, "general_product");
  assert.equal(validProducts[0]?.specs?.productType, "Libro / Fotolibro");

  // Must still reject general products priced below MARKETPLACE_MIN_PRICE_CENTS (10 EUR)
  assert.throws(() =>
    parseGearList([
      {
        id: "prod-too-cheap",
        category: "general_product",
        name: "Postales sueltas",
        sale: {
          forSale: true,
          status: "available",
          priceCents: MARKETPLACE_MIN_PRICE_CENTS - 1,
          currency: "EUR",
        },
      },
    ]),
  );

  // MarketplaceListing also accepts general_product
  const listing = parseMarketplaceListing({
    id: "prod-photobook-01",
    sellerId: "user-001",
    sellerDisplayName: "Roger",
    category: "general_product",
    brand: "Mack Books",
    name: "Fotolibro Edición Limitada Costa Brava",
    specs: {
      productType: "Libro / Fotolibro",
      dimensions: "30 x 24 x 2.5 cm",
    },
    forSale: true,
    status: "available",
    priceCents: 4500,
    currency: "EUR",
    shippingCents: 500,
    condition: "mint",
    photos: [],
    acceptsEscrow: true,
    escrowFeePercent: 3.5,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  assert.equal(listing.category, "general_product");
});

test("Dual storage backends (AWS S3 vs Cloudflare R2) and S3->R2 migration quote validate cleanly", () => {
  const r2Loc = parseStorageLocation({
    provider: "cloudflare-r2",
    bucket: "gitphoto-r2-eu",
    region: "eu",
    objectKey: "u1/t1/photo.jpg",
    storageClass: "standard",
    bytes: 4_500_000,
    recordedAt: nowIso,
  });
  assert.equal(r2Loc.provider, "cloudflare-r2");

  // 0 bytes -> free instant switch
  const freeSwitch = calculateStorageMigrationQuote({
    storedBytes: 0,
    sourceAwsRegion: "eu-west-1",
    targetJurisdiction: "eu",
  });
  assert.equal(freeSwitch.isFreeInstantSwitch, true);
  assert.equal(freeSwitch.totalCents, 0);

  // Small gallery (1 GB) -> hits 1.50 EUR minimum gateway floor
  const smallQuote = calculateStorageMigrationQuote({
    storedBytes: 1 * 1024 * 1024 * 1024,
    sourceAwsRegion: "eu-west-1",
    targetJurisdiction: "eu",
  });
  assert.equal(smallQuote.isFreeInstantSwitch, false);
  assert.equal(smallQuote.totalCents, 150);

  // Large gallery (30 GB in eu-south-2 @ 0.083 EUR/GB -> ~2.49 EUR egress + 15% margin > 1.50 EUR)
  const largeQuote = calculateStorageMigrationQuote({
    storedBytes: 30 * 1024 * 1024 * 1024,
    sourceAwsRegion: "eu-south-2",
    targetJurisdiction: "global",
  });
  assert.ok(largeQuote.awsOneTimeEgressCents >= 249);
  assert.ok(largeQuote.totalCents > 250);
  assert.equal(largeQuote.targetJurisdiction, "global");
});

test("PhotoAdjustments, Lightroom presets, and MediaPresentation backward compatibility", () => {
  // Existing rows without adjustments remain valid
  const legacyPresentation = parseMediaPresentation({
    fullWidth: false,
    zoom: 1.25,
    focalX: 40,
    focalY: 60,
  });
  assert.equal(legacyPresentation.adjustments, undefined);
  assert.equal(hasActivePhotoAdjustments(legacyPresentation.adjustments), false);

  // Catalog has 12 curated presets including B&W darkroom looks
  assert.equal(PHOTO_PRESET_CATALOG.length, 12);
  assert.equal(hasActivePhotoAdjustments(DEFAULT_PHOTO_ADJUSTMENTS), false);

  // Presets resolve cleanly and preserve geometry
  const hp5 = resolvePhotoPreset("ilford_hp5", {
    rotation: 90,
    flipH: true,
    aspectCrop: "4:5",
  });
  assert.equal(hp5.presetId, "ilford_hp5");
  assert.equal(hp5.bwEnabled, true);
  assert.equal(hp5.rotation, 90);
  assert.equal(hp5.flipH, true);
  assert.equal(hp5.aspectCrop, "4:5");
  assert.equal(hasActivePhotoAdjustments(hp5), true);
  assert.equal(hasActiveTonalAdjustments(hp5), true);

  // Pure geometry change is active overall, but not tonal
  const rotatedOnly = parsePhotoAdjustments({ rotation: -5 });
  assert.equal(hasActivePhotoAdjustments(rotatedOnly), true);
  assert.equal(hasActiveTonalAdjustments(rotatedOnly), false);

  // MediaPresentation round-trips with full adjustments
  const graded = parseMediaPresentation({
    zoom: 1.5,
    adjustments: {
      presetId: "noir_contrast",
      exposure: -10,
      contrast: 35,
      highlights: -20,
      shadows: 15,
      whites: 10,
      blacks: -25,
      temperature: -12,
      tint: 5,
      vibrance: 18,
      saturation: -10,
      clarity: 24,
      dehaze: 12,
      fade: 15,
      vignette: 30,
      grain: 20,
      bwEnabled: true,
      bwRed: 25,
      bwGreen: 0,
      bwBlue: -30,
      bwTone: "cool_selenium",
      bwContrast: 20,
      rotation: 4,
      flipH: false,
      flipV: true,
      aspectCrop: "3:2",
    },
  });
  assert.equal(graded.adjustments?.bwTone, "cool_selenium");
  assert.equal(graded.adjustments?.aspectCrop, "3:2");

  // Out-of-range slider values are rejected by Zod
  assert.throws(() => parsePhotoAdjustments({ exposure: 150 }));
  assert.throws(() => parsePhotoAdjustments({ fade: -5 }));
  assert.throws(() => parsePhotoAdjustments({ rotation: 270 }));
});
