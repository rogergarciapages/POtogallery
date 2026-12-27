import {
  ALBUM_SCHEMA_VERSION,
  parseAlbum,
  parseStorageLocation,
  parseTrip,
  type Album,
  type MediaAsset,
  type StorageLocation,
  type StorageProvider,
  type Trip,
} from "@potoalbum/album-schema";

const SAMPLE_RECORDED_AT = "2026-10-15T09:15:00.000Z";

/**
 * Validated modular StorageLocation examples surfaced ONLY inside the on-demand
 * AdvancedModeReveal panel (never shown in the initial serene landing view).
 */
export const MODULAR_STORAGE_LOCATIONS: Record<StorageProvider, StorageLocation> =
  {
    local: parseStorageLocation({
      provider: "local",
      bucket: "potoalbum-local-vault",
      region: "device-local",
      objectKey: "trips/costa-brava-otono/01-amanecer-cadaques.jpg",
      storageClass: "standard",
      bytes: 4_820_400,
      checksumSha256:
        "a4b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f90",
      traceId: "trc_local_cb_01",
      recordedAt: SAMPLE_RECORDED_AT,
    }),
    gcp: parseStorageLocation({
      provider: "gcp",
      bucket: "potoalbum-archive-eu",
      region: "europe-west1",
      objectKey: "trips/costa-brava-otono/01-amanecer-cadaques.jpg",
      storageClass: "nearline",
      bytes: 4_820_400,
      checksumSha256:
        "a4b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f90",
      traceId: "trc_gcp_cb_01",
      recordedAt: SAMPLE_RECORDED_AT,
    }),
    aws: parseStorageLocation({
      provider: "aws",
      bucket: "potoalbum-vault-eu",
      region: "eu-west-1",
      objectKey: "trips/costa-brava-otono/01-amanecer-cadaques.jpg",
      storageClass: "archive",
      bytes: 4_820_400,
      checksumSha256:
        "a4b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f90",
      traceId: "trc_aws_cb_01",
      recordedAt: SAMPLE_RECORDED_AT,
    }),
  };

/**
 * Curated Trip & Album preview modeled and validated strictly against
 * @potoalbum/album-schema (Zod).
 */
export const LANDING_HERO_TRIP: Trip = parseTrip({
  schemaVersion: ALBUM_SCHEMA_VERSION,
  id: "trip-costa-brava-otono",
  slug: "costa-brava-otono",
  title: "Costa Brava en otoño",
  destination: "Girona, España",
  summary:
    "Cuatro mañanas de luz serena junto al Mediterráneo, ordenadas como un libro de viaje.",
  startDate: "2026-10-12",
  endDate: "2026-10-15",
  visibility: "shared",
  authorLabel: "Clara Vidal",
  coverUrl: "/memories/dawn-sea.svg",
  albumIds: ["album-costa-brava-luz"],
  createdAt: "2026-10-12T08:00:00.000Z",
  updatedAt: SAMPLE_RECORDED_AT,
});

