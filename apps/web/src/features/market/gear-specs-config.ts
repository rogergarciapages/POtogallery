import type { GearCategory, GearSpecs } from "@potoalbum/album-schema";
import {
  Aperture,
  Backpack,
  Camera,
  Film,
  Package,
  Sparkles,
  Wrench,
  Zap,
} from "lucide-react";

export interface GearCategoryMeta {
  id: GearCategory;
  label: string;
  singular: string;
  placeholderBrand: string;
  placeholderName: string;
  Icon: typeof Camera;
}

export const PHOTO_GEAR_CATEGORY_LIST: GearCategoryMeta[] = [
  {
    id: "camera",
    label: "Cámaras",
    singular: "Cámara",
    placeholderBrand: "ej. Fujifilm, Leica, Sony, Nikon",
    placeholderName: "ej. X100VI, M6 TTL, A7IV",
    Icon: Camera,
  },
  {
    id: "lens",
    label: "Lentes",
    singular: "Lente",
    placeholderBrand: "ej. Leica, Voigtländer, Zeiss, Sigma",
    placeholderName: "ej. Summilux 35mm f/1.4, 24-70mm f/2.8",
    Icon: Aperture,
  },
  {
    id: "film",
    label: "Rollos",
    singular: "Rollo / Película",
    placeholderBrand: "ej. Kodak, Cinestill, Ilford, Fujifilm",
    placeholderName: "ej. Portra 400, 800T, HP5 Plus",
    Icon: Film,
  },
  {
    id: "filter",
    label: "Filtros",
    singular: "Filtro",
    placeholderBrand: "ej. Tiffen, PolarPro, B+W, NiSi",
    placeholderName: "ej. Black Pro-Mist 1/4, CPL, ND8",
    Icon: Sparkles,
  },
  {
    id: "bag",
    label: "Mochilas",
    singular: "Mochila / Bolsa",
    placeholderBrand: "ej. Peak Design, Billingham, Wotancraft",
    placeholderName: "ej. Everyday Backpack 20L, Hadley Pro",
    Icon: Backpack,
  },
  {
    id: "accessory",
    label: "Accesorios",
    singular: "Trípode / Flash / Accesorio",
    placeholderBrand: "ej. Peak Design, Contax, Sekonic, Gitzo",
    placeholderName: "ej. Travel Tripod Carbon, Flash TLA200",
    Icon: Zap,
  },
  {
    id: "other",
    label: "Otros (foto)",
    singular: "Otro material fotográfico",
    placeholderBrand: "ej. Artisans & Artist, Gordy's",
    placeholderName: "ej. Correa de cuero, Disparador cable",
    Icon: Wrench,
  },
];

export const GENERAL_PRODUCT_META: GearCategoryMeta = {
  id: "general_product",
  label: "Otros productos",
  singular: "Otro producto",
  placeholderBrand: "ej. Mack Books, Apple, IKEA, Braun...",
  placeholderName: "ej. Fotolibro firmado, Monitor 4K, Lámpara estudio...",
  Icon: Package,
};

export const GENERAL_PRODUCT_TYPES = [
  "Libro / Fotolibro",
  "Informática / Monitor",
  "Arte / Print enmarcado",
  "Mobiliario / Estudio",
  "Moda / Accesorios",
  "Electrónica / Audio",
  "Otro",
] as const;

export const GEAR_CATEGORY_LIST: GearCategoryMeta[] = [
  ...PHOTO_GEAR_CATEGORY_LIST,
  GENERAL_PRODUCT_META,
];

export function getGearCategoryMeta(category: GearCategory): GearCategoryMeta {
  return (
    GEAR_CATEGORY_LIST.find((item) => item.id === category) ??
    GEAR_CATEGORY_LIST[0]!
  );
}

/**
 * Formats category-specific technical specs into clean label/value rows
 * for product cards and /market/[id] specification tables.
 */
