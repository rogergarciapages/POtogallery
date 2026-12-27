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
  DEFAULT_MEDIA_PRESENTATION,
  DEFAULT_TRIP_LAYOUT_CONFIG,
  parseAlbum,
  parseMediaAsset,
  parseMediaPresentation,
  parseNoteContent,
  parseTripLayoutConfig,
  serializeAlbum,
  type Album,
  type ExifMetadata,
  type MediaAsset,
  type MediaPresentation,
  type NoteContent,
  type Trip,
  type TripLayoutConfig,
} from "@potoalbum/album-schema";
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  LayoutGrid,
  Pencil,
  Type,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { EditorModal } from "@/features/trips/EditorModal";
import { FullWidthTitle } from "@/features/trips/FullWidthTitle";
import { GalleryAdvancedSettings } from "@/features/trips/GalleryAdvancedSettings";
import {
  getGalleryGridClass,
  resolveGalleryAppearance,
} from "@/features/trips/gallery-theme";
import { LayoutEditorPanel } from "@/features/trips/LayoutEditorPanel";
import { MediaFrame } from "@/features/trips/MediaFrame";
import { MediaStyleEditor } from "@/features/trips/MediaStyleEditor";
import { NoteCard } from "@/features/trips/NoteCard";
import { NoteComposer } from "@/features/trips/NoteComposer";
import { reorderItems } from "@/features/trips/reorder";
import { SelectionBar } from "@/features/trips/SelectionBar";
import { SortableGalleryItem } from "@/features/trips/SortableGalleryItem";
import { TechnicalDetailsModal } from "@/features/trips/TechnicalDetailsModal";

const DRAG_DROP_ANIMATION = {
  duration: 240,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: "0.3" } },
  }),
};

interface AlbumWorkspaceProps {
  initialTrip: Trip;
  initialAlbum: Album;
}

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function readImageDimensions(
  objectUrl: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth > 0 ? img.naturalWidth : 1600,
        height: img.naturalHeight > 0 ? img.naturalHeight : 1200,
      });
    };
    img.onerror = () => resolve({ width: 1600, height: 1200 });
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

