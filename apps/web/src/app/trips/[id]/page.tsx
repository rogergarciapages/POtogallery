import { parseGearList, type GearItem } from "@potoalbum/album-schema";
import { Lock } from "lucide-react";
import Link from "next/link";
import { TripGalleryView } from "@/features/trips/TripGalleryView";
import {
  mapGalleryRow,
  mapGearListingRow,
  mapMemoryRow,
  mapTripRow,
  type GalleryRow,
  type GearListingRow,
  type TripMemoryRow,
  type TripRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TripPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: claimsData } = await supabase.auth.getClaims();
  const currentUserId = claimsData?.claims?.sub ?? null;

  const { data: tripRow } = await supabase
    .from("trips")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!tripRow) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-[var(--canvas)] px-4 text-center text-[var(--ink)]">
        <Lock className="h-7 w-7 text-stone-400" aria-hidden="true" />
        <h1 className="mt-4 font-[family-name:var(--font-serif)] text-3xl text-stone-900">
          Este viaje es privado o no existe
        </h1>
        <p className="mt-2 max-w-md text-sm text-stone-600">
          Si eres el propietario, inicia sesión para abrirlo y editarlo.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/"
            className="rounded-full border border-stone-300 px-5 py-2.5 text-sm text-stone-700"
          >
            Ir al inicio
          </Link>
        </div>
      </main>
    );
  }

  const trip = mapTripRow(tripRow as TripRow);
  const isOwner = Boolean(currentUserId && trip.ownerId === currentUserId);

  const [memoriesRes, parentGalleryRes, ownerGalleriesRes, ownerProfileRes] =
    await Promise.all([
      supabase
        .from("trip_memories")
        .select("*")
        .eq("trip_id", trip.id)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
      trip.galleryId
        ? supabase
            .from("galleries")
            .select("*")
            .eq("id", trip.galleryId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      isOwner && currentUserId
        ? supabase
            .from("galleries")
            .select("*")
            .eq("owner_id", currentUserId)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),
      isOwner && currentUserId
        ? supabase
            .from("profiles")
            .select("gear_items")
            .eq("id", currentUserId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const memories = ((memoriesRes.data ?? []) as TripMemoryRow[]).map(
    mapMemoryRow,
  );
  const parentGallery = parentGalleryRes.data
    ? mapGalleryRow(parentGalleryRes.data as GalleryRow)
    : null;
  const availableGalleries = (
    (ownerGalleriesRes.data ?? []) as GalleryRow[]
  ).map(mapGalleryRow);
  const ownerGearKit: GearItem[] = Array.isArray(
    ownerProfileRes.data?.gear_items,
  )
    ? parseGearList(ownerProfileRes.data.gear_items)
    : [];

  const usedGearIds = Array.from(
    new Set(
      memories.flatMap((m) => (m.gearItems ?? []).map((g) => g.id)),
    ),
  );
  const liveListingsRes =
    usedGearIds.length > 0
      ? await supabase
          .from("gear_listings")
          .select("*")
          .in("id", usedGearIds)
          .eq("for_sale", true)
      : { data: [] };
  const liveSaleListings = (
    (liveListingsRes.data ?? []) as GearListingRow[]
  ).map(mapGearListingRow);

  return (
    <TripGalleryView
      initialTrip={trip}
      initialMemories={memories}
      parentGallery={parentGallery}
      availableGalleries={availableGalleries}
      ownerGearKit={ownerGearKit}
      liveSaleListings={liveSaleListings}
      isOwner={isOwner}
      viewerMode={isOwner ? "owner" : "shared"}
    />
  );
}
