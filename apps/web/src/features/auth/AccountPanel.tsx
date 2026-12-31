"use client";

import {
  DEFAULT_AWS_REGION,
  getAwsRegionSpec,
  isUserPremiumActive,
  resolveEffectiveAvatarUrl,
  type AwsRegionCode,
  type EscrowOrder,
  type GitAccessTokenSummary,
  type GitSyncCommitRecord,
  type ShippingAddress,
  type UserProfile,
  type UserSubscriptionState,
} from "@potoalbum/album-schema";
import {
  Camera,
  Check,
  Crown,
  GitBranch,
  Globe2,
  ImagePlus,
  Loader2,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { AwsRegionSelector } from "@/components/AwsRegionSelector";
import { ThemePreferenceControl } from "@/components/ThemeToggle";
import { GitProWalkthrough } from "@/features/git";
import { EscrowOrdersSection } from "@/features/market/EscrowOrdersSection";
import { GearKitMarketplaceManager } from "@/features/market/GearKitMarketplaceManager";
import { ShippingAddressesSection } from "@/features/market/ShippingAddressesSection";
import { PremiumUpgradeModal } from "@/features/monetization/PremiumUpgradeModal";
import {
  formatProviderName,
  type DetectedOAuthAvatar,
} from "@/lib/supabase/avatar";
import { createClient } from "@/lib/supabase/client";

export type AccountTab = "profile" | "gear" | "orders" | "addresses" | "git";

interface AccountPanelProps {
  email: string;
  initialProfile: UserProfile;
  detectedOAuth: DetectedOAuthAvatar;
  initialAddresses: ShippingAddress[];
  initialOrders: EscrowOrder[];
  initialGitTokens?: GitAccessTokenSummary[];
  initialGitCommits?: GitSyncCommitRecord[];
  headlessCliReady?: boolean;
  initialTab?: AccountTab;
}

export function AccountPanel({
  email,
  initialProfile,
  detectedOAuth,
  initialAddresses,
  initialOrders,
  initialGitTokens = [],
  initialGitCommits = [],
  headlessCliReady = false,
  initialTab = "profile",
}: AccountPanelProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [username, setUsername] = useState(initialProfile.username ?? "");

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
  const [savingAwsRegion, setSavingAwsRegion] = useState(false);
  const [awsRegionFeedback, setAwsRegionFeedback] = useState<string | null>(
    null,
  );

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
        Gestiona tu foto, tu equipo fotográfico, las piezas disponibles para la
        venta con protección Escrow y tus direcciones de envío.
      </p>

      {/* Clean Account Navigation Tabs */}
      <nav
        aria-label="Secciones de tu cuenta"
        className="mt-7 flex flex-wrap gap-1.5 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-1.5 sm:inline-flex sm:rounded-full"
      >
        {(
          [
            { id: "profile", label: "Perfil", Icon: User, badge: 0 },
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
              onClick={() => setActiveTab(id)}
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

      {/* SECTION 2B: Global Interface Appearance (System / Light / Dark) */}
      <section
        aria-labelledby="appearance-heading"
        className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
          <h2
            id="appearance-heading"
            className="font-[family-name:var(--font-serif)] text-2xl text-stone-900"
          >
            Apariencia, Mood y destacados
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Combina modo claro, oscuro o sistema con tu paleta de mood favorita
            o déjalo al azar. Las paletas personalizadas de tus galerías y
            viajes se respetan siempre intactas.
          </p>
        <div className="mt-4">
          <ThemePreferenceControl />
        </div>
      </section>

      {/* SECTION 2C: Preferred AWS S3 Region for New Trips */}
      <section
        aria-labelledby="aws-region-heading"
        className="mt-6 rounded-3xl border border-[var(--hairline)] bg-[var(--surface)] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2
              id="aws-region-heading"
              className="inline-flex items-center gap-2 font-[family-name:var(--font-serif)] text-2xl text-stone-900"
            >
              <Globe2 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              <span>Zona de almacenamiento AWS por defecto</span>
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-stone-500">
              Elige dónde residirán tus nuevos viajes para optimizar velocidad
              de subida, privacidad (GDPR) y tarifa real de AWS S3. Los viajes
              ya creados mantienen su región original para evitar costes de
              transferencia entre regiones.
            </p>
          </div>
          {savingAwsRegion && (
            <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Guardando...</span>
            </span>
          )}
        </div>

        <div className="mt-4">
          <AwsRegionSelector
            value={preferredAwsRegion}
            onChange={(next) => void handleAwsRegionChange(next)}
            disabled={savingAwsRegion}
          />
        </div>

        {awsRegionFeedback && (
          <p
            role="status"
            className="hl-p3 mt-3 rounded-xl px-3.5 py-2 text-xs font-medium"
          >
            {awsRegionFeedback}
          </p>
        )}
      </section>

      {/* SECTION 2D: Premium Sin Anuncios Subscription */}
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
                Plan Premium · Sin anuncios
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
                ? "Google AdSense está desactivado en tu cuenta. Disfrutas de 5 GB por viaje, 50 GB globales en AWS S3 eu-west-1, 365 días de retención y 50 GB de ancho de banda."
                : "Elimina la zona de anuncios Google AdSense del dashboard y multiplica tus límites de 5 MB / 10 días a 5 GB por viaje, 50 GB globales en AWS S3 y 365 días de retención desde €4,08/mes (anual)."}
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
                ? "Gestionar o desactivar Premium"
                : "Activar Premium Sin Anuncios"}
            </span>
          </button>
        </div>
      </section>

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
        </>
      )}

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