export function AlbumWorkspace({
  initialTrip,
  initialAlbum,
}: AlbumWorkspaceProps) {
  const [album, setAlbum] = useState<Album>(initialAlbum);
  const [layoutConfig, setLayoutConfig] = useState<TripLayoutConfig>(
    initialTrip.layoutConfig ?? DEFAULT_TRIP_LAYOUT_CONFIG,
  );
  const [showLayoutBar, setShowLayoutBar] = useState(false);
  const [advancedModalOpen, setAdvancedModalOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [stylingAssetId, setStylingAssetId] = useState<string | null>(null);
  const [technicalAssetId, setTechnicalAssetId] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const lastSelectedIndexRef = useRef<number | null>(null);

  const assetIds = useMemo(
    () => album.assets.map((item) => item.id),
    [album.assets],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const createdUrlsRef = useRef<string[]>([]);

  const selectedAsset: MediaAsset | null =
    selectedIndex !== null ? (album.assets[selectedIndex] ?? null) : null;

  const stylingIndex =
    stylingAssetId !== null
      ? album.assets.findIndex((item) => item.id === stylingAssetId)
      : -1;
  const stylingAsset: MediaAsset | null =
    stylingIndex >= 0 ? (album.assets[stylingIndex] ?? null) : null;

  const technicalAsset: MediaAsset | null =
    technicalAssetId !== null
      ? (album.assets.find((item) => item.id === technicalAssetId) ?? null)
      : null;

  const activeDragIndex =
    activeDragId !== null
      ? album.assets.findIndex((item) => item.id === activeDragId)
      : -1;
  const activeDragAsset: MediaAsset | null =
    activeDragIndex >= 0 ? (album.assets[activeDragIndex] ?? null) : null;

  const hasAnySelection = selectedIds.size > 0;

  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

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
        if (prev === null || album.assets.length === 0) return prev;
        return (prev + delta + album.assets.length) % album.assets.length;
      });
    },
    [album.assets.length],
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

  const ingestFiles = useCallback(async (files: FileList | File[]) => {
    const mediaFiles = Array.from(files).filter(
      (file) =>
        file.type.startsWith("image/") || file.type.startsWith("video/"),
    );
    if (mediaFiles.length === 0) return;

    const nowIso = new Date().toISOString();
    const newAssets: MediaAsset[] = [];

    for (const file of mediaFiles) {
      const objectUrl = URL.createObjectURL(file);
      createdUrlsRef.current.push(objectUrl);
      const { width, height } = file.type.startsWith("video/")
        ? { width: 1920, height: 1080 }
        : await readImageDimensions(objectUrl);

      const safeId = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");

      const asset = parseMediaAsset({
        id: safeId,
        filename: file.name,
        mimeType: file.type || "image/jpeg",
        width,
        height,
        bytes: file.size,
        alt: cleanTitle || "Recuerdo añadido",
        caption: cleanTitle || undefined,
        capturedAt: new Date(file.lastModified || Date.now()).toISOString(),
        uploadedAt: nowIso,
        previewUrl: objectUrl,
        visibility: "private",
        storageLocation: {
          provider: "local",
          bucket: "local-browser-session",
          region: "local",
          objectKey: `session/${safeId}/${file.name}`,
          storageClass: "ephemeral",
          bytes: file.size,
          traceId: `local-${safeId}`,
          recordedAt: nowIso,
        },
        exif: {
          gpsRedacted: true,
        },
        presentation: DEFAULT_MEDIA_PRESENTATION,
      });

      newAssets.push(asset);
    }

    setAlbum((current) => {
      const updatedAssets = [...newAssets, ...current.assets];
      const totalBytes = updatedAssets.reduce((sum, item) => sum + item.bytes, 0);

      return parseAlbum({
        ...current,
        assets: updatedAssets,
        storageLocations: [
          ...newAssets.map((item) => item.storageLocation),
          ...current.storageLocations,
        ],
        quotaImpact: {
          ...current.quotaImpact,
          estimatedBytes: totalBytes,
        },
        updatedAt: nowIso,
      });
    });
  }, []);

  const handleUpdatePresentation = (
    assetId: string,
    nextPresentation: MediaPresentation,
  ) => {
    const validated = parseMediaPresentation(nextPresentation);
    setAlbum((current) => ({
      ...current,
      assets: current.assets.map((item) =>
        item.id === assetId ? { ...item, presentation: validated } : item,
      ),
    }));
  };

  const handleUpdateExif = (assetId: string, nextExif: ExifMetadata) => {
    setAlbum((current) => ({
      ...current,
      assets: current.assets.map((item) =>
        item.id === assetId ? { ...item, exif: nextExif } : item,
      ),
    }));
  };

  const handleUpdateDemoMetadata = (
    assetId: string,
    updates: { caption: string; locationLabel: string },
  ) => {
    setAlbum((current) => ({
      ...current,
      assets: current.assets.map((item) =>
        item.id === assetId
          ? {
              ...item,
              caption: updates.caption || undefined,
              locationLabel: updates.locationLabel || undefined,
            }
          : item,
      ),
    }));
  };

  const handleDeleteDemoAsset = (assetId: string) => {
    setAlbum((current) => ({
      ...current,
      assets: current.assets.filter((item) => item.id !== assetId),
    }));
    setStylingAssetId(null);
    closeMemory();
  };

  const handleAddDemoNote = (note: NoteContent, caption: string) => {
    const validatedNote = parseNoteContent(note);
    const nowIso = new Date().toISOString();
    const bytes = new TextEncoder().encode(validatedNote.body).length;
    const firstLine =
      validatedNote.body
        .split("\n")
        .map((line) => line.replace(/^#{1,3}\s+|^[-*]\s+/, "").trim())
        .find((line) => line.length > 0) ?? "Nota de viaje";
    const id = `note-${Date.now()}`;

    const asset = parseMediaAsset({
      id,
      filename: `${id}.md`,
      mimeType: "text/markdown",
      width: 1600,
      height: 1200,
      bytes,
      alt: firstLine.slice(0, 120),
      caption: caption || undefined,
      capturedAt: nowIso,
      uploadedAt: nowIso,
      previewUrl: `note://${id}`,
      visibility: "private",
      storageLocation: {
        provider: "local",
        bucket: "local-browser-session",
        region: "local",
        objectKey: `session/${id}.md`,
        storageClass: "ephemeral",
        bytes,
        recordedAt: nowIso,
      },
      presentation: DEFAULT_MEDIA_PRESENTATION,
      noteContent: validatedNote,
    });

    setAlbum((current) => ({
      ...current,
      assets: [asset, ...current.assets],
    }));
    setNoteModalOpen(false);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      void ingestFiles(event.target.files);
      event.target.value = "";
    }
  };

  const handleDndStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDndEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);

    if (!over || active.id === over.id) return;
    setAlbum((current) => {
      const oldIndex = current.assets.findIndex(
        (item) => item.id === active.id,
      );
      const newIndex = current.assets.findIndex((item) => item.id === over.id);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
        return current;
      }
      return {
        ...current,
        assets: reorderItems(current.assets, oldIndex, newIndex),
      };
    });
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
            const target = album.assets[i];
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
    [album.assets],
  );

  const handleDeleteSelectedDemo = () => {
    setAlbum((current) => ({
      ...current,
      assets: current.assets.filter((item) => !selectedIds.has(item.id)),
    }));
    setSelectedIds(new Set());
    lastSelectedIndexRef.current = null;
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    if (!isDraggingFiles) setIsDraggingFiles(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDraggingFiles(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setIsDraggingFiles(false);
    if (event.dataTransfer.files?.length) {
      void ingestFiles(event.dataTransfer.files);
    }
  };

  const appearance = resolveGalleryAppearance(layoutConfig);
  const gridContainerClass = getGalleryGridClass(layoutConfig);

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{ backgroundColor: appearance.bgHex }}
      className={`min-h-dvh transition-colors duration-300 ${appearance.textPrimaryClass}`}
    >
      <header
        data-preserve-palette="true"
        style={{
          backgroundColor: `${appearance.bgHex}e6`,
          colorScheme: appearance.isDark ? "dark" : "light",
        }}
        className={`sticky top-0 z-20 border-b backdrop-blur-md transition-colors duration-300 ${appearance.headerBorderClass}`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
          <Link
            href="/"
            className={`font-[family-name:var(--font-serif)] text-2xl tracking-tight ${appearance.textPrimaryClass}`}
          >
            POtoalbum
          </Link>

          <nav
            aria-label="Navegación principal"
            className="flex items-center gap-2 sm:gap-4"
          >
            <button
              type="button"
              onClick={() => setNoteModalOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-900"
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
                  ? "border-stone-900 bg-stone-900 text-stone-50"
                  : "border-stone-200 bg-white text-stone-700 hover:border-stone-400 hover:text-stone-900"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Layout</span>
            </button>

            <Link
              href="/transparency"
              className="hidden text-sm text-stone-500 transition-colors hover:text-stone-900 sm:inline"
            >
              Transparencia
            </Link>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Seleccionar fotos o vídeos para añadir al álbum"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 transition-colors hover:bg-stone-800 sm:text-sm"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span>Añadir fotos</span>
            </button>
          </nav>
        </div>
      </header>

      <main
        data-preserve-palette="true"
        style={{ colorScheme: appearance.isDark ? "dark" : "light" }}
        className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 sm:pt-14"
      >
        {showLayoutBar && (
          <LayoutEditorPanel
            layoutConfig={layoutConfig}
            saving={false}
            onChangeMode={(mode) =>
              setLayoutConfig(parseTripLayoutConfig({ ...layoutConfig, mode }))
            }
            onOpenAdvanced={() => setAdvancedModalOpen(true)}
            onClose={() => setShowLayoutBar(false)}
          />
        )}

        <section
          aria-labelledby="album-heading"
          className={`mb-10 ${
            appearance.titleFullWidth && album.title.trim().length >= 5
              ? "w-full"
              : "max-w-5xl"
          }`}
        >
          <p
            style={{ color: appearance.textColorHex, opacity: 0.78 }}
            className="text-xs uppercase tracking-[0.18em]"
          >
            {initialTrip.destination} · {initialTrip.startDate} — {initialTrip.endDate}
          </p>
          <div className="mt-2">
            <FullWidthTitle
              id="album-heading"
              as="h1"
              text={album.title}
              fullWidth={appearance.titleFullWidth}
              minFontPx={22}
              maxFontPx={280}
              style={appearance.pageTitleStyle}
              className={`break-words ${appearance.pageTitleClass}`}
            />
          </div>
          <p
            style={appearance.pageDescStyle}
            className={`mt-3 max-w-2xl leading-relaxed ${appearance.pageDescClass}`}
          >
            {initialTrip.summary}
          </p>
        </section>

        {isDraggingFiles && (
          <div
            aria-live="polite"
            className="mb-8 rounded-2xl border border-dashed border-stone-400 bg-stone-100/70 px-6 py-8 text-center text-sm text-stone-700"
          >
            Suelta tus fotos o vídeos aquí para guardarlos al instante.
          </div>
        )}

        <section
          aria-label="Galería de recuerdos"
          className={hasAnySelection ? "pb-24" : ""}
        >
          <DndContext
            id={`album-dnd-${album.id}`}
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDndStart}
            onDragEnd={handleDndEnd}
            onDragCancel={handleDndCancel}
          >
            <SortableContext
              items={assetIds}
              strategy={rectSortingStrategy}
            >
              <ul className={gridContainerClass}>
                {album.assets.map((asset, index) => {
                  const presentation =
                    asset.presentation ?? DEFAULT_MEDIA_PRESENTATION;
                  const { spanClass, aspectClass } = getItemGridLayout(
                    layoutConfig,
                    presentation,
                    index,
                    asset,
                  );
                  const galleryShowCaptions = layoutConfig.showCaptions ?? true;

                  return (
                    <SortableGalleryItem
                      key={asset.id}
                      asset={asset}
                      index={index}
                      spanClass={spanClass}
                      aspectClass={aspectClass}
                      defaultBorderRadius={layoutConfig.defaultBorderRadius}
                      galleryShowCaptions={galleryShowCaptions}
                      isDarkTheme={appearance.isDark}
                      captionColorHex={appearance.textColorHex}
                      canEdit={true}
                      isAnyDragging={activeDragId !== null}
                      isSelected={selectedIds.has(asset.id)}
                      hasAnySelection={hasAnySelection}
                      onOpen={() => openMemory(index)}
                      onToggleSelect={(shiftKey) =>
                        toggleSelectAsset(asset.id, index, shiftKey)
                      }
                      onToggleFillVertically={() =>
                        handleUpdatePresentation(asset.id, {
                          ...presentation,
                          fillVertically: !(
                            presentation.fillVertically ?? false
                          ),
                        })
                      }
                      onEdit={() => setStylingAssetId(asset.id)}
                      onShowTechnicalDetails={() =>
                        setTechnicalAssetId(asset.id)
                      }
                      onDelete={() => handleDeleteDemoAsset(asset.id)}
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

          {hasAnySelection && (
            <SelectionBar
              selectedCount={selectedIds.size}
              totalCount={album.assets.length}
              deleting={false}
              onSelectAll={() =>
                setSelectedIds(new Set(album.assets.map((item) => item.id)))
              }
              onClear={() => {
                setSelectedIds(new Set());
                lastSelectedIndexRef.current = null;
              }}
              onDeleteSelected={handleDeleteSelectedDemo}
            />
          )}
        </section>
      </main>

      {/* Modal: Advanced gallery options */}
      <EditorModal
        open={advancedModalOpen}
        title="Opciones avanzadas de la galería"
        subtitle="Composición, separación entre recuerdos y esquinas por defecto."
        onClose={() => setAdvancedModalOpen(false)}
      >
        <GalleryAdvancedSettings
          initialTab="layout"
          layoutConfig={layoutConfig}
          savingLayout={false}
          onChangeLayout={(next) => setLayoutConfig(parseTripLayoutConfig(next))}
          onClose={() => setAdvancedModalOpen(false)}
        />
      </EditorModal>

      {/* Modal: Unified individual photo editor */}
      <EditorModal
        open={stylingAsset !== null}
        title={
          stylingAsset
            ? `Editar · ${stylingAsset.caption ?? stylingAsset.alt}`
            : "Editar recuerdo"
        }
        subtitle="Título, encuadre, zoom, marcos retro, bordes, márgenes y sello EXIF."
        onClose={() => setStylingAssetId(null)}
      >
        {stylingAsset && (
          <MediaStyleEditor
            key={stylingAsset.id}
            asset={stylingAsset}
            assetIndex={stylingIndex}
            layoutMode={layoutConfig.mode}
            defaultBorderRadius={layoutConfig.defaultBorderRadius}
            galleryShowCaptions={layoutConfig.showCaptions ?? true}
            saving={false}
            onUpdatePresentation={(next) =>
              handleUpdatePresentation(stylingAsset.id, next)
            }
            onUpdateExif={(nextExif) =>
              handleUpdateExif(stylingAsset.id, nextExif)
            }
            onUpdateMetadata={(updates) =>
              handleUpdateDemoMetadata(stylingAsset.id, updates)
            }
            onClose={() => setStylingAssetId(null)}
          />
        )}
      </EditorModal>

      <TechnicalDetailsModal
        asset={technicalAsset}
        layoutMode={layoutConfig.mode}
        schemaVersion={album.schemaVersion}
        retentionDays={album.quotaImpact.retentionDays}
        extraLedgerInfo={`peso ${(album.quotaImpact.revenueLedgerWeight * 100).toFixed(0)}% · ${serializeAlbum(album).length} B JSON`}
        onClose={() => setTechnicalAssetId(null)}
      />

      {/* Modal: Typographic note composer */}
      <EditorModal
        open={noteModalOpen}
        title="Añadir nota de texto a la galería"
        subtitle="Ocupa el mismo espacio que una foto y admite tipografías clásicas, Bento y marcos."
        onClose={() => setNoteModalOpen(false)}
      >
        <NoteComposer
          mode="create"
          saving={false}
          onSave={handleAddDemoNote}
          onClose={() => setNoteModalOpen(false)}
        />
      </EditorModal>

      <dialog
        ref={dialogRef}
        aria-labelledby="memory-dialog-title"
        {...({ closedby: "any" } as Record<string, string>)}
      >
        {selectedAsset && (
          <div className="flex max-h-[92dvh] flex-col overflow-hidden rounded-2xl bg-[var(--surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <h1
                  id="memory-dialog-title"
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
                <button
                  type="button"
                  onClick={() => {
                    const targetId = selectedAsset.id;
                    closeMemory();
                    setStylingAssetId(targetId);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Editar</span>
                </button>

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
                  className="max-h-[68dvh] w-auto rounded-lg"
                />
              ) : (
                <img
                  src={selectedAsset.previewUrl}
                  alt={selectedAsset.alt}
                  width={selectedAsset.width}
                  height={selectedAsset.height}
                  className="max-h-[68dvh] w-auto rounded-lg object-contain"
                />
              )}

              {album.assets.length > 1 && (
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
    </div>
  );
}
