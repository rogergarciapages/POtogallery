import { evaluateGalleryShareAccess } from "@potoalbum/album-schema";
import { Clock } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GalleryHubView } from "@/features/galleries/GalleryHubView";
import {
  mapGalleryRow,
  mapGearListingRow,
  mapTripRow,
  type GalleryRow,
  type GearListingRow,
  type TripMemoryRow,
  type TripRow,
} from "@/lib/supabase/mappers";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function SharedGalleryPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = await createClient();

  const { data: galleryRow } = await supabase
    .from("galleries")
    .select("*")
    .eq("share_token", token)
    .maybeSingle();

  if (!galleryRow) {
    notFound();
  }

  const gallery = mapGalleryRow(galleryRow as GalleryRow);
  const access = evaluateGalleryShareAccess(gallery);

  if (access.isExpired) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-6 text-center">
        <span className="hl-p3 inline-flex h-12 w-12 items-center justify-center rounded-2xl">
          <Clock className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-[family-name:var(--font-serif)] text-3xl text-stone-900 sm:text-4xl">
          Este enlace temporal ha caducado
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          La galería <strong>{gallery.title}</strong> se compartió con un plazo
          limitado de tiempo. Pide al fotógrafo un nuevo enlace si necesitas
          volver a acceder.
        </p>
        <Link
          href="/"
          className="hl-p1 mt-6 inline-flex items-center rounded-full px-5 py-2.5 text-xs font-semibold"
        >
          Ir a POtoalbum
        </Link>
      </main>
    );
  }

  if (!access.isAccessible) {
    notFound();
  }

  const [tripsRes, gearRes] = await Promise.all([
    supabase
      .from("trips")
      .select("*")
      .eq("gallery_id", gallery.id)
      .in("visibility", ["shared", "public"])
      .order("created_at", { ascending: false }),
    gallery.linkedGearIds.length > 0
      ? supabase
          .from("gear_listings")
          .select("*")
          .in("id", gallery.linkedGearIds)
          .eq("for_sale", true)
      : Promise.resolve({ data: [] }),
  ]);

  const trips = ((tripsRes.data ?? []) as TripRow[]).map(mapTripRow);
  const tripIds = trips.map((t) => t.id);

  const memorySummary = new Map<string, { count: number; firstUrl: string | null }>();
  if (tripIds.length > 0) {
    const { data: memRows } = await supabase
      .from("trip_memories")
      .select("trip_id, mime_type, preview_url")
      .in("trip_id", tripIds)
      .order("sort_order", { ascending: true });

    for (const row of (memRows ?? []) as Pick<
      TripMemoryRow,
      "trip_id" | "mime_type" | "preview_url"
    >[]) {
      const entry = memorySummary.get(row.trip_id) ?? { count: 0, firstUrl: null };
      entry.count += 1;
      if (!entry.firstUrl && row.mime_type.startsWith("image/")) {
        entry.firstUrl = row.preview_url;
      }
      memorySummary.set(row.trip_id, entry);
    }
  }

  const tripItems = trips.map((trip) => {
    const agg = memorySummary.get(trip.id);
    return {
      trip,
      memoryCount: agg?.count ?? 0,
      coverUrl: trip.coverUrl ?? agg?.firstUrl ?? null,
    };
  });

  const linkedGearListings = ((gearRes.data ?? []) as GearListingRow[]).map(
    mapGearListingRow,
  );

  return (
    <GalleryHubView
      initialGallery={gallery}
      trips={tripItems}
      linkedGearListings={linkedGearListings}
      isOwner={false}
      isPublicShareRoute={true}
    />
  );
}
