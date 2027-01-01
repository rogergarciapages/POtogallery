import {
  isUserPremiumActive,
  parseAwsRegionCode,
  parseR2Jurisdiction,
  parseStorageBackend,
} from "@potoalbum/album-schema";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { CreateGalleryOrTripForm } from "@/features/trips/CreateGalleryOrTripForm";
import { isSiteAdmin } from "@/lib/auth/admin";
import { getConfiguredStorageCapabilities } from "@/lib/storage/s3-client";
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
  title: "Crear galería o viaje — gitphoto",
};

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ galleryId?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/create");
  }

  const [profileRes, galleriesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "display_name, avatar_url, custom_avatar_url, oauth_avatar_url, subscription_tier, ad_free_enabled, preferred_aws_region, preferred_storage_backend, preferred_r2_jurisdiction",
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("galleries")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const galleries = ((galleriesRes.data ?? []) as GalleryRow[]).map(
    mapGalleryRow,
  );
  const displayName =
    profileRes.data?.display_name ||
    (typeof user.user_metadata?.display_name === "string" &&
      user.user_metadata.display_name) ||
    user.email?.split("@")[0] ||
    "Usuario";

  const avatarUrl = resolveUserHeaderAvatar({
    customAvatarUrl: profileRes.data?.custom_avatar_url,
    oauthAvatarUrl: profileRes.data?.oauth_avatar_url,
    avatarUrl: profileRes.data?.avatar_url,
    user,
  });

  const isPremium = isUserPremiumActive(
    extractSubscriptionState(profileRes.data as Partial<ProfileRow> | null),
  );
  const preferredAwsRegion = parseAwsRegionCode(
    profileRes.data?.preferred_aws_region,
  );
  const preferredStorageBackend = parseStorageBackend(
    profileRes.data?.preferred_storage_backend,
  );
  const preferredR2Jurisdiction = parseR2Jurisdiction(
    profileRes.data?.preferred_r2_jurisdiction,
  );
  const storageCapabilities = getConfiguredStorageCapabilities();

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]">
      <SiteHeader
        isAuthenticated={true}
        userLabel={displayName}
        avatarUrl={avatarUrl}
        isPremium={isPremium}
        isAdmin={isSiteAdmin(user)}
      />
      <CreateGalleryOrTripForm
        userId={user.id}
        authorLabel={displayName}
        initialGalleries={galleries}
        preselectedGalleryId={params.galleryId}
        isPremium={isPremium}
        defaultAwsRegion={preferredAwsRegion}
        defaultStorageBackend={preferredStorageBackend}
        defaultR2Jurisdiction={preferredR2Jurisdiction}
        storageCapabilities={storageCapabilities}
      />
    </div>
  );
}