export const LANDING_HERO_ALBUM: Album = parseAlbum({
  schemaVersion: ALBUM_SCHEMA_VERSION,
  id: "album-costa-brava-luz",
  slug: "luz-de-otono",
  title: "Luz de otoño",
  subtitle: "Selección editorial de viaje",
  tripId: LANDING_HERO_TRIP.id,
  coverAssetId: "asset-cb-01",
  assets: [
    {
      id: "asset-cb-01",
      filename: "01-amanecer-cadaques.jpg",
      mimeType: "image/svg+xml",
      width: 1600,
      height: 1100,
      bytes: 4_820_400,
      alt: "Amanecer dorado sobre el mar tranquilo en Cadaqués",
      caption: "Primera luz frente a la bahía",
      locationLabel: "Cadaqués",
      capturedAt: "2026-10-12T07:22:00.000Z",
      uploadedAt: SAMPLE_RECORDED_AT,
      previewUrl: "/memories/dawn-sea.svg",
      visibility: "shared",
      storageLocation: MODULAR_STORAGE_LOCATIONS.gcp,
      exif: {
        cameraMake: "Fujifilm",
        cameraModel: "X100VI",
        lensModel: "23mm f/2",
        focalLengthMm: 23,
        apertureFNumber: 4,
        iso: 160,
        shutterSpeed: "1/500",
        gpsRedacted: true,
      },
    },
    {
      id: "asset-cb-02",
      filename: "02-puerto-atardecer.jpg",
      mimeType: "image/svg+xml",
      width: 1600,
      height: 1050,
      bytes: 4_210_900,
      alt: "Reflejos cálidos del atardecer en el puerto de Calella",
      caption: "Barcas en calma al caer la tarde",
      locationLabel: "Calella de Palafrugell",
      capturedAt: "2026-10-13T18:45:00.000Z",
      uploadedAt: SAMPLE_RECORDED_AT,
      previewUrl: "/memories/harbor-dusk.svg",
      visibility: "shared",
      storageLocation: MODULAR_STORAGE_LOCATIONS.gcp,
      exif: {
        cameraMake: "Leica",
        cameraModel: "Q3",
        lensModel: "Summilux 28mm f/1.7",
        focalLengthMm: 28,
        apertureFNumber: 2.8,
        iso: 400,
        shutterSpeed: "1/250",
        gpsRedacted: true,
      },
    },
    {
      id: "asset-cb-03",
      filename: "03-patio-mediodia.jpg",
      mimeType: "image/svg+xml",
      width: 1200,
      height: 1400,
      bytes: 3_640_200,
      alt: "Sombras limpias y luz de mediodía en un patio de piedra",
      caption: "Geometría y silencio al mediodía",
      locationLabel: "Begur",
      capturedAt: "2026-10-14T13:10:00.000Z",
      uploadedAt: SAMPLE_RECORDED_AT,
      previewUrl: "/memories/courtyard-light.svg",
      visibility: "shared",
      storageLocation: MODULAR_STORAGE_LOCATIONS.local,
      exif: {
        cameraMake: "Fujifilm",
        cameraModel: "X100VI",
        lensModel: "23mm f/2",
        focalLengthMm: 23,
        apertureFNumber: 5.6,
        iso: 125,
        shutterSpeed: "1/1000",
        gpsRedacted: true,
      },
    },
    {
      id: "asset-cb-04",
      filename: "04-niebla-bosque.jpg",
      mimeType: "image/svg+xml",
      width: 1600,
      height: 1050,
      bytes: 5_110_000,
      alt: "Niebla suave entre pinares tras la lluvia de otoño",
      caption: "Niebla ligera camino de regreso",
      locationLabel: "Empordà",
      capturedAt: "2026-10-15T08:05:00.000Z",
      uploadedAt: SAMPLE_RECORDED_AT,
      previewUrl: "/memories/autumn-mist.svg",
      visibility: "shared",
      storageLocation: MODULAR_STORAGE_LOCATIONS.aws,
      exif: {
        cameraMake: "Leica",
        cameraModel: "Q3",
        lensModel: "Summilux 28mm f/1.7",
        focalLengthMm: 28,
        apertureFNumber: 4,
        iso: 200,
        shutterSpeed: "1/320",
        gpsRedacted: true,
      },
    },
  ],
  storageLocations: [
    MODULAR_STORAGE_LOCATIONS.gcp,
    MODULAR_STORAGE_LOCATIONS.local,
    MODULAR_STORAGE_LOCATIONS.aws,
  ],
  quotaImpact: {
    primaryCategory: "almacenamiento",
    estimatedBytes: 17_781_500,
    retentionDays: 365,
    revenueLedgerWeight: 0.34,
  },
  createdAt: "2026-10-12T08:00:00.000Z",
  updatedAt: SAMPLE_RECORDED_AT,
});

export type PhotoMarketplaceFormatId = "fine_art_print" | "high_res_download" | "usage_license";

export interface PhotoMarketplaceOption {
  id: PhotoMarketplaceFormatId;
  label: string;
  shortLabel: string;
  priceEur: number;
  deliverySummary: string;
  details: string;
}

export interface PhotoMarketplaceListingExample {
  trip: Trip;
  asset: MediaAsset;
  photographerName: string;
  editionNote: string;
  options: readonly PhotoMarketplaceOption[];
}

export const LANDING_MARKETPLACE_EXAMPLE: PhotoMarketplaceListingExample = {
  trip: LANDING_HERO_TRIP,
  asset: LANDING_HERO_ALBUM.assets[0]!,
  photographerName: LANDING_HERO_TRIP.authorLabel ?? "Clara Vidal",
  editionNote: "Disponible directamente desde la galería del viaje",
  options: [
    {
      id: "fine_art_print",
      label: "Copia Fine Art · 40 × 60 cm",
      shortLabel: "Copia física",
      priceEur: 85,
      deliverySummary: "Envío protegido en tubo rígido · Certificado firmado",
      details:
        "Impresión giclée en papel algodón 310 g con tintas pigmentadas de archivo y margen blanco de 3 cm.",
    },
    {
      id: "high_res_download",
      label: "Descarga en alta resolución",
      shortLabel: "Alta resolución",
      priceEur: 18,
      deliverySummary: "Entrega inmediata tras el pago · Archivo original",
      details:
        "Archivo maestro sin compresión adicional, perfil de color preservado y uso personal ilimitado.",
    },
    {
      id: "usage_license",
      label: "Licencia editorial / comercial",
      shortLabel: "Licencia de uso",
      priceEur: 65,
      deliverySummary: "Factura y certificado de licencia al instante",
      details:
        "Uso autorizado para publicaciones, webs y proyectos editoriales con atribución clara al autor.",
    },
  ],
};
