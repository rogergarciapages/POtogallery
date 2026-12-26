import assert from "node:assert/strict";
import test from "node:test";
import {
  ALBUM_SCHEMA_VERSION,
  QUOTA_CATEGORY_LABELS,
  parseAlbum,
  parseStorageLocation,
  parseTransparencyAggregate,
  parseTrip,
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
    bucket: "potoalbum-eu-west1-memories",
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
