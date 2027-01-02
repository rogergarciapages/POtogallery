"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  defaultDropAnimationSideEffects,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import {
  DEFAULT_GALLERY_LIMIT_BYTES,
  DEFAULT_GALLERY_RETENTION_DAYS,
  DEFAULT_MEDIA_PRESENTATION,
  formatCurrencyCents,
  formatGearLabel,
  parseGearList,
  parseMediaAsset,
  parseMediaPresentation,
  parseNoteContent,
  parseStorageLocation,
  parseTripLayoutConfig,
  resolvePhotoPreset,
  type ExifMetadata,
  type Gallery,
  type GalleryVisibility,
  type GearItem,
  type MarketplaceListing,
  type MediaAsset,
  type MediaPresentation,
  type NoteContent,
  type PhotoAdjustments,
  type PhotoPresetId,
  type Trip,
  type TripLayoutConfig,
} from "@potoalbum/album-schema";
import {
  ArrowLeft,
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Lock,
  Pencil,
  Play,
  Search,
  Share2,
  SlidersHorizontal,
  Tag,
  Type,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { ConnectedPrintShop } from "@/features/galleries/ConnectedPrintShop";
import { GalleryCategoryCard } from "@/features/galleries/GalleryCategoryCard";
import { GalleryPasswordGate } from "@/features/galleries/GalleryPasswordGate";
import { ProtectedMediaLayer } from "@/features/galleries/ProtectedMediaLayer";
import { SlideshowPlayer } from "@/features/galleries/SlideshowPlayer";
import { EditorModal } from "@/features/trips/EditorModal";
import { FullWidthTitle } from "@/features/trips/FullWidthTitle";
import {
  GalleryAdvancedSettings,
  type AdvancedSettingsTab,
} from "@/features/trips/GalleryAdvancedSettings";
import {
  getGalleryGridClass,
  resolveEffectiveTripLayout,
  resolveGalleryAppearance,
} from "@/features/trips/gallery-theme";
import { GradedPhotoView } from "@/features/trips/GradedPhotoView";
import { LayoutEditorPanel } from "@/features/trips/LayoutEditorPanel";
import { MediaFrame } from "@/features/trips/MediaFrame";
import {
  MediaStyleEditor,
  type MediaEditorTab,
} from "@/features/trips/MediaStyleEditor";
import { NoteCard } from "@/features/trips/NoteCard";
import { NoteComposer } from "@/features/trips/NoteComposer";
import { reorderItems } from "@/features/trips/reorder";
import { SelectionBar } from "@/features/trips/SelectionBar";
import { SortableGalleryItem } from "@/features/trips/SortableGalleryItem";
import { TechnicalDetailsModal } from "@/features/trips/TechnicalDetailsModal";
import { createClient } from "@/lib/supabase/client";
import {
  mapMemoryRow,
  mapTripRow,
  type TripMemoryRow,
  type TripRow,
} from "@/lib/supabase/mappers";

const DRAG_DROP_ANIMATION = {
  duration: 240,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: "0.3" } },
  }),
};

interface TripGalleryViewProps {
  initialTrip: Trip;
  initialMemories: MediaAsset[];
  parentGallery: Gallery | null;
  availableGalleries: Gallery[];
  ownerGearKit?: GearItem[];
  liveSaleListings?: MarketplaceListing[];
  isOwner: boolean;
  viewerMode: "owner" | "shared";
}

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function readMediaDimensions(
  file: File,
): Promise<{ width: number; height: number }> {
  const objectUrl = URL.createObjectURL(file);

  if (file.type.startsWith("video/")) {
    return new Promise((resolve) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        const dims = {
          width: video.videoWidth > 0 ? video.videoWidth : 1920,
          height: video.videoHeight > 0 ? video.videoHeight : 1080,
        };
        URL.revokeObjectURL(objectUrl);
        resolve(dims);
      };
      video.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve({ width: 1920, height: 1080 });
      };
      video.src = objectUrl;
    });
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const dims = {
        width: img.naturalWidth > 0 ? img.naturalWidth : 1600,
        height: img.naturalHeight > 0 ? img.naturalHeight : 1200,
      };
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ width: 1600, height: 1200 });
    };
    img.src = objectUrl;
  });
}

function getItemGridLayout(
  layoutConfig: TripLayoutConfig,
  presentation: MediaPresentation,
  index: number,
  asset: MediaAsset,
): { spanClass: string; aspectClass: string } {
  const columns = layoutConfig.columns ?? 3;

  if (presentation.fullWidth) {
    return {
      spanClass: "col-span-full",
      aspectClass: "aspect-[16/9] lg:aspect-[21/10]",
    };
  }

  if (layoutConfig.mode === "bento" && columns >= 2) {
    const span =
      presentation.bentoSpan !== "auto"
        ? presentation.bentoSpan
        : index % 6 === 0
          ? "featured"
          : index % 6 === 2
            ? "tall"
            : index % 6 === 3
              ? "wide"
              : "auto";

    if (span === "featured") {
      return {
        spanClass: "sm:col-span-2 lg:col-span-2 lg:row-span-2",
        aspectClass: "aspect-[4/3] lg:aspect-[5/4]",
      };
    }
    if (span === "wide") {
      return {
        spanClass: "sm:col-span-2 lg:col-span-2",
        aspectClass: "aspect-[16/9]",
      };
    }
    if (span === "tall") {
      return {
        spanClass: "lg:row-span-2",
        aspectClass: "aspect-[3/4]",
      };
    }
    return {
      spanClass: "col-span-1",
      aspectClass: "aspect-[4/3]",
    };
  }

  const isPortraitPhoto =
    asset.mimeType !== "text/markdown" && asset.height > asset.width * 1.05;

  return {
    spanClass: "col-span-1",
    aspectClass: isPortraitPhoto ? "aspect-[3/4]" : "aspect-[4/3]",
  };
}

