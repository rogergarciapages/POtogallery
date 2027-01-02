"use client";

import {
  DEFAULT_AWS_REGION,
  DEFAULT_R2_JURISDICTION,
  DEFAULT_STORAGE_BACKEND,
  getAwsRegionSpec,
  isUserPremiumActive,
  resolveEffectiveAvatarUrl,
  type AwsRegionCode,
  type EscrowOrder,
  type GitAccessTokenSummary,
  type GitSyncCommitRecord,
  type R2Jurisdiction,
  type ShippingAddress,
  type StorageBackend,
  type UserProfile,
  type UserSubscriptionState,
} from "@potoalbum/album-schema";
import {
  Camera,
  Check,
  Crown,
  ExternalLink,
  GitBranch,
  Globe2,
  HardDrive,
  ImagePlus,
  Loader2,
  LogOut,
  MapPin,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlink,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { StorageBackendSelector } from "@/components/StorageBackendSelector";
import type { ConfiguredStorageCapabilities } from "@/lib/storage/s3-client";
import { GitHubIcon } from "@/components/GitHubIcon";
import { ThemePreferenceControl } from "@/components/ThemeToggle";
import { GitProWalkthrough } from "@/features/git";
import { EscrowOrdersSection } from "@/features/market/EscrowOrdersSection";
import { GearKitMarketplaceManager } from "@/features/market/GearKitMarketplaceManager";
import { ShippingAddressesSection } from "@/features/market/ShippingAddressesSection";
import { PremiumUpgradeModal } from "@/features/monetization/PremiumUpgradeModal";
import {
  formatProviderName,
  type DetectedOAuthAvatar,
  type GitHubAccountDetails,
} from "@/lib/supabase/avatar";
import { createClient } from "@/lib/supabase/client";

export type AccountTab =
  | "profile"
  | "appearance"
  | "storage"
  | "gear"
  | "orders"
  | "addresses"
  | "git";

interface AccountPanelProps {
  email: string;
  initialProfile: UserProfile;
  detectedOAuth: DetectedOAuthAvatar;
  initialGithubAccount?: GitHubAccountDetails;
  initialAddresses: ShippingAddress[];
  initialOrders: EscrowOrder[];
  initialGitTokens?: GitAccessTokenSummary[];
  initialGitCommits?: GitSyncCommitRecord[];
  headlessCliReady?: boolean;
  storageCapabilities?: ConfiguredStorageCapabilities;
  initialTab?: AccountTab;
}

const DEFAULT_DISCONNECTED_GITHUB: GitHubAccountDetails = {
  connected: false,
  identityId: null,
  username: null,
  fullName: null,
  email: null,
  avatarUrl: null,
  profileUrl: null,
  connectedAt: null,
  lastSignInAt: null,
  canUnlink: false,
};

function formatShortDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function AccountPanel({
  email,
  initialProfile,
  detectedOAuth,
  initialGithubAccount = DEFAULT_DISCONNECTED_GITHUB,
  initialAddresses,
  initialOrders,
  initialGitTokens = [],
  initialGitCommits = [],
  headlessCliReady = false,
  storageCapabilities,
  initialTab = "profile",
}: AccountPanelProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [username, setUsername] = useState(initialProfile.username ?? "");

  const handleSelectTab = (nextTab: AccountTab) => {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (nextTab === "profile") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", nextTab);
      }
      window.history.replaceState({}, "", url.toString());
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#orders") {
      setActiveTab("orders");
    }
  }, []);

  // Avatar state with strict priority: customAvatarUrl ALWAYS overrides oauthAvatarUrl
  const [customAvatarUrl, setCustomAvatarUrl] = useState<string | null>(
    initialProfile.customAvatarUrl ?? null,
  );
  const [oauthAvatarUrl, setOauthAvatarUrl] = useState<string | null>(
    initialProfile.oauthAvatarUrl ?? detectedOAuth.avatarUrl ?? null,
  );
  const [oauthProvider, setOauthProvider] = useState<string | null>(
    initialProfile.oauthProvider ?? detectedOAuth.provider ?? null,
  );
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarFeedback, setAvatarFeedback] = useState<string | null>(null);
  const [oauthUrlInput, setOauthUrlInput] = useState("");
  const [showExternalAvatarInput, setShowExternalAvatarInput] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [subscription, setSubscription] = useState<UserSubscriptionState>({
    tier: initialProfile.subscriptionTier,
    adFreeEnabled: initialProfile.adFreeEnabled,
    billingCycle: initialProfile.premiumBillingCycle ?? null,
    activatedAt: initialProfile.premiumActivatedAt ?? null,
    renewsAt: initialProfile.premiumRenewsAt ?? null,
    accountStorageCapBytes: initialProfile.accountStorageCapBytes,
  });
  const [premiumModalOpen, setPremiumModalOpen] = useState(false);
  const isPremium = isUserPremiumActive(subscription);

  const [preferredAwsRegion, setPreferredAwsRegion] = useState<AwsRegionCode>(
    initialProfile.preferredAwsRegion ?? DEFAULT_AWS_REGION,
  );
  const [preferredStorageBackend, setPreferredStorageBackend] =
    useState<StorageBackend>(
      initialProfile.preferredStorageBackend ?? DEFAULT_STORAGE_BACKEND,
    );
  const [preferredR2Jurisdiction, setPreferredR2Jurisdiction] =
    useState<R2Jurisdiction>(
      initialProfile.preferredR2Jurisdiction ?? DEFAULT_R2_JURISDICTION,
    );
  const [savingAwsRegion, setSavingAwsRegion] = useState(false);
  const [awsRegionFeedback, setAwsRegionFeedback] = useState<string | null>(
    null,
  );

  // GitHub connected account state & linking/unlinking handlers
  const [githubAccount, setGithubAccount] =
    useState<GitHubAccountDetails>(initialGithubAccount);
  const [githubActionLoading, setGithubActionLoading] = useState(false);
  const [githubFeedback, setGithubFeedback] = useState<string | null>(null);
  const [githubError, setGithubError] = useState<string | null>(null);

  const handleLinkGithub = async () => {
    setGithubActionLoading(true);
    setGithubError(null);
    setGithubFeedback(null);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/account`;
      const { error } = await supabase.auth.linkIdentity({
        provider: "github",
        options: { redirectTo },
      });
      if (error) {
        setGithubError(
          error.message ||
            "No se pudo vincular GitHub. Verifica que el proveedor GitHub y el enlace manual estén activados en Supabase Auth.",
        );
        setGithubActionLoading(false);
      }
    } catch {
      setGithubError("Error de conexión al vincular tu cuenta de GitHub.");
      setGithubActionLoading(false);
    }
  };

  const handleUnlinkGithub = async () => {
    if (!githubAccount.canUnlink) return;
    setGithubActionLoading(true);
    setGithubError(null);
    setGithubFeedback(null);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      const githubIdentity = userData.user?.identities?.find(
        (id) => id.provider?.toLowerCase() === "github",
      );
      if (!githubIdentity) {
        setGithubAccount(DEFAULT_DISCONNECTED_GITHUB);
        return;
      }
      const { error } = await supabase.auth.unlinkIdentity(githubIdentity);
      if (error) {
        setGithubError(
          error.message || "No se pudo desvincular la cuenta de GitHub.",
        );
        return;
      }
      setGithubAccount(DEFAULT_DISCONNECTED_GITHUB);
      setGithubFeedback("Cuenta de GitHub desvinculada correctamente.");
      router.refresh();
    } finally {
      setGithubActionLoading(false);
    }
  };

  const handleStorageBackendChange = async (nextBackend: StorageBackend) => {
    setPreferredStorageBackend(nextBackend);
    setSavingAwsRegion(true);
    setAwsRegionFeedback(null);
    setErrorMessage(null);
    try {
      await persistProfilePatch({ preferred_storage_backend: nextBackend });
      setAwsRegionFeedback(
        nextBackend === "cloudflare_r2"
          ? "Motor por defecto guardado: Cloudflare R2 (0 €/GB de tráfico CDN) para nuevos viajes."
          : "Motor por defecto guardado: AWS S3 real (residencia por país · 50 GB/mes + migrable a R2 en 1 clic).",
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo guardar tu motor de almacenamiento.",
      );
    } finally {
      setSavingAwsRegion(false);
    }
  };

  const handleR2JurisdictionChange = async (nextJurisdiction: R2Jurisdiction) => {
    setPreferredR2Jurisdiction(nextJurisdiction);
    setSavingAwsRegion(true);
    setAwsRegionFeedback(null);
    setErrorMessage(null);
    try {
      await persistProfilePatch({
        preferred_r2_jurisdiction: nextJurisdiction,
      });
      setAwsRegionFeedback(
        nextJurisdiction === "eu"
          ? "Jurisdicción Cloudflare R2 guardada: Europa (GDPR)."
          : "Jurisdicción Cloudflare R2 guardada: Global Edge.",
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo guardar tu jurisdicción de Cloudflare R2.",
      );
    } finally {
      setSavingAwsRegion(false);
    }
  };

  const handleAwsRegionChange = async (nextRegion: AwsRegionCode) => {
    setPreferredAwsRegion(nextRegion);
    setSavingAwsRegion(true);
    setAwsRegionFeedback(null);
    setErrorMessage(null);
    try {
      await persistProfilePatch({ preferred_aws_region: nextRegion });
      const spec = getAwsRegionSpec(nextRegion);
      setAwsRegionFeedback(
        `Zona por defecto guardada: ${spec.label}. Todos los viajes nuevos se crearán en ${spec.code}.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo guardar tu zona de AWS.",
      );
    } finally {
      setSavingAwsRegion(false);
    }
  };

  const effectiveAvatarUrl = resolveEffectiveAvatarUrl({
    customAvatarUrl,
    oauthAvatarUrl,
    avatarUrl: initialProfile.avatarUrl,
  });

  const avatarOriginLabel = customAvatarUrl
    ? "Foto personalizada (prioridad sobre Google/GitHub)"
    : oauthAvatarUrl
      ? `Heredada de ${formatProviderName(oauthProvider)}`
      : "Sin foto de perfil";

  const persistProfilePatch = async (patch: Record<string, unknown>) => {
    const supabase = createClient();
    const resolvedDisplayName =
      displayName.trim() || initialProfile.displayName || "Usuario";
    const nowIso = new Date().toISOString();
    const { error } = await supabase.from("profiles").upsert({
      id: initialProfile.id,
      display_name: resolvedDisplayName,
      username: username.trim().toLowerCase() || null,
      updated_at: nowIso,
      ...patch,
    });
    if (error) {
      throw new Error(error.message);
    }

    // Keep public marketplace seller display name and avatar in sync automatically
    const listingSync: Record<string, unknown> = {
      seller_display_name: resolvedDisplayName,
      updated_at: nowIso,
    };
    if ("avatar_url" in patch) {
      listingSync.seller_avatar_url = patch.avatar_url;
    }
    await supabase
      .from("gear_listings")
      .update(listingSync)
      .eq("seller_id", initialProfile.id);

    router.refresh();
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setErrorMessage(null);

    try {
      await persistProfilePatch({
        custom_avatar_url: customAvatarUrl,
        oauth_avatar_url: oauthAvatarUrl,
        oauth_provider: oauthProvider,
        avatar_url: effectiveAvatarUrl,
      });
      setSaved(true);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error al guardar el perfil.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;

    setUploadingAvatar(true);
    setAvatarFeedback(null);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const objectKey = `${initialProfile.id}/avatars/${crypto.randomUUID()}-${safeFileName}`;

      const { error: uploadError } = await supabase.storage
        .from("trip-memories")
        .upload(objectKey, file, {
          cacheControl: "3600",
          contentType: file.type || "image/jpeg",
          upsert: false,
        });

      if (uploadError) {
        setErrorMessage(`No se pudo subir la foto: ${uploadError.message}`);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("trip-memories")
        .getPublicUrl(objectKey);

      const nextCustomUrl = urlData.publicUrl;
      await persistProfilePatch({
        custom_avatar_url: nextCustomUrl,
        oauth_avatar_url: oauthAvatarUrl,
        oauth_provider: oauthProvider,
        avatar_url: nextCustomUrl,
      });

      setCustomAvatarUrl(nextCustomUrl);
      setAvatarFeedback(
        "Foto personalizada guardada. Siempre tendrá prioridad sobre tu foto de Google o GitHub.",
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo actualizar la foto.",
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUseInheritedOAuthAvatar = async () => {
    if (!oauthAvatarUrl) return;
    setUploadingAvatar(true);
    setAvatarFeedback(null);
    setErrorMessage(null);

    try {
      await persistProfilePatch({
        custom_avatar_url: null,
        oauth_avatar_url: oauthAvatarUrl,
        oauth_provider: oauthProvider,
        avatar_url: oauthAvatarUrl,
      });
      setCustomAvatarUrl(null);
      setAvatarFeedback(
        `Usando ahora tu foto heredada de ${formatProviderName(oauthProvider)}.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo cambiar la foto.",
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveInheritedExternalAvatar = async (
    providerName: string,
    url: string,
  ) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    setUploadingAvatar(true);
    setAvatarFeedback(null);
    setErrorMessage(null);

    try {
      const nextEffective = resolveEffectiveAvatarUrl({
        customAvatarUrl,
        oauthAvatarUrl: trimmed,
      });

      await persistProfilePatch({
        custom_avatar_url: customAvatarUrl,
        oauth_avatar_url: trimmed,
        oauth_provider: providerName,
        avatar_url: nextEffective,
      });

      setOauthAvatarUrl(trimmed);
      setOauthProvider(providerName);
      setOauthUrlInput("");
      setShowExternalAvatarInput(false);
      setAvatarFeedback(
        customAvatarUrl
          ? `Foto de ${formatProviderName(providerName)} guardada como respaldo. Tu foto personalizada sigue teniendo prioridad.`
          : `Foto heredada de ${formatProviderName(providerName)} activada.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la foto heredada.",
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveCustomAvatar = async () => {
    setUploadingAvatar(true);
    setAvatarFeedback(null);
    setErrorMessage(null);

    try {
      const fallbackUrl = oauthAvatarUrl ?? null;
      await persistProfilePatch({
        custom_avatar_url: null,
        oauth_avatar_url: oauthAvatarUrl,
        oauth_provider: oauthProvider,
        avatar_url: fallbackUrl,
      });
      setCustomAvatarUrl(null);
      setAvatarFeedback(
        fallbackUrl
          ? `Foto personalizada eliminada. Se muestra tu foto heredada de ${formatProviderName(oauthProvider)}.`
          : "Foto de perfil eliminada.",
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo eliminar la foto.",
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut({ scope: "local" });
    router.push("/");
    router.refresh();
  };

  const activeEscrowCount = initialOrders.filter(
    (o) =>
      o.status === "escrow_funded" ||
      o.status === "shipped" ||
      o.status === "delivered" ||
      o.status === "disputed",
  ).length;

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-10 sm:px-8 sm:pt-14">
      <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
        Cuenta de usuario
      </p>
      <h1 className="mt-2 font-[family-name:var(--font-serif)] text-4xl text-stone-900">
        Tu perfil, equipo y tienda P2P
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        Gestiona tu perfil, apariencia de la interfaz, motor de almacenamiento,
        equipo fotográfico, tienda P2P y flujo Git Pro.
      </p>

      {/* Clean Account Navigation Tabs */}
      <nav
        aria-label="Secciones de tu cuenta"
        className="mt-7 flex flex-wrap gap-1.5 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-1.5 sm:inline-flex sm:rounded-full"
      >
        {(
          [
            { id: "profile", label: "Perfil", Icon: User, badge: 0 },
            { id: "appearance", label: "Apariencia", Icon: Palette, badge: 0 },
            {
              id: "storage",
              label: "Almacenamiento",
              Icon: HardDrive,
              badge: 0,
            },
            {
              id: "gear",
              label: "Mi equipo y tienda",
              Icon: Camera,
              badge: (initialProfile.gearItems ?? []).length,
            },
            {
              id: "orders",
              label: "Pedidos Escrow",
              Icon: ShieldCheck,
              badge: activeEscrowCount,
            },
            {
              id: "addresses",
              label: "Direcciones",
              Icon: MapPin,
              badge: initialAddresses.length,
            },
            {
              id: "git",
              label: "Git Pro",
              Icon: GitBranch,
              badge: initialGitCommits.length,
            },
          ] as const
        ).map(({ id, label, Icon, badge }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTab(id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium transition-colors sm:rounded-full ${
                active
                  ? "hl-p2 shadow-2xs"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
              {badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    active
                      ? "bg-white/20 text-white"
                      : id === "orders"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-stone-200/80 text-stone-700"
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: Profile & Avatar */}
      {activeTab === "profile" && (
        <>
      {/* SECTION 1: Avatar with strict custom > OAuth priority */}
      <section
        aria-labelledby="avatar-heading"
        className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-stone-200 bg-stone-100">
            {effectiveAvatarUrl ? (
              <img
                src={effectiveAvatarUrl}
                alt={displayName || "Foto de perfil"}
                width={96}
                height={96}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-stone-400">
                <User className="h-9 w-9" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2
              id="avatar-heading"
              className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
            >
              Foto de perfil
            </h2>
            <p className="mt-1 text-xs text-stone-500">{avatarOriginLabel}</p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleAvatarFileChange(e)}
                className="sr-only"
                aria-label="Subir foto de perfil desde tu equipo"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-60"
              >
                {uploadingAvatar ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {customAvatarUrl
                    ? "Cambiar foto desde equipo"
                    : "Subir foto desde equipo"}
                </span>
              </button>

              {customAvatarUrl && oauthAvatarUrl && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => void handleUseInheritedOAuthAvatar()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:border-stone-400 hover:text-stone-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Usar foto de {formatProviderName(oauthProvider)}
                  </span>
                </button>
              )}

              {customAvatarUrl && !oauthAvatarUrl && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => void handleRemoveCustomAvatar()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs text-stone-600 hover:border-stone-400 hover:text-stone-900"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quitar foto</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowExternalAvatarInput((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-stone-600 hover:border-stone-400 hover:text-stone-900"
              >
                <span>
                  {oauthAvatarUrl
                    ? `Origen ${formatProviderName(oauthProvider)}`
                    : "Heredar de Google / GitHub"}
                </span>
              </button>
            </div>
          </div>
        </div>

        {showExternalAvatarInput && (
          <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 text-xs text-stone-600">
            <p className="font-medium text-stone-800">
              Herencia de avatar externo (Google, GitHub, etc.)
            </p>
            <p className="mt-1 leading-relaxed text-stone-500">
              Si inicias sesión con Google o GitHub tu foto se hereda
              automáticamente. Si prefieres enlazarla aquí manualmente, pégala
              abajo; si luego subes una foto desde tu equipo,{" "}
              <strong className="font-medium text-stone-800">
                la foto subida desde tu equipo siempre tendrá prioridad
              </strong>
              .
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="url"
                placeholder="https://lh3.googleusercontent.com/... o avatars.githubusercontent.com/..."
                value={oauthUrlInput}
                onChange={(e) => setOauthUrlInput(e.target.value)}
                className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900"
              />
              <button
                type="button"
                disabled={uploadingAvatar || !oauthUrlInput.trim()}
                onClick={() => {
                  const lower = oauthUrlInput.toLowerCase();
                  const inferredProvider = lower.includes("github")
                    ? "github"
                    : lower.includes("google")
                      ? "google"
                      : "externo";
                  void handleSaveInheritedExternalAvatar(
                    inferredProvider,
                    oauthUrlInput,
                  );
                }}
                className="cursor-pointer rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-50"
              >
                Guardar heredada
              </button>
            </div>
          </div>
        )}

        {avatarFeedback && (
          <p className="mt-4 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-stone-700">
            {avatarFeedback}
          </p>
        )}
      </section>

      {/* SECTION 2: Basic Profile Details */}
      <form
        onSubmit={handleSave}
        className="mt-6 space-y-5 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <h2 className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
          Datos personales
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="account-email"
              className="block text-xs font-medium text-stone-700"
            >
              Correo electrónico
            </label>
            <input
              id="account-email"
              type="email"
              value={email}
              disabled
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-100 px-3.5 py-2.5 text-sm text-stone-500"
            />
          </div>

          <div>
            <label
              htmlFor="account-username"
              className="block text-xs font-medium text-stone-700"
            >
              Nombre de usuario (opcional)
            </label>
            <input
              id="account-username"
              type="text"
              minLength={3}
              maxLength={40}
              placeholder="ej. roger"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="account-display-name"
            className="block text-xs font-medium text-stone-700"
          >
            Nombre visible
          </label>
          <input
            id="account-display-name"
            type="text"
            required
            maxLength={120}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
          />
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {errorMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : saved ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : null}
            <span>{saved ? "Cambios guardados" : "Guardar perfil"}</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-stone-300 px-4 py-2 text-sm text-stone-700 transition-colors hover:border-stone-400 hover:bg-stone-100"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </form>

      {/* SECTION 2A: Connected GitHub Account Details */}
      <section
        aria-labelledby="github-account-heading"
        className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--hairline)] bg-[var(--surface-subtle)] text-stone-900">
              <GitHubIcon className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="github-account-heading"
                  className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
                >
                  Cuenta de GitHub
                </h2>
                {githubAccount.connected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    <span>Conectada</span>
                  </span>
                ) : (
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
                    Sin vincular
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                {githubAccount.connected
                  ? "Tu identidad de GitHub está vinculada para iniciar sesión en 1 clic y sincronizar tus galerías."
                  : "Conecta tu cuenta de GitHub para entrar en 1 clic, heredar tu foto de perfil y enlazar tu flujo Git Pro."}
              </p>
            </div>
          </div>

          {!githubAccount.connected ? (
            <button
              type="button"
              disabled={githubActionLoading}
              onClick={() => void handleLinkGithub()}
              className="hl-p1 inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              {githubActionLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <GitHubIcon className="h-3.5 w-3.5" />
              )}
              <span>Conectar con GitHub</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSelectTab("git")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2 text-xs font-medium text-stone-800 transition-colors hover:border-stone-400"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Abrir Git Pro</span>
              </button>
              {githubAccount.canUnlink && (
                <button
                  type="button"
                  disabled={githubActionLoading}
                  onClick={() => void handleUnlinkGithub()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                >
                  {githubActionLoading ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Desvincular</span>
                </button>
              )}
            </div>
          )}
        </div>

        {githubAccount.connected && (
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              {githubAccount.avatarUrl ? (
                <img
                  src={githubAccount.avatarUrl}
                  alt={githubAccount.username ?? "Avatar de GitHub"}
                  width={44}
                  height={44}
                  className="h-11 w-11 rounded-full border border-[var(--hairline)] object-cover"
                />
              ) : (
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)] text-stone-700">
                  <GitHubIcon className="h-5 w-5" />
                </span>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-stone-900">
                    {githubAccount.username
                      ? `@${githubAccount.username}`
                      : githubAccount.fullName || "Cuenta de GitHub"}
                  </p>
                  {githubAccount.profileUrl && (
                    <a
                      href={githubAccount.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 underline decoration-stone-300 underline-offset-4 hover:text-stone-900"
                    >
                      <span>github.com/{githubAccount.username}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-stone-500">
                  {[
                    githubAccount.fullName,
                    githubAccount.email,
                    formatShortDate(githubAccount.connectedAt)
                      ? `Conectada el ${formatShortDate(githubAccount.connectedAt)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>

            {!githubAccount.canUnlink && (
              <span className="text-[11px] text-stone-500">
                Método principal de inicio de sesión
              </span>
            )}
          </div>
        )}

        {githubError && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {githubError}
          </p>
        )}
        {githubFeedback && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900"
          >
            {githubFeedback}
          </p>
        )}
      </section>
        </>
      )}

      {/* TAB 2: Look & Feel — Global Interface Appearance, Mood & Highlight Priorities */}
      {activeTab === "appearance" && (
        <section
          aria-labelledby="appearance-heading"
          className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
                Look &amp; Feel de la aplicación
              </p>
              <h2
                id="appearance-heading"
                className="mt-1 inline-flex items-center gap-2 font-[family-name:var(--font-serif)] text-2xl text-stone-900"
              >
                <Palette
                  className="h-5 w-5 text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>Apariencia, Mood y destacados</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                Combina modo claro, oscuro o sistema con tu paleta de mood
                favorita o déjalo al azar. Estas preferencias solo afectan a tu
                interfaz y mantienen siempre intactas las paletas propias de tus
                galerías y viajes.
              </p>
            </div>
          </div>

          <div className="mt-6">
            <ThemePreferenceControl />
          </div>
        </section>
      )}

      {/* TAB 3: Cloud Storage Engine (AWS S3 vs Cloudflare R2) & Plan Quotas */}
      {activeTab === "storage" && (
        <>
          <section
            aria-labelledby="aws-region-heading"
            className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-stone-500">
                  Infraestructura y residencia de datos
                </p>
                <h2
                  id="aws-region-heading"
                  className="mt-1 inline-flex items-center gap-2 font-[family-name:var(--font-serif)] text-2xl text-stone-900"
                >
                  <Globe2
                    className="h-5 w-5 text-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <span>Motor de almacenamiento por defecto</span>
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">
                  Escoge entre <strong>AWS S3 real</strong> (ideal para galerías
                  privadas o residencia exacta por país con hasta 50 GB/mes de
                  tráfico) o <strong>Cloudflare R2</strong> (tráfico CDN sin
                  costes de egress para tiendas y galerías con gran público).
                  Cualquier viaje en AWS S3 puede migrarse a Cloudflare R2 en 1
                  clic desde tu Dashboard.
                </p>
              </div>
              {savingAwsRegion && (
                <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Guardando...</span>
                </span>
              )}
            </div>

            <div className="mt-5">
              <StorageBackendSelector
                backend={preferredStorageBackend}
                awsRegion={preferredAwsRegion}
                r2Jurisdiction={preferredR2Jurisdiction}
                onBackendChange={(next) =>
                  void handleStorageBackendChange(next)
                }
                onAwsRegionChange={(next) => void handleAwsRegionChange(next)}
                onR2JurisdictionChange={(next) =>
                  void handleR2JurisdictionChange(next)
                }
                capabilities={storageCapabilities}
                disabled={savingAwsRegion}
              />
            </div>

            {awsRegionFeedback && (
              <p
                role="status"
                className="hl-p3 mt-4 rounded-xl px-3.5 py-2 text-xs font-medium"
              >
                {awsRegionFeedback}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--hairline)] pt-4 text-xs">
              <Link
                href="/dashboard#limites"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-2 font-medium text-stone-800 transition-colors hover:border-stone-400"
              >
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gestionar límites y migraciones por viaje</span>
              </Link>
              <Link
                href="/docs/almacenamiento"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-2 font-medium text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-950"
              >
                <span>Ver especificaciones de almacenamiento</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section
            aria-labelledby="premium-account-heading"
            className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-xl">
                <div className="flex items-center gap-2">
                  <h2
                    id="premium-account-heading"
                    className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
                  >
                    Plan y cuotas de almacenamiento
                  </h2>
                  {isPremium ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      <Crown className="h-3 w-3" aria-hidden="true" />
                      <span>Activo</span>
                    </span>
                  ) : (
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-medium text-stone-600">
                      Plan Free
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                  {isPremium
                    ? "Tu plan de almacenamiento ampliado está activo con cuotas extendidas de espacio, retención y ancho de banda sin interrupciones."
                    : "Amplía tus cuotas de almacenamiento, retención y tráfico CDN para proyectos y galerías con mayor volumen."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPremiumModalOpen(true)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition-colors ${
                  isPremium
                    ? "border border-[var(--hairline)] bg-stone-50 text-stone-800 hover:bg-stone-100"
                    : "hl-p1"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isPremium
                    ? "Gestionar plan y cuotas"
                    : "Ampliar plan de almacenamiento"}
                </span>
              </button>
            </div>
          </section>
        </>
      )}

      <PremiumUpgradeModal
        open={premiumModalOpen}
        onClose={() => setPremiumModalOpen(false)}
        subscription={subscription}
        tripsCount={0}
        onSubscriptionChanged={({ subscription: nextSub }) => {
          setSubscription(nextSub);
          router.refresh();
        }}
      />

      {/* TAB 2: Category-Aware Photographic Gear Kit & P2P Marketplace */}
      {activeTab === "gear" && (
        <section
          aria-labelledby="gear-kit-heading"
          className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
        >
          <GearKitMarketplaceManager
            userId={initialProfile.id}
            sellerDisplayName={displayName || initialProfile.displayName}
            sellerAvatarUrl={effectiveAvatarUrl}
            initialGearItems={initialProfile.gearItems ?? []}
          />
        </section>
      )}

      {/* TAB 3: P2P Escrow Orders (Buying & Selling) */}
      {activeTab === "orders" && (
        <section className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8">
          <EscrowOrdersSection
            userId={initialProfile.id}
            initialOrders={initialOrders}
          />
        </section>
      )}

      {/* TAB 4: Shipping Addresses */}
      {activeTab === "addresses" && (
        <section className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8">
          <ShippingAddressesSection
            userId={initialProfile.id}
            initialAddresses={initialAddresses}
          />
        </section>
      )}

      {/* TAB 5: Git Pro Tokens, Walkthrough & Commit History */}
      {activeTab === "git" && (
        <GitProWalkthrough
          initialTokens={initialGitTokens}
          initialCommits={initialGitCommits}
          headlessCliReady={headlessCliReady}
        />
      )}
    </div>
  );
}
