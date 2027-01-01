"use client";

import {
  GEAR_CATEGORY_LABELS,
  GEAR_CONDITION_LABELS,
  MARKETPLACE_MIN_PRICE_CENTS,
  MARKETPLACE_MIN_PRICE_EUR,
  formatCurrencyCents,
  formatGearLabel,
  parseGearItem,
  parseGearList,
  type CurrencyCode,
  type GearCategory,
  type GearCondition,
  type GearItem,
  type GearSpecs,
} from "@potoalbum/album-schema";
import {
  Camera,
  ChevronDown,
  ExternalLink,
  ImagePlus,
  Loader2,
  Package,
  Pencil,
  Plus,
  ShieldCheck,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  GEAR_CATEGORY_LIST,
  GENERAL_PRODUCT_META,
  GENERAL_PRODUCT_TYPES,
  PHOTO_GEAR_CATEGORY_LIST,
  formatGearSpecsRows,
  getGearCategoryMeta,
} from "@/features/market/gear-specs-config";
import { createClient } from "@/lib/supabase/client";

interface GearKitMarketplaceManagerProps {
  userId: string;
  sellerDisplayName: string;
  sellerAvatarUrl: string | null;
  initialGearItems: GearItem[];
  onGearItemsChange?: (next: GearItem[]) => void;
}

const CURRENCIES: CurrencyCode[] = ["EUR", "USD", "GBP", "CHF"];

const CONDITIONS: GearCondition[] = [
  "mint",
  "excellent",
  "very_good",
  "good",
  "fair",
];

function parseOptionalInt(val: string): number | undefined {
  const num = Number(val);
  return val.trim() !== "" && Number.isInteger(num) && num >= 0
    ? num
    : undefined;
}

function parseOptionalNum(val: string): number | undefined {
  const num = Number(val);
  return val.trim() !== "" && Number.isFinite(num) && num > 0 ? num : undefined;
}

type ExpandableSection = "photo_gear" | "general_product";