export function TripGalleryView({
  initialTrip,
  initialMemories,
  parentGallery,
  availableGalleries,
  ownerGearKit = [],
  liveSaleListings = [],
  isOwner,
  viewerMode,
}: TripGalleryViewProps) {
  const router = useRouter();
  const [trip, setTrip] = useState<Trip>(initialTrip);
  const [galleriesState, setGalleriesState] =
    useState<Gallery[]>(availableGalleries);
  const [parentGalleryState, setParentGalleryState] = useState<Gallery | null>(
    parentGallery,
  );
  const [memories, setMemories] = useState<MediaAsset[]>(initialMemories);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  // Compact top bar (basic Mosaico/Bento + "Más opciones avanzadas")
  const [showLayoutBar, setShowLayoutBar] = useState(false);

  // Native <dialog> modals for gallery, individual item editing, notes & technical details
  const [advancedModalTab, setAdvancedModalTab] =
    useState<AdvancedSettingsTab | null>(null);
  const [stylingAssetId, setStylingAssetId] = useState<string | null>(null);
  const [stylingInitialTab, setStylingInitialTab] =
    useState<MediaEditorTab>("presets");
  const [copiedAdjustments, setCopiedAdjustments] =
    useState<PhotoAdjustments | null>(null);
  const [applyingAdjustmentsBatch, setApplyingAdjustmentsBatch] =
    useState(false);
  const [technicalAssetId, setTechnicalAssetId] = useState<string | null>(null);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [editingNoteAssetId, setEditingNoteAssetId] = useState<string | null>(
    null,
  );
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Live @dnd-kit drag-reflow + multi-selection + OS file upload state
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deletingBulk, setDeletingBulk] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const lastSelectedIndexRef = useRef<number | null>(null);

  const canEdit = isOwner && viewerMode === "owner";

  const visibleMemories = useMemo(() => {
    const base = canEdit
      ? memories
      : memories.filter(
          (asset) =>
            (asset.presentation?.privacyLevel ?? "inherit") !==
            "hidden_from_guests",
        );

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((asset) => {
      const haystack = [
        asset.caption ?? "",
        asset.alt,
        asset.locationLabel ?? "",
        asset.exif?.cameraMake ?? "",
        asset.exif?.cameraModel ?? "",
        asset.exif?.lensModel ?? "",
        ...(asset.gearItems ?? []).map((g) => formatGearLabel(g)),
        ...(asset.presentation?.aiTags ?? []),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [canEdit, memories, searchQuery]);

  const handleNativeTripShare = async () => {
    const url = trip.shareToken
      ? `${window.location.origin}/share/${trip.shareToken}`
      : window.location.href;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: trip.title,
          text: trip.summary || `Galería ${trip.title}`,
          url,
        });
        return;
      } catch {
        // User dismissed native share sheet
      }
    }
    await navigator.clipboard.writeText(url);
  };

  const memoryIds = useMemo(
    () => visibleMemories.map((item) => item.id),
    [visibleMemories],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const [savingOrder, setSavingOrder] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [savingTrip, setSavingTrip] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);
  const [savingStyle, setSavingStyle] = useState(false);
  const [applyingTripGear, setApplyingTripGear] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const currentParentGallery: Gallery | null =
    galleriesState.find((g) => g.id === trip.galleryId) ??
    (parentGalleryState && parentGalleryState.id === trip.galleryId
      ? parentGalleryState
      : null);

  const layoutConfig: TripLayoutConfig = resolveEffectiveTripLayout(
    trip,
    currentParentGallery,
  );

  const selectedAsset: MediaAsset | null =
    selectedIndex !== null ? (memories[selectedIndex] ?? null) : null;

  const stylingIndex =
    stylingAssetId !== null
      ? memories.findIndex((item) => item.id === stylingAssetId)
      : -1;
  const stylingAsset: MediaAsset | null =
    stylingIndex >= 0 ? (memories[stylingIndex] ?? null) : null;

  const editingNoteAsset: MediaAsset | null =
    editingNoteAssetId !== null
      ? (memories.find((item) => item.id === editingNoteAssetId) ?? null)
      : null;

  const technicalAsset: MediaAsset | null =
    technicalAssetId !== null
      ? (memories.find((item) => item.id === technicalAssetId) ?? null)
      : null;

  const activeDragIndex =
    activeDragId !== null
      ? memories.findIndex((item) => item.id === activeDragId)
      : -1;
  const activeDragAsset: MediaAsset | null =
    activeDragIndex >= 0 ? (memories[activeDragIndex] ?? null) : null;

  const hasAnySelection = selectedIds.size > 0;

  const openMemory = useCallback((index: number) => {
    setSelectedIndex(index);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const closeMemory = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
  }, []);

  const stepMemory = useCallback(
    (delta: number) => {
      setSelectedIndex((prev) => {
        if (prev === null || memories.length === 0) return prev;
        return (prev + delta + memories.length) % memories.length;
      });
    },
    [memories.length],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setSelectedIndex(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!dialog.open) return;
      const targetTag = (event.target as HTMLElement | null)?.tagName;
      if (targetTag === "INPUT" || targetTag === "TEXTAREA") return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepMemory(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepMemory(-1);
      }
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("keydown", handleKeyDown);

    let cleanupPointerFallback: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (event: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };
      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutside(event);
      };
      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutside(event)) {
          dialog.close();
        }
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupPointerFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("keydown", handleKeyDown);
      cleanupPointerFallback?.();
    };
  }, [stepMemory]);

  const uploadFiles = useCallback(
    async (files: FileList | File[]) => {
      if (!canEdit || !trip.ownerId) return;
      const mediaFiles = Array.from(files).filter(
        (file) =>
          file.type.startsWith("image/") || file.type.startsWith("video/"),
      );
      if (mediaFiles.length === 0) return;

      setUploading(true);
      setFeedbackError(null);

      try {
        const storageLimitBytes =
          trip.storageLimitBytes ?? DEFAULT_GALLERY_LIMIT_BYTES;
        const expiresMs = trip.expiresAt
          ? new Date(trip.expiresAt).getTime()
          : new Date(trip.createdAt).getTime() +
            (trip.retentionDays ?? DEFAULT_GALLERY_RETENTION_DAYS) *
              24 *
              60 *
              60 *
              1000;

        if (Date.now() > expiresMs) {
          setFeedbackError(
            "La duración de este viaje ha expirado. Amplía su retención y escala AWS desde tu Dashboard → Límites.",
          );
          return;
        }

        const supabase = createClient();
        const uploadedAssets: MediaAsset[] = [];

        // Enforce quotas & expiration strictly on the server before uploading any bytes
        const presignResponse = await fetch("/api/media/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tripId: trip.id,
            files: mediaFiles.map((file) => ({
              filename: file.name,
              mimeType: file.type || "image/jpeg",
              bytes: file.size,
            })),
          }),
        });

        const presignPayload = (await presignResponse.json().catch(() => null)) as
          | {
              error?: string;
              uploads?: Array<{
                filename: string;
                objectKey: string;
                uploadMode?: "s3_presigned_put" | "supabase_signed";
                token: string | null;
                signedUrl: string;
                publicUrl: string;
                storageProvider?: "aws" | "cloudflare-r2";
                storageRegion: string;
                storageBucket: string;
              }>;
            }
          | null;

        if (!presignResponse.ok || !presignPayload?.uploads) {
          setFeedbackError(
            presignPayload?.error ??
              "No se pudo autorizar la subida en el servidor. Comprueba tu cuota en Dashboard → Límites.",
          );
          return;
        }

        for (let idx = 0; idx < mediaFiles.length; idx += 1) {
          const file = mediaFiles[idx]!;
          const slot = presignPayload.uploads[idx];
          if (!slot) continue;

          const { width, height } = await readMediaDimensions(file);

          if (slot.uploadMode === "s3_presigned_put") {
            const putResp = await fetch(slot.signedUrl, {
              method: "PUT",
              headers: {
                "Content-Type": file.type || "image/jpeg",
              },
              body: file,
            });
            if (!putResp.ok) {
              setFeedbackError(
                `No se pudo subir ${file.name} al bucket (${putResp.status}).`,
              );
              continue;
            }
          } else if (slot.token) {
            const { error: storageError } = await supabase.storage
              .from(slot.storageBucket)
              .uploadToSignedUrl(slot.objectKey, slot.token, file, {
                cacheControl: "31536000",
                contentType: file.type || "image/jpeg",
              });

            if (storageError) {
              setFeedbackError(
                `No se pudo subir ${file.name}: ${storageError.message}`,
              );
              continue;
            }
          }

          const nowIso = new Date().toISOString();
          const cleanTitle = file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[-_]+/g, " ");

          const storageLocation = parseStorageLocation({
            provider: slot.storageProvider ?? "aws",
            bucket: slot.storageBucket,
            region: slot.storageRegion || trip.awsRegion || "eu-west-1",
            objectKey: slot.objectKey,
            storageClass: "standard",
            bytes: file.size,
            traceId: `srv-${trip.id.slice(0, 8)}`,
            recordedAt: nowIso,
          });

          const { data: insertedRow, error: dbError } = await supabase
            .from("trip_memories")
            .insert({
              trip_id: trip.id,
              owner_id: trip.ownerId,
              filename: file.name,
              mime_type: file.type || "image/jpeg",
              width,
              height,
              bytes: file.size,
              alt: cleanTitle || "Recuerdo del viaje",
              caption: cleanTitle || null,
              captured_at: new Date(
                file.lastModified || Date.now(),
              ).toISOString(),
              preview_url: slot.publicUrl,
              visibility: trip.visibility ?? "private",
              storage_location: storageLocation,
              exif: { gpsRedacted: true },
              presentation: DEFAULT_MEDIA_PRESENTATION,
            })
            .select("*")
            .single();

          if (dbError) {
            setFeedbackError(dbError.message);
            continue;
          }

          const asset = parseMediaAsset(
            mapMemoryRow(insertedRow as TripMemoryRow),
          );
          uploadedAssets.push(asset);
        }

        if (uploadedAssets.length > 0) {
          setMemories((prev) => [...uploadedAssets, ...prev]);

          const firstImage = uploadedAssets.find((a) =>
            a.mimeType.startsWith("image/"),
          );
          if (!trip.coverUrl && firstImage) {
            const coverUrl = firstImage.previewUrl;
            await supabase
              .from("trips")
              .update({
                cover_url: coverUrl,
                updated_at: new Date().toISOString(),
              })
              .eq("id", trip.id);
            setTrip((current) => ({ ...current, coverUrl }));
          }
          router.refresh();
        }
      } finally {
        setUploading(false);
      }
    },
    [
      canEdit,
      router,
      trip.awsRegion,
      trip.coverUrl,
      trip.createdAt,
      trip.expiresAt,
      trip.id,
      trip.ownerId,
      trip.retentionDays,
      trip.storageLimitBytes,
      trip.visibility,
    ],
  );

  const handleLayoutConfigChange = async (nextConfig: TripLayoutConfig) => {
    if (!canEdit) return;
    const validated = parseTripLayoutConfig(nextConfig);
    const inheritsParent = Boolean(
      currentParentGallery && trip.inheritGalleryStyle !== false,
    );

    setTrip((current) => ({ ...current, layoutConfig: validated }));
    if (inheritsParent && currentParentGallery) {
      setGalleriesState((prev) =>
        prev.map((g) =>
          g.id === currentParentGallery.id
            ? { ...g, layoutConfig: validated }
            : g,
        ),
      );
      setParentGalleryState((curr) =>
        curr && curr.id === currentParentGallery.id
          ? { ...curr, layoutConfig: validated }
          : curr,
      );
    }

    setSavingLayout(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const nowIso = new Date().toISOString();

      if (inheritsParent && currentParentGallery) {
        const { error: galleryError } = await supabase
          .from("galleries")
          .update({
            layout_config: validated,
            updated_at: nowIso,
          })
          .eq("id", currentParentGallery.id);

        if (galleryError) {
          setFeedbackError(galleryError.message);
          return;
        }

        const { error: tripsError } = await supabase
          .from("trips")
          .update({
            layout_config: validated,
            updated_at: nowIso,
          })
          .eq("gallery_id", currentParentGallery.id)
          .eq("inherit_gallery_style", true);

        if (tripsError) {
          setFeedbackError(tripsError.message);
        }
      } else {
        const { error } = await supabase
          .from("trips")
          .update({
            layout_config: validated,
            updated_at: nowIso,
          })
          .eq("id", trip.id);

        if (error) {
          setFeedbackError(error.message);
        }
      }
    } finally {
      setSavingLayout(false);
    }
  };

  const handleToggleInheritGalleryStyle = async (inherit: boolean) => {
    if (!canEdit) return;
    const syncedLayout =
      inherit && currentParentGallery?.layoutConfig
        ? parseTripLayoutConfig(currentParentGallery.layoutConfig)
        : parseTripLayoutConfig(layoutConfig);

    setTrip((current) => ({
      ...current,
      inheritGalleryStyle: inherit,
      layoutConfig: syncedLayout,
    }));
    setSavingLayout(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("trips")
        .update({
          inherit_gallery_style: inherit,
          layout_config: syncedLayout,
          updated_at: new Date().toISOString(),
        })
        .eq("id", trip.id);

      if (error) {
        setFeedbackError(error.message);
      }
    } finally {
      setSavingLayout(false);
    }
  };

  const handleUploadTripCover = async (file: File) => {
    if (!canEdit || !trip.ownerId || !file.type.startsWith("image/")) return;
    setUploadingCover(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const objectKey = `${trip.ownerId}/covers/${crypto.randomUUID()}-${safeFileName}`;

      const { error: uploadError } = await supabase.storage
        .from("trip-memories")
        .upload(objectKey, file, {
          cacheControl: "3600",
          contentType: file.type || "image/jpeg",
          upsert: false,
        });

      if (uploadError) {
        setFeedbackError(`No se pudo subir la portada: ${uploadError.message}`);
        return;
      }

      const { data: urlData } = supabase.storage
        .from("trip-memories")
        .getPublicUrl(objectKey);

      const { error: dbError } = await supabase
        .from("trips")
        .update({
          cover_url: urlData.publicUrl,
          updated_at: new Date().toISOString(),
        })
        .eq("id", trip.id);

      if (dbError) {
        setFeedbackError(dbError.message);
        return;
      }

      setTrip((current) => ({ ...current, coverUrl: urlData.publicUrl }));
      router.refresh();
    } finally {
      setUploadingCover(false);
    }
  };

  const handleClearTripCover = async () => {
    if (!canEdit) return;
    setUploadingCover(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("trips")
        .update({
          cover_url: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", trip.id);

      if (error) {
        setFeedbackError(error.message);
        return;
      }

      setTrip((current) => ({ ...current, coverUrl: undefined }));
      router.refresh();
    } finally {
      setUploadingCover(false);
    }
  };

  const handleMediaPresentationChange = async (
    assetId: string,
    nextPresentation: MediaPresentation,
  ) => {
    if (!canEdit) return;
    const validated = parseMediaPresentation(nextPresentation);
    setMemories((prev) =>
      prev.map((item) =>
        item.id === assetId ? { ...item, presentation: validated } : item,
      ),
    );
    setSavingStyle(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("trip_memories")
        .update({ presentation: validated })
        .eq("id", assetId);

      if (error) {
        setFeedbackError(error.message);
      }
    } finally {
      setSavingStyle(false);
    }
  };

  const handleApplyAdjustmentsToAssets = async (
    target: "all" | Set<string>,
    sourceAdjustments: PhotoAdjustments,
  ) => {
    if (!canEdit) return;
    const targets = memories.filter(
      (item) =>
        item.mimeType.startsWith("image/") &&
        (target === "all" || target.has(item.id)),
    );
    if (targets.length === 0) return;

    const updatesById = new Map<string, MediaPresentation>();
    for (const item of targets) {
      const currentPres = item.presentation ?? DEFAULT_MEDIA_PRESENTATION;
      const currentAdj = currentPres.adjustments;
      const merged = parseMediaPresentation({
        ...currentPres,
        adjustments: {
          ...sourceAdjustments,
          // Always preserve each photo's own geometry/crop
          rotation: currentAdj?.rotation ?? 0,
          flipH: currentAdj?.flipH ?? false,
          flipV: currentAdj?.flipV ?? false,
          aspectCrop: currentAdj?.aspectCrop ?? "free",
        },
      });
      updatesById.set(item.id, merged);
    }

    setMemories((prev) =>
      prev.map((item) => {
        const nextPres = updatesById.get(item.id);
        return nextPres ? { ...item, presentation: nextPres } : item;
      }),
    );

    setApplyingAdjustmentsBatch(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const results = await Promise.all(
        Array.from(updatesById.entries()).map(([id, presentation]) =>
          supabase
            .from("trip_memories")
            .update({ presentation })
            .eq("id", id),
        ),
      );
      const firstError = results.find((res) => res.error)?.error;
      if (firstError) {
        setFeedbackError(firstError.message);
      }
    } finally {
      setApplyingAdjustmentsBatch(false);
    }
  };

  const handleApplyPresetToSelected = async (presetId: PhotoPresetId) => {
    if (selectedIds.size === 0) return;
    const presetAdjustments = resolvePhotoPreset(presetId);
    await handleApplyAdjustmentsToAssets(selectedIds, presetAdjustments);
  };

  const handleMediaExifChange = async (
    assetId: string,
    nextExif: ExifMetadata,
  ) => {
    if (!canEdit) return;
    setMemories((prev) =>
      prev.map((item) =>
        item.id === assetId ? { ...item, exif: nextExif } : item,
      ),
    );
    setSavingStyle(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("trip_memories")
        .update({ exif: nextExif })
        .eq("id", assetId);

      if (error) {
        setFeedbackError(error.message);
      }
    } finally {
      setSavingStyle(false);
    }
  };

  const handleMediaGearChange = async (
    assetId: string,
    nextGear: GearItem[],
  ) => {
    if (!canEdit) return;
    const validated = parseGearList(nextGear);
    setMemories((prev) =>
      prev.map((item) =>
        item.id === assetId ? { ...item, gearItems: validated } : item,
      ),
    );
    setSavingStyle(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("trip_memories")
        .update({ gear_items: validated })
        .eq("id", assetId);

      if (error) {
        setFeedbackError(error.message);
      }
    } finally {
      setSavingStyle(false);
    }
  };

  const handleApplyGearToTrip = async (
    chosenGear: GearItem[],
    mode: "merge" | "replace",
  ) => {
    if (!canEdit) return;
    const validatedChosen = parseGearList(chosenGear);
    const visualMemories = memories.filter(
      (item) => item.mimeType !== "text/markdown",
    );
    if (visualMemories.length === 0) return;

    const chosenCamera = validatedChosen.find(
      (item) => item.category === "camera",
    );

    const updatesById = new Map<
      string,
      { gearItems: GearItem[]; exif?: ExifMetadata }
    >();

    for (const item of visualMemories) {
      let nextGear: GearItem[];
      if (mode === "replace") {
        nextGear = validatedChosen;
      } else {
        const mergedMap = new Map<string, GearItem>();
        for (const existing of item.gearItems ?? []) {
          mergedMap.set(existing.id, existing);
        }
        for (const added of validatedChosen) {
          mergedMap.set(added.id, added);
        }
        nextGear = Array.from(mergedMap.values());
      }

      let nextExif = item.exif;
      if (chosenCamera && !item.exif?.cameraMake && !item.exif?.cameraModel) {
        nextExif = {
          ...item.exif,
          cameraMake: chosenCamera.brand || undefined,
          cameraModel: chosenCamera.name,
          gpsRedacted: item.exif?.gpsRedacted ?? true,
        };
      }

      updatesById.set(item.id, { gearItems: nextGear, exif: nextExif });
    }

    setMemories((prev) =>
      prev.map((item) => {
        const update = updatesById.get(item.id);
        return update
          ? { ...item, gearItems: update.gearItems, exif: update.exif }
          : item;
      }),
    );

    setApplyingTripGear(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const results = await Promise.all(
        Array.from(updatesById.entries()).map(([id, payload]) =>
          supabase
            .from("trip_memories")
            .update({
              gear_items: payload.gearItems,
              ...(payload.exif ? { exif: payload.exif } : {}),
            })
            .eq("id", id),
        ),
      );
      const failed = results.find((res) => res.error);
      if (failed?.error) {
        setFeedbackError(failed.error.message);
      }
    } finally {
      setApplyingTripGear(false);
    }
  };

  const handleSaveNote = async (note: NoteContent, caption: string) => {
    if (!canEdit || !trip.ownerId) return;
    setSavingNote(true);
    setFeedbackError(null);

    try {
      const validatedNote = parseNoteContent(note);
      const bytes = new TextEncoder().encode(validatedNote.body).length;
      const firstLine =
        validatedNote.body
          .split("\n")
          .map((line) => line.replace(/^#{1,3}\s+|^[-*]\s+/, "").trim())
          .find((line) => line.length > 0) ?? "Nota de viaje";
      const altText = firstLine.slice(0, 120);
      const supabase = createClient();

      if (editingNoteAssetId) {
        const existingAsset = memories.find((m) => m.id === editingNoteAssetId);
        const nextPresentation = {
          ...(existingAsset?.presentation ?? DEFAULT_MEDIA_PRESENTATION),
          fullWidth: validatedNote.fullWidth ?? false,
        };
        const { data, error } = await supabase
          .from("trip_memories")
          .update({
            alt: altText,
            caption: caption || null,
            bytes,
            presentation: nextPresentation,
            note_content: validatedNote,
          })
          .eq("id", editingNoteAssetId)
          .select("*")
          .single();

        if (error) {
          setFeedbackError(error.message);
          return;
        }

        const updated = parseMediaAsset(mapMemoryRow(data as TripMemoryRow));
        setMemories((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setEditingNoteAssetId(null);
        setNoteModalOpen(false);
        router.refresh();
        return;
      }

      const nowIso = new Date().toISOString();
      const noteSlugId = crypto.randomUUID();
      const storageLocation = parseStorageLocation({
        provider: "aws",
        bucket: "postgres-trip-memories",
        region: "eu-west-1",
        objectKey: `${trip.ownerId}/${trip.id}/note-${noteSlugId}.md`,
        storageClass: "standard",
        bytes,
        traceId: `note-${trip.id.slice(0, 8)}`,
        recordedAt: nowIso,
      });

      const { data, error } = await supabase
        .from("trip_memories")
        .insert({
          trip_id: trip.id,
          owner_id: trip.ownerId,
          filename: `nota-${noteSlugId.slice(0, 6)}.md`,
          mime_type: "text/markdown",
          width: 1600,
          height: 1200,
          bytes,
          alt: altText,
          caption: caption || null,
          captured_at: nowIso,
          preview_url: `note://${noteSlugId}`,
          visibility: trip.visibility ?? "private",
          storage_location: storageLocation,
          presentation: {
            ...DEFAULT_MEDIA_PRESENTATION,
            fullWidth: validatedNote.fullWidth ?? false,
          },
          note_content: validatedNote,
        })
        .select("*")
        .single();

      if (error) {
        setFeedbackError(error.message);
        return;
      }

      const created = parseMediaAsset(mapMemoryRow(data as TripMemoryRow));
      setMemories((prev) => [created, ...prev]);
      setNoteModalOpen(false);
      router.refresh();
    } finally {
      setSavingNote(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      void uploadFiles(event.target.files);
      event.target.value = "";
    }
  };

  const handleSaveTripDetails = async (updates: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    summary: string;
    galleryId: string;
  }) => {
    if (!canEdit) return;
    setSavingTrip(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const nextGallery = updates.galleryId
        ? (galleriesState.find((g) => g.id === updates.galleryId) ?? null)
        : null;
      const shouldSyncInheritedLayout =
        Boolean(nextGallery?.layoutConfig) &&
        trip.inheritGalleryStyle !== false &&
        updates.galleryId !== (trip.galleryId ?? "");

      const updatePayload: Record<string, unknown> = {
        title: updates.title.trim(),
        destination: updates.destination.trim() || null,
        start_date: updates.startDate,
        end_date: updates.endDate || null,
        summary: updates.summary.trim() || null,
        gallery_id: updates.galleryId || null,
        updated_at: new Date().toISOString(),
      };
      if (shouldSyncInheritedLayout && nextGallery?.layoutConfig) {
        updatePayload.layout_config = nextGallery.layoutConfig;
      }

      const { data, error } = await supabase
        .from("trips")
        .update(updatePayload)
        .eq("id", trip.id)
        .select("*")
        .single();

      if (error) {
        setFeedbackError(error.message);
        return;
      }

      setTrip(mapTripRow(data as TripRow));
      setAdvancedModalTab(null);
      router.refresh();
    } finally {
      setSavingTrip(false);
    }
  };

  const handleVisibilityChange = async (nextVisibility: GalleryVisibility) => {
    if (!canEdit) return;
    setSavingTrip(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("trips")
        .update({
          visibility: nextVisibility,
          updated_at: new Date().toISOString(),
        })
        .eq("id", trip.id)
        .select("*")
        .single();

      if (error) {
        setFeedbackError(error.message);
        return;
      }

      setTrip(mapTripRow(data as TripRow));
      router.refresh();
    } finally {
      setSavingTrip(false);
    }
  };

  const handleUpdatePhotoMetadata = async (
    assetId: string,
    updates: { caption: string; locationLabel: string },
  ) => {
    if (!canEdit) return;
    setSavingStyle(true);
    setFeedbackError(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("trip_memories")
        .update({
          caption: updates.caption || null,
          location_label: updates.locationLabel || null,
        })
        .eq("id", assetId)
        .select("*")
        .single();

      if (error) {
        setFeedbackError(error.message);
        return;
      }

      const updated = mapMemoryRow(data as TripMemoryRow);
      setMemories((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      router.refresh();
    } finally {
      setSavingStyle(false);
    }
  };

  const handleDeletePhoto = async (asset: MediaAsset) => {
    if (!canEdit) return;
    setSavingStyle(true);
    setFeedbackError(null);
    try {
      const res = await fetch("/api/media/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, assetIds: [asset.id] }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setFeedbackError(errData?.error ?? "No se pudo eliminar el elemento.");
        return;
      }
      setMemories((prev) => prev.filter((item) => item.id !== asset.id));
      if (stylingAssetId === asset.id) setStylingAssetId(null);
      closeMemory();
      router.refresh();
    } finally {
      setSavingStyle(false);
    }
  };

  const persistOrder = useCallback(
    async (ordered: MediaAsset[]) => {
      if (!canEdit) return;
      setSavingOrder(true);
      setFeedbackError(null);

      try {
        const supabase = createClient();
        const results = await Promise.all(
          ordered.map((item, idx) =>
            supabase
              .from("trip_memories")
              .update({ sort_order: idx })
              .eq("id", item.id),
          ),
        );
        const failed = results.find((res) => res.error);
        if (failed?.error) {
          setFeedbackError(
            `No se pudo guardar el nuevo orden: ${failed.error.message}`,
          );
        }
      } finally {
        setSavingOrder(false);
      }
    },
    [canEdit],
  );

  const handleDndStart = (event: DragStartEvent) => {
    if (!canEdit) return;
    setActiveDragId(String(event.active.id));
  };

  const handleDndEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);

    if (!over || active.id === over.id) return;
    const oldIndex = memories.findIndex((item) => item.id === active.id);
    const newIndex = memories.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;

    const reordered = reorderItems(memories, oldIndex, newIndex);
    setMemories(reordered);
    void persistOrder(reordered);
  };

  const handleDndCancel = () => {
    setActiveDragId(null);
  };

  const toggleSelectAsset = useCallback(
    (assetId: string, index: number, shiftKey: boolean) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (shiftKey && lastSelectedIndexRef.current !== null) {
          const start = Math.min(lastSelectedIndexRef.current, index);
          const end = Math.max(lastSelectedIndexRef.current, index);
          for (let i = start; i <= end; i += 1) {
            const target = memories[i];
            if (target) next.add(target.id);
          }
        } else if (next.has(assetId)) {
          next.delete(assetId);
        } else {
          next.add(assetId);
        }
        return next;
      });
      lastSelectedIndexRef.current = index;
    },
    [memories],
  );

  const handleDeleteSelected = async () => {
    if (!canEdit || selectedIds.size === 0) return;
    setDeletingBulk(true);
    setFeedbackError(null);

    try {
      const idsToDelete = Array.from(selectedIds);
      const res = await fetch("/api/media/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tripId: trip.id, assetIds: idsToDelete }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setFeedbackError(
          errData?.error ?? "No se pudieron eliminar los elementos seleccionados.",
        );
        return;
      }

      setMemories((prev) => prev.filter((item) => !selectedIds.has(item.id)));
      setSelectedIds(new Set());
      lastSelectedIndexRef.current = null;
      if (stylingAssetId && selectedIds.has(stylingAssetId)) {
        setStylingAssetId(null);
      }
      router.refresh();
    } finally {
      setDeletingBulk(false);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!canEdit) return;
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    if (!isDraggingFiles) setIsDraggingFiles(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!canEdit) return;
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDraggingFiles(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!canEdit) return;
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setIsDraggingFiles(false);
    if (event.dataTransfer.files?.length) {
      void uploadFiles(event.dataTransfer.files);
    }
  };

  const currentGalleryName = currentParentGallery?.title ?? null;

  const appearance = resolveGalleryAppearance(layoutConfig);
  const gridContainerClass = getGalleryGridClass(layoutConfig);

  const saleListingsById = useMemo(
    () => new Map(liveSaleListings.map((l) => [l.id, l])),
    [liveSaleListings],
  );

  const tripUniqueGear = useMemo(() => {
    const map = new Map<string, GearItem>();
    for (const mem of memories) {
      for (const item of mem.gearItems ?? []) {
        if (!map.has(item.id)) map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  }, [memories]);

  const headerButtonClass = appearance.isDark
    ? "border-white/20 bg-white/10 text-stone-100 hover:border-white/40 hover:bg-white/20"
    : "border-black/15 bg-white/85 text-stone-700 hover:border-black/35 hover:text-stone-950";
  const headerPrimaryButtonClass = appearance.isDark
    ? "bg-stone-100 text-stone-950 hover:bg-white"
    : "bg-stone-900 text-stone-50 hover:bg-stone-800";
  const sharedAuthorAvatar =
    liveSaleListings.find((l) => l.sellerAvatarUrl)?.sellerAvatarUrl ?? null;
  const authorInitials = (trip.authorLabel || "P")
    .trim()
    .slice(0, 1)
    .toUpperCase();

  return (
    <GalleryPasswordGate
      galleryId={currentParentGallery?.id ?? trip.id}
      title={currentParentGallery?.title ?? trip.title}
      protection={currentParentGallery?.protectionConfig}
      whiteLabel={currentParentGallery?.whiteLabelConfig}
      bypass={canEdit}
    >
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{ backgroundColor: appearance.bgHex }}
      className={`min-h-dvh transition-colors duration-300 ${appearance.textPrimaryClass}`}
    >
      {/* Top quiet header */}
      <header
        data-preserve-palette="true"
        style={{
          backgroundColor: `${appearance.bgHex}e6`,
          colorScheme: appearance.isDark ? "dark" : "light",
        }}
        className={`sticky top-0 z-20 border-b backdrop-blur-md transition-colors duration-300 ${appearance.headerBorderClass}`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            {canEdit ? (
              <Link
                href="/dashboard"
                className={`inline-flex items-center gap-1.5 text-sm transition-colors ${
                  appearance.isDark
                    ? "text-stone-400 hover:text-stone-100"
                    : "text-stone-500 hover:text-stone-900"
                }`}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Dashboard</span>
              </Link>
            ) : (
              <Link
                href="/"
                className={`font-[family-name:var(--font-serif)] text-2xl ${appearance.textPrimaryClass}`}
              >
                gitphoto
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {canEdit ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingNoteAssetId(null);
                    setNoteModalOpen(true);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${headerButtonClass}`}
                >
                  <Type className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nota</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLayoutBar((v) => !v)}
                  aria-pressed={showLayoutBar}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                    showLayoutBar
                      ? appearance.isDark
                        ? "border-stone-100 bg-stone-100 text-stone-950"
                        : "border-stone-900 bg-stone-900 text-stone-50"
                      : headerButtonClass
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Layout</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAdvancedModalTab("details")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${headerButtonClass}`}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Editar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAdvancedModalTab("share")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${headerButtonClass}`}
                >
                  {trip.visibility === "private" ? (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {trip.visibility === "private"
                      ? "Privado"
                      : trip.visibility === "public"
                        ? "Público"
                        : "Compartido"}
                  </span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label="Añadir fotos o vídeos al viaje"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors disabled:opacity-60 sm:text-sm ${headerPrimaryButtonClass}`}
                >
                  {uploading ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{uploading ? "Subiendo..." : "Añadir"}</span>
                </button>
              </>
            ) : (
              <div
                style={{ color: appearance.textColorHex }}
                className="flex flex-wrap items-center gap-2 text-xs"
              >
                {visibleMemories.some((m) => m.mimeType.startsWith("image/")) && (
                  <button
                    type="button"
                    onClick={() => setSlideshowOpen(true)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${headerButtonClass}`}
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>Slideshow</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSearchOpen((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${headerButtonClass}`}
                >
                  <Search className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Buscar</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleNativeTripShare()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${headerButtonClass}`}
                >
                  <Share2 className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Compartir</span>
                </button>
                <span className="inline-flex items-center gap-2">
                  {sharedAuthorAvatar ? (
                    <img
                      src={sharedAuthorAvatar}
                      alt={trip.authorLabel ?? "Autor"}
                      className="h-6 w-6 rounded-full border border-black/10 object-cover"
                    />
                  ) : (
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold ${appearance.badgeClass}`}
                    >
                      {authorInitials}
                    </span>
                  )}
                  <span className="opacity-85">
                    {trip.authorLabel
                      ? `Por ${trip.authorLabel}`
                      : "Galería compartida"}
                  </span>
                </span>
                {isOwner && viewerMode === "shared" && (
                  <Link
                    href={`/trips/${trip.id}`}
                    className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${headerPrimaryButtonClass}`}
                  >
                    Volver a edición
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main
        data-preserve-palette="true"
        style={{ colorScheme: appearance.isDark ? "dark" : "light" }}
        className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 sm:pt-14"
      >
        {/* Compact basic layout bar ONLY (Mosaico / Bento + Más opciones avanzadas modal trigger) */}
        {canEdit && showLayoutBar && (
          <LayoutEditorPanel
            layoutConfig={layoutConfig}
            saving={savingLayout}
            onChangeMode={(mode) =>
              void handleLayoutConfigChange({ ...layoutConfig, mode })
            }
            onOpenAdvanced={() => setAdvancedModalTab("layout")}
            onClose={() => setShowLayoutBar(false)}
          />
        )}

        {feedbackError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
          >
            <span>{feedbackError}</span>
            {feedbackError.includes("Dashboard") && (
              <Link
                href="/dashboard#limites"
                className="shrink-0 rounded-full bg-red-700 px-3 py-1 font-medium text-white hover:bg-red-800"
              >
                Ampliar límites ahora
              </Link>
            )}
          </div>
        )}

        {/* Editorial Trip Header */}
        <section
          aria-labelledby="trip-heading"
          className={`mb-10 ${
            appearance.titleFullWidth && trip.title.trim().length >= 5
              ? "w-full"
              : "max-w-5xl"
          }`}
        >
          <p
            style={{ color: appearance.textColorHex, opacity: 0.78 }}
            className="text-xs uppercase tracking-[0.18em]"
          >
            {currentGalleryName ? `${currentGalleryName} · ` : ""}
            {trip.destination ? `${trip.destination} · ` : ""}
            {trip.startDate}
            {trip.endDate ? ` — ${trip.endDate}` : ""}
          </p>
          <div className="mt-2">
            <FullWidthTitle
              id="trip-heading"
              as="h1"
              text={trip.title}
              fullWidth={appearance.titleFullWidth}
              minFontPx={22}
              maxFontPx={280}
              style={appearance.pageTitleStyle}
              className={`break-words ${appearance.pageTitleClass}`}
            />
          </div>
          {trip.summary && (
            <p
              style={appearance.pageDescStyle}
              className={`mt-3 max-w-2xl leading-relaxed ${appearance.pageDescClass}`}
            >
              {trip.summary}
            </p>
          )}

          {/* Optional editorial bar showing gear used in this gallery (with buy links for items on sale) */}
          {(layoutConfig.showTripGearBar ?? false) &&
            tripUniqueGear.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span
                  style={{ color: appearance.textColorHex, opacity: 0.72 }}
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em]"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Equipo del viaje</span>
                </span>
                {tripUniqueGear.map((item) => {
                  const liveListing = saleListingsById.get(item.id);
                  const isForSale = Boolean(
                    liveListing?.forSale || item.sale?.forSale,
                  );
                  const priceCents =
                    liveListing?.priceCents ?? item.sale?.priceCents;
                  const currency =
                    liveListing?.currency ?? item.sale?.currency ?? "EUR";
                  const status = liveListing?.status ?? item.sale?.status;

                  if (isForSale && priceCents) {
                    return (
                      <Link
                        key={item.id}
                        href={`/market/${item.id}`}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                          appearance.isDark
                            ? "border-white/30 bg-white/15 text-white hover:bg-white hover:text-stone-950"
                            : "border-stone-900 bg-stone-900 text-stone-50 hover:bg-stone-800"
                        }`}
                      >
                        <Tag className="h-3 w-3" aria-hidden="true" />
                        <span>{formatGearLabel(item)}</span>
                        <span className="opacity-80">
                          ·{" "}
                          {status === "sold"
                            ? "Vendido"
                            : status === "reserved"
                              ? "Reservado"
                              : `${formatCurrencyCents(priceCents, currency)} · Comprar`}
                        </span>
                      </Link>
                    );
                  }

                  return (
                    <span
                      key={item.id}
                      style={{ color: appearance.textColorHex }}
                      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs ${
                        appearance.isDark
                          ? "border-white/15 bg-white/5"
                          : "border-black/10 bg-black/[0.04]"
                      }`}
                    >
                      {formatGearLabel(item)}
                    </span>
                  );
                })}
              </div>
            )}
        </section>

        {/* Parent gallery category card + active Marketing Automation & Connected Print Shop */}
        {currentParentGallery && (
          <div className="mb-8 space-y-4">
            <GalleryCategoryCard
              category={currentParentGallery.category ?? "trip"}
              meta={currentParentGallery.categoryMeta}
              galleryTitle={currentParentGallery.title}
              isDarkCanvas={appearance.isDark}
            />
            <ConnectedPrintShop
              galleryTitle={currentParentGallery.title}
              categoryMeta={currentParentGallery.categoryMeta}
              campaigns={currentParentGallery.marketingCampaigns}
              isDarkCanvas={appearance.isDark}
              samplePhotoTitle={trip.title}
            />
          </div>
        )}

        {/* Owner quick Slideshow + AI Gallery Search bar */}
        {(canEdit || searchOpen) && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {canEdit &&
                visibleMemories.some((m) => m.mimeType.startsWith("image/")) && (
                  <button
                    type="button"
                    onClick={() => setSlideshowOpen(true)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${headerButtonClass}`}
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>Slideshow</span>
                  </button>
                )}
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setSearchOpen((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${headerButtonClass}`}
                >
                  <Search className="h-3 w-3" aria-hidden="true" />
                  <span>{searchOpen ? "Ocultar búsqueda" : "AI Search"}</span>
                </button>
              )}
            </div>

            {searchOpen && (
              <div className="flex w-full max-w-md items-center gap-2 rounded-full border border-black/15 bg-white/90 px-3.5 py-1.5 text-xs text-stone-900 shadow-xs">
                <Search className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por lugar, cámara, lente, etiquetas AI o título..."
                  className="w-full bg-transparent text-xs text-stone-900 outline-none placeholder:text-stone-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Limpiar búsqueda"
                    className="cursor-pointer text-stone-400 hover:text-stone-900"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {isDraggingFiles && canEdit && (
          <div
            aria-live="polite"
            className="mb-8 rounded-2xl border border-dashed border-stone-400 bg-stone-100/70 px-6 py-8 text-center text-sm text-stone-700"
          >
            Suelta tus fotos o vídeos aquí para subirlos a este viaje.
          </div>
        )}

        {/* Gallery grid (Mosaic or Bento) */}
        {memories.length === 0 ? (
          <section className="rounded-3xl border border-dashed border-stone-300 bg-white/60 px-6 py-16 text-center">
            <p className="font-[family-name:var(--font-serif)] text-2xl text-stone-900">
              {canEdit
                ? "Tu viaje está listo para recibir recuerdos"
                : "Este viaje aún no tiene fotografías"}
            </p>
            {canEdit && (
              <>
                <p className="mx-auto mt-2 max-w-md text-sm text-stone-600">
                  Arrastra fotos o vídeos aquí, o pulsa el botón para subirlos
                  desde tu móvil u ordenador.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 hover:bg-stone-800"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  <span>Subir primeras fotos o vídeos</span>
                </button>
              </>
            )}
          </section>
        ) : (
          <section
            aria-label="Galería del viaje"
            className={hasAnySelection ? "pb-24" : ""}
          >
            {canEdit && savingOrder && (
              <div
                aria-live="polite"
                className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1 text-xs text-stone-600"
              >
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                <span>Guardando orden…</span>
              </div>
            )}

            <DndContext
              id={`trip-dnd-${trip.id}`}
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDndStart}
              onDragEnd={handleDndEnd}
              onDragCancel={handleDndCancel}
            >
              <SortableContext
                items={memoryIds}
                strategy={rectSortingStrategy}
              >
                <ul className={gridContainerClass}>
                  {visibleMemories.map((asset, index) => {
                    const realIndex = memories.findIndex(
                      (m) => m.id === asset.id,
                    );
                    const presentation =
                      asset.presentation ?? DEFAULT_MEDIA_PRESENTATION;
                    const { spanClass, aspectClass } = getItemGridLayout(
                      layoutConfig,
                      presentation,
                      index,
                      asset,
                    );
                    const galleryShowCaptions =
                      layoutConfig.showCaptions ?? true;

                    return (
                      <SortableGalleryItem
                        key={asset.id}
                        asset={asset}
                        index={index}
                        spanClass={spanClass}
                        aspectClass={aspectClass}
                        defaultBorderRadius={layoutConfig.defaultBorderRadius}
                        galleryShowCaptions={galleryShowCaptions}
                        showPhotoGearBadges={
                          layoutConfig.showPhotoGearBadges ?? false
                        }
                        saleListingsById={saleListingsById}
                        isDarkTheme={appearance.isDark}
                        captionColorHex={appearance.textColorHex}
                        canEdit={canEdit}
                        isAnyDragging={activeDragId !== null}
                        isSelected={selectedIds.has(asset.id)}
                        hasAnySelection={hasAnySelection}
                        protection={currentParentGallery?.protectionConfig}
                        onOpen={() => openMemory(realIndex >= 0 ? realIndex : index)}
                        onToggleSelect={(shiftKey) =>
                          toggleSelectAsset(asset.id, index, shiftKey)
                        }
                        onToggleFillVertically={() =>
                          void handleMediaPresentationChange(asset.id, {
                            ...presentation,
                            fillVertically: !(
                              presentation.fillVertically ?? false
                            ),
                          })
                        }
                        onDevelop={() => {
                          setStylingInitialTab("presets");
                          setStylingAssetId(asset.id);
                        }}
                        onEdit={() => {
                          setStylingInitialTab("style");
                          setStylingAssetId(asset.id);
                        }}
                        onEditNoteText={
                          asset.mimeType === "text/markdown"
                            ? () => {
                                setEditingNoteAssetId(asset.id);
                                setNoteModalOpen(true);
                              }
                            : undefined
                        }
                        onShowTechnicalDetails={() =>
                          setTechnicalAssetId(asset.id)
                        }
                        onDelete={
                          canEdit
                            ? () => void handleDeletePhoto(asset)
                            : undefined
                        }
                      />
                    );
                  })}
                </ul>
              </SortableContext>

              <DragOverlay dropAnimation={DRAG_DROP_ANIMATION}>
                {activeDragAsset && (
                  <div className="pointer-events-none scale-[1.03] rotate-[0.6deg] cursor-grabbing opacity-95 drop-shadow-2xl">
                    <MediaFrame
                      asset={{
                        ...activeDragAsset,
                        presentation: {
                          ...(activeDragAsset.presentation ??
                            DEFAULT_MEDIA_PRESENTATION),
                          fillVertically: false,
                        },
                      }}
                      index={Math.max(activeDragIndex, 0)}
                      defaultBorderRadius={layoutConfig.defaultBorderRadius}
                      aspectClassName="aspect-[4/3]"
                      isLcpCandidate={false}
                      showCaption={layoutConfig.showCaptions ?? true}
                    />
                  </div>
                )}
              </DragOverlay>
            </DndContext>

            {canEdit && hasAnySelection && (
              <SelectionBar
                selectedCount={selectedIds.size}
                totalCount={memories.length}
                deleting={deletingBulk}
                applyingPreset={applyingAdjustmentsBatch}
                onApplyPresetToSelected={(presetId) =>
                  void handleApplyPresetToSelected(presetId)
                }
                onSelectAll={() =>
                  setSelectedIds(new Set(memories.map((item) => item.id)))
                }
                onClear={() => {
                  setSelectedIds(new Set());
                  lastSelectedIndexRef.current = null;
                }}
                onDeleteSelected={() => void handleDeleteSelected()}
              />
            )}
          </section>
        )}
      </main>

      {/* MODAL 1: Advanced Gallery Settings (Layout / Trip details / Privacy & Share) */}
      {canEdit && (
        <EditorModal
          open={advancedModalTab !== null}
          title="Opciones avanzadas de la galería"
          subtitle="Ajusta el diseño, los datos del viaje o su privacidad."
          onClose={() => setAdvancedModalTab(null)}
        >
          {advancedModalTab && (
            <GalleryAdvancedSettings
              key={advancedModalTab}
              initialTab={advancedModalTab}
              layoutConfig={layoutConfig}
              savingLayout={savingLayout}
              onChangeLayout={(next) => void handleLayoutConfigChange(next)}
              parentGallery={currentParentGallery}
              inheritGalleryStyle={trip.inheritGalleryStyle !== false}
              onToggleInheritGalleryStyle={(inherit) =>
                void handleToggleInheritGalleryStyle(inherit)
              }
              coverUrl={
                trip.coverUrl ??
                memories.find((m) => m.mimeType.startsWith("image/"))
                  ?.previewUrl ??
                null
              }
              hasCustomCover={Boolean(trip.coverUrl)}
              uploadingCover={uploadingCover}
              onUploadCoverFile={handleUploadTripCover}
              onClearCover={handleClearTripCover}
              ownerGearKit={ownerGearKit}
              tripPhotosCount={
                memories.filter((m) => m.mimeType !== "text/markdown").length
              }
              applyingTripGear={applyingTripGear}
              onApplyGearToAllPhotos={handleApplyGearToTrip}
              trip={trip}
              availableGalleries={galleriesState}
              savingTrip={savingTrip}
              onSaveTripDetails={handleSaveTripDetails}
              onChangeVisibility={handleVisibilityChange}
              onClose={() => setAdvancedModalTab(null)}
            />
          )}
        </EditorModal>
      )}

      {/* MODAL 2: Lightroom Develop Studio + Individual Photo / Video / Note Editor */}
      {canEdit && (
        <EditorModal
          open={stylingAsset !== null}
          size={
            stylingAsset && stylingAsset.mimeType !== "text/markdown"
              ? "wide"
              : "default"
          }
          title={
            stylingAsset
              ? `Estudio · ${stylingAsset.caption ?? stylingAsset.alt}`
              : "Editar recuerdo"
          }
          subtitle="Filtros, revelado tipo Lightroom, cuarto oscuro B&N, histograma en vivo, recorte, marcos y EXIF."
          onClose={() => setStylingAssetId(null)}
        >
          {stylingAsset && (
            <MediaStyleEditor
              key={`${stylingAsset.id}-${stylingInitialTab}`}
              asset={stylingAsset}
              assetIndex={stylingIndex}
              initialTab={stylingInitialTab}
              layoutMode={layoutConfig.mode}
              defaultBorderRadius={layoutConfig.defaultBorderRadius}
              galleryShowCaptions={layoutConfig.showCaptions ?? true}
              saving={savingStyle}
              ownerGearKit={ownerGearKit}
              copiedAdjustments={copiedAdjustments}
              tripVisualPhotosCount={
                memories.filter((m) => m.mimeType.startsWith("image/")).length
              }
              applyingAdjustmentsToAll={applyingAdjustmentsBatch}
              onCopyAdjustments={(adj) => setCopiedAdjustments(adj)}
              onApplyAdjustmentsToAllPhotos={(adj) =>
                handleApplyAdjustmentsToAssets("all", adj)
              }
              onUpdatePresentation={(next) =>
                void handleMediaPresentationChange(stylingAsset.id, next)
              }
              onUpdateExif={(nextExif) =>
                void handleMediaExifChange(stylingAsset.id, nextExif)
              }
              onUpdateGearItems={(nextGear) =>
                void handleMediaGearChange(stylingAsset.id, nextGear)
              }
              onUpdateMetadata={(updates) =>
                void handleUpdatePhotoMetadata(stylingAsset.id, updates)
              }
              onClose={() => setStylingAssetId(null)}
            />
          )}
        </EditorModal>
      )}

      {/* MODAL 4: On-demand Technical Details (from hover ☰ menu) */}
      <TechnicalDetailsModal
        asset={technicalAsset}
        layoutMode={layoutConfig.mode}
        schemaVersion={trip.schemaVersion}
        retentionDays={trip.retentionDays ?? 365}
        saleListingsById={saleListingsById}
        onClose={() => setTechnicalAssetId(null)}
      />

      {/* MODAL 3: Typographic Note Composer */}
      {canEdit && (
        <EditorModal
          open={noteModalOpen}
          title={
            editingNoteAsset
              ? "Editar nota tipográfica"
              : "Añadir nota de texto a la galería"
          }
          subtitle="Ocupa el mismo espacio que una foto y admite tipografías clásicas, Bento y marcos."
          onClose={() => {
            setNoteModalOpen(false);
            setEditingNoteAssetId(null);
          }}
        >
          <NoteComposer
            key={editingNoteAsset?.id ?? "new-note"}
            mode={editingNoteAsset ? "edit" : "create"}
            initialNote={editingNoteAsset?.noteContent}
            initialCaption={editingNoteAsset?.caption ?? ""}
            saving={savingNote}
            onSave={(note, caption) => void handleSaveNote(note, caption)}
            onDelete={
              editingNoteAsset
                ? () => {
                    const target = editingNoteAsset;
                    setNoteModalOpen(false);
                    setEditingNoteAssetId(null);
                    void handleDeletePhoto(target);
                  }
                : undefined
            }
            onClose={() => {
              setNoteModalOpen(false);
              setEditingNoteAssetId(null);
            }}
          />
        </EditorModal>
      )}

      {/* Native accessible <dialog> lightbox */}
      <dialog
        ref={dialogRef}
        aria-labelledby="trip-memory-dialog-title"
        {...({ closedby: "any" } as Record<string, string>)}
      >
        {selectedAsset && (
          <div className="flex max-h-[92dvh] flex-col overflow-hidden rounded-2xl bg-[var(--surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <h1
                  id="trip-memory-dialog-title"
                  className="truncate text-sm font-medium text-stone-900"
                >
                  {selectedAsset.caption ?? selectedAsset.alt}
                </h1>
                <p className="text-xs text-stone-500">
                  {selectedAsset.locationLabel
                    ? `${selectedAsset.locationLabel} · `
                    : ""}
                  {formatShortDate(selectedAsset.capturedAt)}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {canEdit && selectedAsset.mimeType.startsWith("image/") && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = selectedAsset.id;
                      closeMemory();
                      setStylingInitialTab("develop");
                      setStylingAssetId(targetId);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-stone-900 px-3 py-1.5 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800"
                  >
                    <SlidersHorizontal
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">Revelar</span>
                  </button>
                )}

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = selectedAsset.id;
                      const isNote =
                        selectedAsset.mimeType === "text/markdown" &&
                        Boolean(selectedAsset.noteContent);
                      closeMemory();
                      if (isNote) {
                        setEditingNoteAssetId(targetId);
                        setNoteModalOpen(true);
                      } else {
                        setStylingInitialTab("style");
                        setStylingAssetId(targetId);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Marco</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={closeMemory}
                  autoFocus
                  aria-label="Cerrar recuerdo"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-auto bg-stone-950/95 p-3 sm:p-6">
              {selectedAsset.mimeType === "text/markdown" &&
              selectedAsset.noteContent ? (
                <div className="w-full max-w-3xl overflow-hidden rounded-2xl shadow-lg">
                  <NoteCard note={selectedAsset.noteContent} expanded />
                </div>
              ) : selectedAsset.mimeType.startsWith("video/") ? (
                <video
                  src={selectedAsset.previewUrl}
                  controls
                  playsInline
                  className="max-h-[66dvh] w-auto rounded-lg"
                />
              ) : (
                <ProtectedMediaLayer
                  protection={currentParentGallery?.protectionConfig}
                  enforce={Boolean(currentParentGallery?.protectionConfig)}
                >
                  <GradedPhotoView
                    asset={selectedAsset}
                    className="rounded-lg"
                    imgClassName="max-h-[66dvh] w-auto rounded-lg object-contain"
                  />
                </ProtectedMediaLayer>
              )}

              {memories.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepMemory(-1)}
                    aria-label="Recuerdo anterior"
                    className="absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-stone-900/60 p-2 text-stone-100 backdrop-blur-sm hover:bg-stone-900/90"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepMemory(1)}
                    aria-label="Siguiente recuerdo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-stone-900/60 p-2 text-stone-100 backdrop-blur-sm hover:bg-stone-900/90"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </dialog>

      {/* Immersive Full-Screen Slideshow Player */}
      <SlideshowPlayer
        open={slideshowOpen}
        onClose={() => setSlideshowOpen(false)}
        title={trip.title}
        assets={visibleMemories}
        protection={currentParentGallery?.protectionConfig}
        enforceProtection={Boolean(currentParentGallery?.protectionConfig)}
      />
    </div>
    </GalleryPasswordGate>
  );
}