export function formatGearSpecsRows(
  category: GearCategory,
  specs?: GearSpecs | null,
): Array<{ label: string; value: string }> {
  if (!specs) return [];
  const rows: Array<{ label: string; value: string }> = [];

  if (category === "camera") {
    if (specs.sensorFormat)
      rows.push({ label: "Formato / Sensor", value: specs.sensorFormat });
    if (specs.mount) rows.push({ label: "Montura", value: specs.mount });
    if (typeof specs.shutterCount === "number") {
      rows.push({
        label: "Disparos (Shutter)",
        value: `${specs.shutterCount.toLocaleString("es-ES")} ciclos`,
      });
    }
    if (specs.year) rows.push({ label: "Año", value: String(specs.year) });
    if (specs.material)
      rows.push({ label: "Material del cuerpo", value: specs.material });
    if (typeof specs.includesBox === "boolean") {
      rows.push({
        label: "Caja y accesorios",
        value: specs.includesBox ? "Incluye caja original" : "Solo cuerpo",
      });
    }
  } else if (category === "lens") {
    if (specs.mount) rows.push({ label: "Montura", value: specs.mount });
    if (specs.focalLength)
      rows.push({ label: "Distancia focal", value: specs.focalLength });
    if (specs.maxAperture)
      rows.push({ label: "Abertura máxima", value: specs.maxAperture });
    if (specs.focusType) {
      rows.push({
        label: "Enfoque",
        value: specs.focusType === "manual" ? "Manual" : "Autofoco (AF)",
      });
    }
    if (specs.filterThreadMm) {
      rows.push({
        label: "Rosca de filtro",
        value: `${specs.filterThreadMm} mm`,
      });
    }
    if (specs.opticalCondition) {
      rows.push({ label: "Estado óptico", value: specs.opticalCondition });
    }
    if (specs.year) rows.push({ label: "Año", value: String(specs.year) });
    if (specs.material)
      rows.push({ label: "Construcción", value: specs.material });
  } else if (category === "film") {
    if (specs.filmFormat)
      rows.push({ label: "Formato", value: specs.filmFormat });
    if (specs.isoSpeed)
      rows.push({ label: "Sensibilidad", value: `ISO ${specs.isoSpeed}` });
    if (specs.exposures)
      rows.push({ label: "Exposiciones", value: `${specs.exposures} fotos` });
    if (specs.rollsCount) {
      rows.push({
        label: "Cantidad incluida",
        value: `${specs.rollsCount} ${specs.rollsCount === 1 ? "rollo" : "rollos"}`,
      });
    }
    if (specs.expirationDate)
      rows.push({ label: "Caducidad", value: specs.expirationDate });
    if (typeof specs.coldStored === "boolean") {
      rows.push({
        label: "Conservación",
        value: specs.coldStored
          ? "Conservado siempre en frío"
          : "Temperatura ambiente",
      });
    }
  } else if (category === "filter") {
    if (specs.filterType)
      rows.push({ label: "Tipo de filtro", value: specs.filterType });
    if (specs.filterThreadMm)
      rows.push({ label: "Diámetro", value: `${specs.filterThreadMm} mm` });
    if (specs.strengthOrStops)
      rows.push({ label: "Intensidad / Pasos", value: specs.strengthOrStops });
    if (specs.material)
      rows.push({ label: "Aro / Material", value: specs.material });
  } else if (category === "bag") {
    if (specs.capacityLiters)
      rows.push({ label: "Capacidad", value: `${specs.capacityLiters} L` });
    if (specs.cameraCapacity)
      rows.push({ label: "Equipo que cabe", value: specs.cameraCapacity });
    if (specs.laptopSizeInches) {
      rows.push({
        label: "Compartimento portátil",
        value: `Hasta ${specs.laptopSizeInches}"`,
      });
    }
    if (specs.material)
      rows.push({ label: "Material exterior", value: specs.material });
    if (typeof specs.weatherSealed === "boolean") {
      rows.push({
        label: "Resistencia clima",
        value: specs.weatherSealed
          ? "Impermeable / Weather-sealed"
          : "Estándar",
      });
    }
    if (specs.year) rows.push({ label: "Año", value: String(specs.year) });
  } else if (category === "general_product") {
    if (specs.productType)
      rows.push({ label: "Tipo de producto", value: specs.productType });
    if (specs.dimensions)
      rows.push({ label: "Dimensiones", value: specs.dimensions });
    if (specs.color)
      rows.push({ label: "Color / Acabado", value: specs.color });
    if (specs.material) rows.push({ label: "Material", value: specs.material });
    if (specs.weightGrams)
      rows.push({ label: "Peso", value: `${specs.weightGrams} g` });
    if (specs.year) rows.push({ label: "Año", value: String(specs.year) });
    if (specs.warranty)
      rows.push({ label: "Garantía / Detalle", value: specs.warranty });
    if (typeof specs.includesBox === "boolean" && specs.includesBox) {
      rows.push({ label: "Embalaje", value: "Incluye embalaje original" });
    }
  } else {
    if (specs.compatibility)
      rows.push({ label: "Compatibilidad", value: specs.compatibility });
    if (specs.material) rows.push({ label: "Material", value: specs.material });
    if (specs.weightGrams)
      rows.push({ label: "Peso", value: `${specs.weightGrams} g` });
    if (specs.year) rows.push({ label: "Año", value: String(specs.year) });
  }

  return rows;
}