export function GearKitMarketplaceManager({
  userId,
  sellerDisplayName,
  sellerAvatarUrl,
  initialGearItems,
  onGearItemsChange,
}: GearKitMarketplaceManagerProps) {
  const [gearItems, setGearItems] = useState<GearItem[]>(initialGearItems);
  const [gearFilter, setGearFilter] = useState<GearCategory | "all" | "for_sale">(
    "all",
  );
  // Strictly at most one expandable section active at a time
  const [openSection, setOpenSection] = useState<ExpandableSection | null>(
    "photo_gear",
  );
  const [editingGearId, setEditingGearId] = useState<string | null>(null);
  const photoPanelId = useId();
  const generalPanelId = useId();
  const accordionAnchorRef = useRef<HTMLDivElement | null>(null);

  // Base item fields
  const [category, setCategory] = useState<GearCategory>("camera");
  const [brand, setBrand] = useState("");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");

  // Category-specific specs state (photo gear + general products)
  const [year, setYear] = useState("");
  const [material, setMaterial] = useState("");
  const [weightGrams, setWeightGrams] = useState("");
  const [includesBox, setIncludesBox] = useState(false);
  const [mount, setMount] = useState("");
  const [sensorFormat, setSensorFormat] = useState("");
  const [shutterCount, setShutterCount] = useState("");
  const [focalLength, setFocalLength] = useState("");
  const [maxAperture, setMaxAperture] = useState("");
  const [focusType, setFocusType] = useState<"" | "manual" | "autofocus">("");
  const [opticalCondition, setOpticalCondition] = useState("");
  const [filterThreadMm, setFilterThreadMm] = useState("");
  const [filterType, setFilterType] = useState("");
  const [strengthOrStops, setStrengthOrStops] = useState("");
  const [filmFormat, setFilmFormat] = useState("");
  const [isoSpeed, setIsoSpeed] = useState("");
  const [exposures, setExposures] = useState("");
  const [expirationDate, setExpirationDate] = useState("");
  const [coldStored, setColdStored] = useState(false);
  const [rollsCount, setRollsCount] = useState("");
  const [capacityLiters, setCapacityLiters] = useState("");
  const [laptopSizeInches, setLaptopSizeInches] = useState("");
  const [cameraCapacity, setCameraCapacity] = useState("");
  const [weatherSealed, setWeatherSealed] = useState(false);
  const [compatibility, setCompatibility] = useState("");
  const [productType, setProductType] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [color, setColor] = useState("");
  const [warranty, setWarranty] = useState("");

  // Optional P2P Marketplace fields (revealed ONLY when forSale is toggled on)
  const [forSale, setForSale] = useState(false);
  const [priceInput, setPriceInput] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("EUR");
  const [shippingInput, setShippingInput] = useState("0");
  const [condition, setCondition] = useState<GearCondition>("excellent");
  const [description, setDescription] = useState("");
  const [locationCity, setLocationCity] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [acceptsEscrow, setAcceptsEscrow] = useState(true);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const [savingGear, setSavingGear] = useState(false);
  const [gearError, setGearError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = () => {
    setEditingGearId(null);
    setBrand("");
    setName("");
    setNotes("");
    setYear("");
    setMaterial("");
    setWeightGrams("");
    setIncludesBox(false);
    setMount("");
    setSensorFormat("");
    setShutterCount("");
    setFocalLength("");
    setMaxAperture("");
    setFocusType("");
    setOpticalCondition("");
    setFilterThreadMm("");
    setFilterType("");
    setStrengthOrStops("");
    setFilmFormat("");
    setIsoSpeed("");
    setExposures("");
    setExpirationDate("");
    setColdStored(false);
    setRollsCount("");
    setCapacityLiters("");
    setLaptopSizeInches("");
    setCameraCapacity("");
    setWeatherSealed(false);
    setCompatibility("");
    setProductType("");
    setDimensions("");
    setColor("");
    setWarranty("");
    setForSale(openSection === "general_product");
    setPriceInput("");
    setCurrency("EUR");
    setShippingInput("0");
    setCondition("excellent");
    setDescription("");
    setLocationCity("");
    setPhotos([]);
    setAcceptsEscrow(true);
    setGearError(null);
  };

  const toggleSection = (target: ExpandableSection) => {
    if (openSection === target) {
      setOpenSection(null);
      if (editingGearId) {
        setEditingGearId(null);
        setGearError(null);
      }
      return;
    }

    // Switching to the other section: reset draft/edit fields cleanly
    setEditingGearId(null);
    setBrand("");
    setName("");
    setNotes("");
    setYear("");
    setMaterial("");
    setWeightGrams("");
    setIncludesBox(false);
    setMount("");
    setSensorFormat("");
    setShutterCount("");
    setFocalLength("");
    setMaxAperture("");
    setFocusType("");
    setOpticalCondition("");
    setFilterThreadMm("");
    setFilterType("");
    setStrengthOrStops("");
    setFilmFormat("");
    setIsoSpeed("");
    setExposures("");
    setExpirationDate("");
    setColdStored(false);
    setRollsCount("");
    setCapacityLiters("");
    setLaptopSizeInches("");
    setCameraCapacity("");
    setWeatherSealed(false);
    setCompatibility("");
    setProductType("");
    setDimensions("");
    setColor("");
    setWarranty("");
    setPriceInput("");
    setCurrency("EUR");
    setShippingInput("0");
    setCondition("excellent");
    setDescription("");
    setLocationCity("");
    setPhotos([]);
    setAcceptsEscrow(true);
    setGearError(null);

    if (target === "general_product") {
      setCategory("general_product");
      setForSale(true);
    } else {
      setCategory((prev) => (prev === "general_product" ? "camera" : prev));
      setForSale(false);
    }
    setOpenSection(target);
  };

  const loadItemIntoForm = (item: GearItem) => {
    setEditingGearId(item.id);
    setOpenSection(
      item.category === "general_product" ? "general_product" : "photo_gear",
    );
    setCategory(item.category);
    setBrand(item.brand ?? "");
    setName(item.name);
    setNotes(item.notes ?? "");

    const s = item.specs ?? {};
    setYear(s.year ? String(s.year) : "");
    setMaterial(s.material ?? "");
    setWeightGrams(s.weightGrams ? String(s.weightGrams) : "");
    setIncludesBox(Boolean(s.includesBox));
    setMount(s.mount ?? "");
    setSensorFormat(s.sensorFormat ?? "");
    setShutterCount(
      typeof s.shutterCount === "number" ? String(s.shutterCount) : "",
    );
    setFocalLength(s.focalLength ?? "");
    setMaxAperture(s.maxAperture ?? "");
    setFocusType(s.focusType ?? "");
    setOpticalCondition(s.opticalCondition ?? "");
    setFilterThreadMm(s.filterThreadMm ? String(s.filterThreadMm) : "");
    setFilterType(s.filterType ?? "");
    setStrengthOrStops(s.strengthOrStops ?? "");
    setFilmFormat(s.filmFormat ?? "");
    setIsoSpeed(s.isoSpeed ? String(s.isoSpeed) : "");
    setExposures(s.exposures ? String(s.exposures) : "");
    setExpirationDate(s.expirationDate ?? "");
    setColdStored(Boolean(s.coldStored));
    setRollsCount(s.rollsCount ? String(s.rollsCount) : "");
    setCapacityLiters(s.capacityLiters ? String(s.capacityLiters) : "");
    setLaptopSizeInches(s.laptopSizeInches ? String(s.laptopSizeInches) : "");
    setCameraCapacity(s.cameraCapacity ?? "");
    setWeatherSealed(Boolean(s.weatherSealed));
    setCompatibility(s.compatibility ?? "");
    setProductType(s.productType ?? "");
    setDimensions(s.dimensions ?? "");
    setColor(s.color ?? "");
    setWarranty(s.warranty ?? "");

    const sale = item.sale;
    setForSale(Boolean(sale?.forSale));
    setPriceInput(
      sale?.priceCents ? String(sale.priceCents / 100) : "",
    );
    setCurrency(sale?.currency ?? "EUR");
    setShippingInput(
      typeof sale?.shippingCents === "number"
        ? String(sale.shippingCents / 100)
        : "0",
    );
    setCondition(sale?.condition ?? "excellent");
    setDescription(sale?.description ?? "");
    setLocationCity(sale?.locationCity ?? "");
    setPhotos(sale?.photos ?? []);
    setAcceptsEscrow(sale?.acceptsEscrow ?? true);
    setGearError(null);

    accordionAnchorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  const handleUploadProductPhotos = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files ?? []).filter((f) =>
      f.type.startsWith("image/"),
    );
    event.target.value = "";
    if (files.length === 0) return;

    const remaining = Math.max(0, 8 - photos.length);
    const batch = files.slice(0, remaining);
    if (batch.length === 0) return;

    setUploadingPhotos(true);
    setGearError(null);
    try {
      const supabase = createClient();
      const uploadedUrls: string[] = [];

      for (const file of batch) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const objectKey = `${userId}/gear/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("trip-memories")
          .upload(objectKey, file, {
            cacheControl: "3600",
            contentType: file.type || "image/jpeg",
            upsert: false,
          });
        if (uploadError) {
          setGearError(`Error subiendo ${file.name}: ${uploadError.message}`);
          continue;
        }
        const { data: urlData } = supabase.storage
          .from("trip-memories")
          .getPublicUrl(objectKey);
        uploadedUrls.push(urlData.publicUrl);
      }

      if (uploadedUrls.length > 0) {
        setPhotos((prev) => [...prev, ...uploadedUrls].slice(0, 8));
      }
    } finally {
      setUploadingPhotos(false);
    }
  };

  const buildSpecsForCategory = (): GearSpecs => {
    const specs: GearSpecs = {};
    const parsedYear = parseOptionalInt(year);
    if (parsedYear && parsedYear >= 1900 && parsedYear <= 2100) {
      specs.year = parsedYear;
    }
    if (material.trim()) specs.material = material.trim();

    if (category === "camera") {
      if (sensorFormat.trim()) specs.sensorFormat = sensorFormat.trim();
      if (mount.trim()) specs.mount = mount.trim();
      const sc = parseOptionalInt(shutterCount);
      if (typeof sc === "number") specs.shutterCount = sc;
      specs.includesBox = includesBox;
    } else if (category === "lens") {
      if (mount.trim()) specs.mount = mount.trim();
      if (focalLength.trim()) specs.focalLength = focalLength.trim();
      if (maxAperture.trim()) specs.maxAperture = maxAperture.trim();
      if (focusType) specs.focusType = focusType;
      const ft = parseOptionalInt(filterThreadMm);
      if (ft && ft >= 18 && ft <= 150) specs.filterThreadMm = ft;
      if (opticalCondition.trim())
        specs.opticalCondition = opticalCondition.trim();
    } else if (category === "film") {
      if (filmFormat.trim()) specs.filmFormat = filmFormat.trim();
      const iso = parseOptionalInt(isoSpeed);
      if (iso && iso >= 1) specs.isoSpeed = iso;
      const exp = parseOptionalInt(exposures);
      if (exp && exp >= 1) specs.exposures = exp;
      const rc = parseOptionalInt(rollsCount);
      if (rc && rc >= 1) specs.rollsCount = rc;
      if (expirationDate.trim()) specs.expirationDate = expirationDate.trim();
      specs.coldStored = coldStored;
    } else if (category === "filter") {
      if (filterType.trim()) specs.filterType = filterType.trim();
      const ft = parseOptionalInt(filterThreadMm);
      if (ft && ft >= 18 && ft <= 150) specs.filterThreadMm = ft;
      if (strengthOrStops.trim())
        specs.strengthOrStops = strengthOrStops.trim();
    } else if (category === "bag") {
      const cap = parseOptionalNum(capacityLiters);
      if (cap) specs.capacityLiters = cap;
      const lap = parseOptionalNum(laptopSizeInches);
      if (lap && lap >= 10 && lap <= 20) specs.laptopSizeInches = lap;
      if (cameraCapacity.trim()) specs.cameraCapacity = cameraCapacity.trim();
      specs.weatherSealed = weatherSealed;
    } else if (category === "general_product") {
      if (productType.trim()) specs.productType = productType.trim();
      if (dimensions.trim()) specs.dimensions = dimensions.trim();
      if (color.trim()) specs.color = color.trim();
      if (warranty.trim()) specs.warranty = warranty.trim();
      const wg = parseOptionalInt(weightGrams);
      if (wg && wg > 0) specs.weightGrams = wg;
      specs.includesBox = includesBox;
    } else {
      if (compatibility.trim()) specs.compatibility = compatibility.trim();
      const wg = parseOptionalInt(weightGrams);
      if (wg && wg > 0) specs.weightGrams = wg;
    }

    return specs;
  };

  const handleSaveItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) return;

    const priceFloat = Number(priceInput.replace(",", "."));
    const priceCents =
      forSale && Number.isFinite(priceFloat) && priceFloat > 0
        ? Math.round(priceFloat * 100)
        : undefined;

    if (forSale && (!priceCents || priceCents < MARKETPLACE_MIN_PRICE_CENTS)) {
      setGearError(
        `El precio mínimo publicable en el marketplace es de ${MARKETPLACE_MIN_PRICE_EUR} €.`,
      );
      return;
    }

    const shippingFloat = Number(shippingInput.replace(",", "."));
    const shippingCents =
      Number.isFinite(shippingFloat) && shippingFloat > 0
        ? Math.round(shippingFloat * 100)
        : 0;

    setSavingGear(true);
    setGearError(null);

    try {
      const nowIso = new Date().toISOString();
      const existing = editingGearId
        ? gearItems.find((i) => i.id === editingGearId)
        : null;
      const itemId = editingGearId ?? `gear-${crypto.randomUUID()}`;
      const specs = buildSpecsForCategory();

      const nextItem = parseGearItem({
        id: itemId,
        category,
        brand: brand.trim() || undefined,
        name: name.trim(),
        notes: notes.trim() || undefined,
        specs,
        sale: {
          forSale,
          status: existing?.sale?.status ?? "available",
          priceCents,
          currency,
          shippingCents,
          condition,
          description: description.trim() || undefined,
          photos,
          locationCity: locationCity.trim() || undefined,
          acceptsEscrow,
          escrowFeePercent: 3.5,
        },
        createdAt: existing?.createdAt ?? nowIso,
      });

      const nextList = parseGearList(
        editingGearId
          ? gearItems.map((i) => (i.id === editingGearId ? nextItem : i))
          : [nextItem, ...gearItems],
      );

      const supabase = createClient();

      // 1. Persist in profiles.gear_items
      const { error: profileError } = await supabase.from("profiles").upsert({
        id: userId,
        display_name: sellerDisplayName || "Usuario",
        gear_items: nextList,
        updated_at: nowIso,
      });

      if (profileError) {
        setGearError(profileError.message);
        return;
      }

      // 2. Sync public/private marketplace record in public.gear_listings
      const { error: listingError } = await supabase
        .from("gear_listings")
        .upsert({
          id: nextItem.id,
          seller_id: userId,
          seller_display_name: sellerDisplayName || "Fotógrafo",
          seller_avatar_url: sellerAvatarUrl,
          category: nextItem.category,
          brand: nextItem.brand ?? null,
          name: nextItem.name,
          notes: nextItem.notes ?? null,
          specs: nextItem.specs ?? {},
          for_sale: nextItem.sale?.forSale ?? false,
          status: nextItem.sale?.status ?? "available",
          price_cents: nextItem.sale?.priceCents ?? 0,
          currency: nextItem.sale?.currency ?? "EUR",
          shipping_cents: nextItem.sale?.shippingCents ?? 0,
          condition: nextItem.sale?.condition ?? "excellent",
          description: nextItem.sale?.description ?? null,
          photos: nextItem.sale?.photos ?? [],
          location_city: nextItem.sale?.locationCity ?? null,
          accepts_escrow: nextItem.sale?.acceptsEscrow ?? true,
          escrow_fee_percent: nextItem.sale?.escrowFeePercent ?? 3.5,
          updated_at: nowIso,
        });

      if (listingError) {
        setGearError(listingError.message);
        return;
      }

      setGearItems(nextList);
      onGearItemsChange?.(nextList);
      resetForm();
    } finally {
      setSavingGear(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setSavingGear(true);
    setGearError(null);
    try {
      const nextList = parseGearList(gearItems.filter((item) => item.id !== id));
      const supabase = createClient();

      const { error: profileError } = await supabase.from("profiles").upsert({
        id: userId,
        display_name: sellerDisplayName || "Usuario",
        gear_items: nextList,
        updated_at: new Date().toISOString(),
      });
      if (profileError) {
        setGearError(profileError.message);
        return;
      }

      // Remove listing if it has no linked orders; otherwise hide from sale
      const { error: deleteListingError } = await supabase
        .from("gear_listings")
        .delete()
        .eq("id", id);
      if (deleteListingError) {
        await supabase
          .from("gear_listings")
          .update({ for_sale: false, updated_at: new Date().toISOString() })
          .eq("id", id);
      }

      setGearItems(nextList);
      onGearItemsChange?.(nextList);
      if (editingGearId === id) resetForm();
    } finally {
      setSavingGear(false);
    }
  };

  const activeMeta = getGearCategoryMeta(category);
  const forSaleCount = gearItems.filter((i) => i.sale?.forSale).length;
  const photoGearCount = gearItems.filter(
    (i) => i.category !== "general_product",
  ).length;
  const generalProductCount = gearItems.filter(
    (i) => i.category === "general_product",
  ).length;
  const visibleGear =
    gearFilter === "all"
      ? gearItems
      : gearFilter === "for_sale"
        ? gearItems.filter((i) => i.sale?.forSale)
        : gearItems.filter((i) => i.category === gearFilter);

  const isPhotoOpen = openSection === "photo_gear";
  const isGeneralOpen = openSection === "general_product";
  const editingIsGeneral =
    Boolean(editingGearId) && category === "general_product";
  const editingIsPhoto = Boolean(editingGearId) && category !== "general_product";

  const renderMarketplaceBlock = (isGeneral: boolean) => (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900">
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Disponible para la venta (Marketplace P2P)</span>
          </p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            {isGeneral
              ? `Publica este producto en tu tienda y en el mercado P2P de gitphoto con protección Escrow (mínimo ${MARKETPLACE_MIN_PRICE_EUR} €).`
              : `Los visitantes de tus galerías podrán hacer clic en esta pieza, ver su ficha y comprarla con protección Escrow (mínimo ${MARKETPLACE_MIN_PRICE_EUR} €).`}
          </p>
        </div>
        <input
          type="checkbox"
          checked={forSale}
          onChange={(e) => setForSale(e.target.checked)}
          className="h-4 w-4 accent-stone-900"
        />
      </label>

      {forSale && (
        <div className="mt-4 space-y-4 border-t border-stone-100 pt-4 text-xs">
          {/* Price, Currency, Shipping, Condition */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Precio * (mín. {MARKETPLACE_MIN_PRICE_EUR} €)
              </label>
              <input
                type="number"
                step="0.01"
                min={MARKETPLACE_MIN_PRICE_EUR}
                required={forSale}
                placeholder={isGeneral ? "45" : "1450"}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Moneda
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Envío (0 = gratis)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0"
                value={shippingInput}
                onChange={(e) => setShippingInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Estado
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as GearCondition)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              >
                {CONDITIONS.map((cond) => (
                  <option key={cond} value={cond}>
                    {GEAR_CONDITION_LABELS[cond]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-stone-600">
                Ubicación (ciudad y país)
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="ej. Barcelona, España"
                value={locationCity}
                onChange={(e) => setLocationCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 self-end rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-stone-800">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-emerald-700"
                  aria-hidden="true"
                />
                <span>Protección Escrow (3,5%)</span>
              </span>
              <input
                type="checkbox"
                checked={acceptsEscrow}
                onChange={(e) => setAcceptsEscrow(e.target.checked)}
                className="h-4 w-4 accent-stone-900"
              />
            </label>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-stone-600">
              Descripción detallada para compradores
            </label>
            <textarea
              rows={3}
              maxLength={2500}
              placeholder={
                isGeneral
                  ? "Detalles del producto, estado real, uso previo, factura o extras incluidos..."
                  : "Estado estético y mecánico, historia de uso, qué accesorios o factura se incluyen..."
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-stone-900 outline-none focus:border-stone-900"
            />
          </div>

          {/* Product Photos Uploader */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-stone-600">
                Fotografías del producto ({photos.length}/8)
              </p>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleUploadProductPhotos(e)}
                className="sr-only"
                aria-label="Subir fotos del producto"
              />
              <button
                type="button"
                disabled={uploadingPhotos || photos.length >= 8}
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-500 disabled:opacity-50"
              >
                {uploadingPhotos ? (
                  <Loader2
                    className="h-3 w-3 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <ImagePlus className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{uploadingPhotos ? "Subiendo…" : "Añadir fotos"}</span>
              </button>
            </div>

            {photos.length > 0 && (
              <div className="mt-2.5 grid grid-cols-4 gap-2 sm:grid-cols-6">
                {photos.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="group relative aspect-square overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
                  >
                    <img
                      src={url}
                      alt={`Foto ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Eliminar foto del producto"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute right-1 top-1 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-stone-900/80 text-white opacity-90 hover:bg-red-600"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="gear-kit-heading"
            className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
          >
            Mi equipo y tienda P2P
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Organiza tu equipo fotográfico para etiquetarlo en tus galerías o
            añade cualquier otro producto general para venderlo con protección
            Escrow.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-stone-100 px-3 py-1 font-medium text-stone-600">
            {photoGearCount} {photoGearCount === 1 ? "equipo foto" : "equipos foto"}
          </span>
          {generalProductCount > 0 && (
            <span className="rounded-full bg-stone-100 px-3 py-1 font-medium text-stone-600">
              {generalProductCount}{" "}
              {generalProductCount === 1 ? "otro producto" : "otros productos"}
            </span>
          )}
          {forSaleCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-3 py-1 font-medium text-stone-50">
              <Tag className="h-3 w-3" aria-hidden="true" />
              <span>{forSaleCount} en venta</span>
            </span>
          )}
        </div>
      </div>

      {/* Two Mutually-Exclusive Expandable Sections (at most 1 active at a time) */}
      <div ref={accordionAnchorRef} className="space-y-3">
        {/* SECTION 1: Photographic Gear */}
        <section
          aria-label="Añadir nuevo equipo fotográfico"
          className={`overflow-hidden rounded-2xl border transition-colors ${
            isPhotoOpen
              ? "border-stone-900/25 bg-stone-50/70 shadow-xs"
              : "border-[var(--hairline)] bg-[var(--surface)] hover:border-stone-300"
          }`}
        >
          <button
            type="button"
            aria-expanded={isPhotoOpen}
            aria-controls={photoPanelId}
            onClick={() => toggleSection("photo_gear")}
            className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left sm:px-5 sm:py-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  isPhotoOpen
                    ? "bg-stone-900 text-stone-50"
                    : "bg-stone-100 text-stone-700"
                }`}
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-stone-900">
                  {editingIsPhoto
                    ? "Editando equipo fotográfico"
                    : "Añadir nuevo equipo fotográfico"}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  Cámaras, lentes, rollos, filtros, mochilas y accesorios con
                  campos técnicos por categoría.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`hidden rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:inline-flex ${
                  isPhotoOpen
                    ? "bg-stone-900 text-stone-50"
                    : "bg-stone-100 text-stone-500"
                }`}
              >
                {isPhotoOpen ? "Activa" : "Abrir"}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-stone-500 transition-transform duration-200 ${
                  isPhotoOpen ? "rotate-180 text-stone-900" : ""
                }`}
                aria-hidden="true"
              />
            </div>
          </button>

          {isPhotoOpen && (
            <form
              id={photoPanelId}
              onSubmit={handleSaveItem}
              className="space-y-4 border-t border-stone-200/80 px-4 pb-5 pt-4 sm:px-5"
            >
              {editingIsPhoto && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-[11px] text-stone-600">
                  <span>Editando pieza existente de tu equipo fotográfico.</span>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex cursor-pointer items-center gap-1 font-medium text-stone-700 hover:text-stone-900"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>Cancelar edición</span>
                  </button>
                </div>
              )}

              {/* Photo Gear Category Picker */}
              <div className="flex flex-wrap gap-1.5">
                {PHOTO_GEAR_CATEGORY_LIST.map(({ id, label, Icon }) => {
                  const active = category === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCategory(id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-stone-900 bg-stone-900 text-stone-50"
                          : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Core fields */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-stone-600">
                    Marca
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder={activeMeta.placeholderBrand}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-stone-600">
                    Modelo / Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder={activeMeta.placeholderName}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              {/* Dynamic Category-Specific Technical Fields */}
              <div className="rounded-xl border border-stone-200/80 bg-white p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
                  Especificaciones de {activeMeta.singular}
                </p>

                {category === "camera" && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Sensor / Formato (Full Frame, 35mm Film...)"
                      value={sensorFormat}
                      onChange={(e) => setSensorFormat(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Montura (Leica M, Sony E, Fija...)"
                      value={mount}
                      onChange={(e) => setMount(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Disparos (Shutter count)"
                      value={shutterCount}
                      onChange={(e) => setShutterCount(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={1900}
                      max={2100}
                      placeholder="Año (ej. 2024)"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Material (Latón, Aluminio, Magnesio...)"
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 text-stone-700">
                      <input
                        type="checkbox"
                        checked={includesBox}
                        onChange={(e) => setIncludesBox(e.target.checked)}
                        className="h-3.5 w-3.5 accent-stone-900"
                      />
                      <span>Incluye caja original</span>
                    </label>
                  </div>
                )}

                {category === "lens" && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Montura (Leica M, Sony E, RF...)"
                      value={mount}
                      onChange={(e) => setMount(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Focal (ej. 35mm, 24-70mm)"
                      value={focalLength}
                      onChange={(e) => setFocalLength(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Abertura máx. (ej. f/1.4)"
                      value={maxAperture}
                      onChange={(e) => setMaxAperture(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <select
                      value={focusType}
                      onChange={(e) =>
                        setFocusType(
                          e.target.value as "" | "manual" | "autofocus",
                        )
                      }
                      className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 outline-none focus:border-stone-900"
                    >
                      <option value="">Tipo de enfoque...</option>
                      <option value="manual">Enfoque manual</option>
                      <option value="autofocus">Autofoco (AF)</option>
                    </select>
                    <input
                      type="number"
                      min={18}
                      max={150}
                      placeholder="Rosca filtro (mm, ej. 49)"
                      value={filterThreadMm}
                      onChange={(e) => setFilterThreadMm(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={1900}
                      max={2100}
                      placeholder="Año"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Estado óptico (Sin hongos ni neblina...)"
                      value={opticalCondition}
                      onChange={(e) => setOpticalCondition(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900 sm:col-span-2"
                    />
                    <input
                      type="text"
                      placeholder="Material (Latón, Aluminio...)"
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                  </div>
                )}

                {category === "film" && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Formato (35mm, 120, 4x5...)"
                      value={filmFormat}
                      onChange={(e) => setFilmFormat(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="ISO (ej. 400)"
                      value={isoSpeed}
                      onChange={(e) => setIsoSpeed(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Exposiciones (ej. 36)"
                      value={exposures}
                      onChange={(e) => setExposures(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Nº de rollos (ej. 5)"
                      value={rollsCount}
                      onChange={(e) => setRollsCount(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Caducidad (ej. 2027-09)"
                      value={expirationDate}
                      onChange={(e) => setExpirationDate(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 text-stone-700">
                      <input
                        type="checkbox"
                        checked={coldStored}
                        onChange={(e) => setColdStored(e.target.checked)}
                        className="h-3.5 w-3.5 accent-stone-900"
                      />
                      <span>Conservado en frío</span>
                    </label>
                  </div>
                )}

                {category === "filter" && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Tipo (Black Pro-Mist, CPL, ND, UV...)"
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={18}
                      max={150}
                      placeholder="Diámetro rosca (mm, ej. 49)"
                      value={filterThreadMm}
                      onChange={(e) => setFilterThreadMm(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Fuerza / Pasos (1/4, ND8 / 3 stops...)"
                      value={strengthOrStops}
                      onChange={(e) => setStrengthOrStops(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Material del aro (Latón, Aluminio...)"
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                  </div>
                )}

                {category === "bag" && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                    <input
                      type="number"
                      step="0.5"
                      min={1}
                      placeholder="Capacidad (Litros, ej. 20)"
                      value={capacityLiters}
                      onChange={(e) => setCapacityLiters(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Material (Lona encerada, Cordura, Cuero...)"
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={10}
                      max={20}
                      placeholder='Portátil máx. (pulgadas, ej. 16)'
                      value={laptopSizeInches}
                      onChange={(e) => setLaptopSizeInches(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Capacidad equipo (ej. 1 cámara + 3 lentes)"
                      value={cameraCapacity}
                      onChange={(e) => setCameraCapacity(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900 sm:col-span-2"
                    />
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 text-stone-700">
                      <input
                        type="checkbox"
                        checked={weatherSealed}
                        onChange={(e) => setWeatherSealed(e.target.checked)}
                        className="h-3.5 w-3.5 accent-stone-900"
                      />
                      <span>Impermeable</span>
                    </label>
                  </div>
                )}

                {(category === "accessory" || category === "other") && (
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Compatibilidad (Arca-Swiss, Zapata universal...)"
                      value={compatibility}
                      onChange={(e) => setCompatibility(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="text"
                      placeholder="Material (Fibra de carbono, Cuero...)"
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Peso (gramos)"
                      value={weightGrams}
                      onChange={(e) => setWeightGrams(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                    <input
                      type="number"
                      min={1900}
                      max={2100}
                      placeholder="Año"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                    />
                  </div>
                )}
              </div>

              {/* Brief technical note */}
              <div>
                <label className="block text-[11px] font-medium text-stone-600">
                  Nota rápida (opcional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  placeholder="ej. Mi combinación favorita para viajes de calle"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
                />
              </div>

              {renderMarketplaceBlock(false)}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingGear || !name.trim()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2.5 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
                >
                  {savingGear ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {editingIsPhoto
                      ? "Guardar cambios"
                      : forSale
                        ? "Guardar y publicar en venta"
                        : "Añadir al equipo"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* SECTION 2: Any General Product */}
        <section
          aria-label="Añadir otro producto"
          className={`overflow-hidden rounded-2xl border transition-colors ${
            isGeneralOpen
              ? "border-stone-900/25 bg-stone-50/70 shadow-xs"
              : "border-[var(--hairline)] bg-[var(--surface)] hover:border-stone-300"
          }`}
        >
          <button
            type="button"
            aria-expanded={isGeneralOpen}
            aria-controls={generalPanelId}
            onClick={() => toggleSection("general_product")}
            className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left sm:px-5 sm:py-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  isGeneralOpen
                    ? "bg-stone-900 text-stone-50"
                    : "bg-stone-100 text-stone-700"
                }`}
              >
                <Package className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-stone-900">
                  {editingIsGeneral
                    ? "Editando otro producto"
                    : "Añadir otro producto"}
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  Fotolibros, monitores, mobiliario de estudio, arte enmarcado,
                  ropa o cualquier producto general para tu tienda.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`hidden rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:inline-flex ${
                  isGeneralOpen
                    ? "bg-stone-900 text-stone-50"
                    : "bg-stone-100 text-stone-500"
                }`}
              >
                {isGeneralOpen ? "Activa" : "Abrir"}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-stone-500 transition-transform duration-200 ${
                  isGeneralOpen ? "rotate-180 text-stone-900" : ""
                }`}
                aria-hidden="true"
              />
            </div>
          </button>

          {isGeneralOpen && (
            <form
              id={generalPanelId}
              onSubmit={handleSaveItem}
              className="space-y-4 border-t border-stone-200/80 px-4 pb-5 pt-4 sm:px-5"
            >
              {editingIsGeneral && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-[11px] text-stone-600">
                  <span>Editando producto general existente.</span>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex cursor-pointer items-center gap-1 font-medium text-stone-700 hover:text-stone-900"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>Cancelar edición</span>
                  </button>
                </div>
              )}

              {/* Quick General Product Type Presets */}
              <div>
                <p className="text-[11px] font-medium text-stone-600">
                  Tipo de producto (opcional)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {GENERAL_PRODUCT_TYPES.map((preset) => {
                    const active = productType === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setProductType(active ? "" : preset)
                        }
                        className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-stone-900 bg-stone-900 text-stone-50"
                            : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Core Product Fields */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-stone-600">
                    Marca / Autor / Editorial
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder={GENERAL_PRODUCT_META.placeholderBrand}
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-stone-600">
                    Nombre del producto *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    placeholder={GENERAL_PRODUCT_META.placeholderName}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              {/* General Product Specs */}
              <div className="rounded-xl border border-stone-200/80 bg-white p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
                  Detalles del producto general
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="Categoría personalizada (ej. Fotolibro, Monitor...)"
                    value={productType}
                    onChange={(e) => setProductType(e.target.value)}
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="Dimensiones (ej. 30 × 24 × 3 cm)"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Color / Acabado"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                  />
                  <input
                    type="text"
                    maxLength={100}
                    placeholder="Material (Madera, Aluminio, Papel algodón...)"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Peso (gramos)"
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                  />
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    placeholder="Año (ej. 2026)"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900"
                  />
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="Garantía / Edición (ej. Firmado, 2 años garantía...)"
                    value={warranty}
                    onChange={(e) => setWarranty(e.target.value)}
                    className="rounded-lg border border-stone-200 px-2.5 py-1.5 outline-none focus:border-stone-900 sm:col-span-2"
                  />
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 text-stone-700">
                    <input
                      type="checkbox"
                      checked={includesBox}
                      onChange={(e) => setIncludesBox(e.target.checked)}
                      className="h-3.5 w-3.5 accent-stone-900"
                    />
                    <span>Embalaje original</span>
                  </label>
                </div>
              </div>

              {/* Brief note */}
              <div>
                <label className="block text-[11px] font-medium text-stone-600">
                  Nota breve (opcional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  placeholder="ej. Disponible para recogida en mano o envío certificado"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
                />
              </div>

              {renderMarketplaceBlock(true)}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingGear || !name.trim()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2.5 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
                >
                  {savingGear ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {editingIsGeneral
                      ? "Guardar cambios"
                      : forSale
                        ? "Guardar y publicar producto"
                        : "Añadir producto"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {gearError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          {gearError}
        </p>
      )}

      {/* Filter Pills */}
      {gearItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGearFilter("all")}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              gearFilter === "all"
                ? "bg-stone-900 text-stone-50"
                : "bg-stone-100 text-stone-600 hover:text-stone-900"
            }`}
          >
            Todo ({gearItems.length})
          </button>
          {forSaleCount > 0 && (
            <button
              type="button"
              onClick={() => setGearFilter("for_sale")}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                gearFilter === "for_sale"
                  ? "bg-stone-900 text-stone-50"
                  : "bg-stone-100 text-stone-600 hover:text-stone-900"
              }`}
            >
              <Tag className="h-3 w-3" aria-hidden="true" />
              <span>En venta ({forSaleCount})</span>
            </button>
          )}
          {GEAR_CATEGORY_LIST.map(({ id, label }) => {
            const count = gearItems.filter((g) => g.category === id).length;
            if (count === 0) return null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setGearFilter(id)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  gearFilter === id
                    ? "bg-stone-900 text-stone-50"
                    : "bg-stone-100 text-stone-600 hover:text-stone-900"
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Gear Inventory & Sale List */}
      {visibleGear.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-200 px-4 py-8 text-center text-xs text-stone-500">
          Aún no tienes artículos en esta vista. Despliega una de las dos
          secciones superiores para añadir equipo fotográfico u otro producto.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--hairline)] overflow-hidden rounded-2xl border border-[var(--hairline)] bg-white">
          {visibleGear.map((item) => {
            const meta = getGearCategoryMeta(item.category);
            const Icon = meta.Icon;
            const specRows = formatGearSpecsRows(item.category, item.specs).slice(
              0,
              3,
            );
            const isListed = Boolean(item.sale?.forSale && item.sale?.priceCents);
            const thumb = item.sale?.photos?.[0];

            return (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={formatGearLabel(item)}
                      className="h-12 w-12 shrink-0 rounded-xl border border-stone-200 object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-stone-900">
                        {formatGearLabel(item)}
                      </p>
                      {isListed && item.sale?.priceCents && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-medium text-stone-50">
                          <span>
                            {formatCurrencyCents(
                              item.sale.priceCents,
                              item.sale.currency,
                            )}
                          </span>
                          {item.sale.status === "reserved" && (
                            <span className="text-amber-300">· Reservado</span>
                          )}
                          {item.sale.status === "sold" && (
                            <span className="text-emerald-300">· Vendido</span>
                          )}
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 truncate text-[11px] text-stone-500">
                      {GEAR_CATEGORY_LABELS[item.category]}
                      {specRows.length > 0
                        ? ` · ${specRows.map((r) => r.value).join(" · ")}`
                        : ""}
                      {item.notes ? ` · ${item.notes}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isListed && (
                    <Link
                      href={`/market/${item.id}`}
                      className="inline-flex items-center gap-1 rounded-full border border-stone-200 px-3 py-1.5 text-[11px] font-medium text-stone-700 hover:border-stone-400 hover:text-stone-900"
                    >
                      <span>Ficha</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  )}
                  <button
                    type="button"
                    aria-label={`Editar ${formatGearLabel(item)}`}
                    onClick={() => loadItemIntoForm(item)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Eliminar ${formatGearLabel(item)}`}
                    onClick={() => void handleDeleteItem(item.id)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
