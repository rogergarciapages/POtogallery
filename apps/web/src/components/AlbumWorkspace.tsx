"use client";

import {
  parseAlbum,
  parseMediaAsset,
  serializeAlbum,
  type Album,
  type MediaAsset,
  type Trip,
} from "@potoalbum/album-schema";
import {
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  SlidersHorizontal,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";

interface AlbumWorkspaceProps {
  initialTrip: Trip;
  initialAlbum: Album;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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

export function AlbumWorkspace({
  initialTrip,
  initialAlbum,
}: AlbumWorkspaceProps) {
  const [album, setAlbum] = useState<Album>(initialAlbum);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const createdUrlsRef = useRef<string[]>([]);

  const selectedAsset: MediaAsset | null =
    selectedIndex !== null ? (album.assets[selectedIndex] ?? null) : null;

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
    setShowTechnicalDetails(false);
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

  // Native <dialog> lifecycle + Safari fallback for light-dismiss (closedby="any")
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setSelectedIndex(null);
      setShowTechnicalDetails(false);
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
    const imageFiles = Array.from(files).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (imageFiles.length === 0) return;

    const nowIso = new Date().toISOString();
    const newAssets: MediaAsset[] = [];

    for (const file of imageFiles) {
      const objectUrl = URL.createObjectURL(file);
      createdUrlsRef.current.push(objectUrl);
      const { width, height } = await readImageDimensions(objectUrl);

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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      void ingestFiles(event.target.files);
      event.target.value = "";
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files?.length) {
      void ingestFiles(event.dataTransfer.files);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)]"
    >
      {/* Top quiet header */}
      <header className="sticky top-0 z-20 border-b border-[var(--hairline)]/80 bg-[var(--canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
          <div className="flex items-baseline gap-3">
            <span className="font-[family-name:var(--font-serif)] text-2xl tracking-tight text-stone-900">
              POtoalbum
            </span>
          </div>

          <nav aria-label="Navegación principal" className="flex items-center gap-3 sm:gap-5">
            <Link
              href="/transparency"
              className="text-sm text-stone-500 transition-colors hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-900"
            >
              Transparencia
            </Link>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Seleccionar fotos para añadir al álbum"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-medium text-stone-50 transition-colors hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span>Añadir fotos</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main calm canvas */}
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-8 sm:pt-14">
        <section aria-labelledby="album-heading" className="mb-10 max-w-2xl">
          <p className="text-xs uppercase tracking-[0.18em] text-stone-500">
            {initialTrip.destination} · {initialTrip.startDate} — {initialTrip.endDate}
          </p>
          <h1
            id="album-heading"
            className="mt-2 font-[family-name:var(--font-serif)] text-4xl leading-tight tracking-tight text-stone-900 sm:text-5xl"
          >
            {album.title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-stone-600">
            {initialTrip.summary}
          </p>
        </section>

        {/* Subtle visual cue only while actively dragging files */}
        {isDragging && (
          <div
            aria-live="polite"
            className="mb-8 rounded-2xl border border-dashed border-stone-400 bg-stone-100/70 px-6 py-8 text-center text-sm text-stone-700"
          >
            Suelta tus fotos aquí para guardarlas al instante en este álbum.
          </div>
        )}

        {/* Editorial gallery grid */}
        <section aria-label="Galería de recuerdos">
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {album.assets.map((asset, index) => {
              const isLcpCandidate = index === 0;
              return (
                <li key={asset.id} className="group">
                  <button
                    type="button"
                    onClick={() => openMemory(index)}
                    className="block w-full cursor-pointer overflow-hidden rounded-2xl bg-stone-100 text-left transition-transform duration-300 ease-out hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-900"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-stone-200/60">
                      <img
                        src={asset.previewUrl}
                        alt={asset.alt}
                        width={asset.width}
                        height={asset.height}
                        fetchPriority={isLcpCandidate ? "high" : undefined}
                        loading={isLcpCandidate ? undefined : "lazy"}
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                      />
                    </div>
                  </button>

                  <div className="mt-3 flex items-baseline justify-between gap-3 px-0.5">
                    <p className="truncate text-sm text-stone-800">
                      {asset.caption ?? asset.alt}
                    </p>
                    {asset.locationLabel && (
                      <span className="shrink-0 text-xs text-stone-400">
                        {asset.locationLabel}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      {/* Native accessible modal <dialog> for calm memory viewing */}
      <dialog
        ref={dialogRef}
        aria-labelledby="memory-dialog-title"
        {...({ closedby: "any" } as Record<string, string>)}
      >
        {selectedAsset && (
          <div className="flex max-h-[92dvh] flex-col overflow-hidden rounded-2xl bg-[var(--surface)] shadow-2xl">
            {/* Minimal top bar */}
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
                  onClick={() => setShowTechnicalDetails((open) => !open)}
                  aria-expanded={showTechnicalDetails}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-900"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {showTechnicalDetails ? "Ocultar detalles" : "Detalles técnicos"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={closeMemory}
                  autoFocus
                  aria-label="Cerrar recuerdo"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-stone-900"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Lightbox media stage */}
            <div className="relative flex flex-1 items-center justify-center overflow-auto bg-stone-950/95 p-3 sm:p-6">
              <img
                src={selectedAsset.previewUrl}
                alt={selectedAsset.alt}
                width={selectedAsset.width}
                height={selectedAsset.height}
                className="max-h-[68dvh] w-auto rounded-lg object-contain"
              />

              {album.assets.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepMemory(-1)}
                    aria-label="Recuerdo anterior"
                    className="absolute left-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-stone-900/60 p-2 text-stone-100 backdrop-blur-sm transition-colors hover:bg-stone-900/90 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepMemory(1)}
                    aria-label="Siguiente recuerdo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-stone-900/60 p-2 text-stone-100 backdrop-blur-sm transition-colors hover:bg-stone-900/90 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {/* On-demand technical layer (hidden until explicitly requested) */}
            {showTechnicalDetails && (
              <div className="max-h-64 overflow-y-auto border-t border-[var(--hairline)] bg-stone-50 px-5 py-4 text-xs text-stone-700 sm:px-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <h2 className="font-semibold text-stone-900">
                      Trazabilidad de almacenamiento
                    </h2>
                    <dl className="mt-1.5 space-y-1">
                      <div>
                        <dt className="inline text-stone-500">Proveedor: </dt>
                        <dd className="inline uppercase">
                          {selectedAsset.storageLocation.provider}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-stone-500">Región: </dt>
                        <dd className="inline">
                          {selectedAsset.storageLocation.region}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-stone-500">Bucket: </dt>
                        <dd className="inline break-all font-mono text-[11px]">
                          {selectedAsset.storageLocation.bucket}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-stone-500">Peso: </dt>
                        <dd className="inline">
                          {formatBytes(selectedAsset.storageLocation.bytes)} (
                          {selectedAsset.storageLocation.storageClass})
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div>
                    <h2 className="font-semibold text-stone-900">
                      Metadatos EXIF (bajo demanda)
                    </h2>
                    <dl className="mt-1.5 space-y-1">
                      <div>
                        <dt className="inline text-stone-500">Cámara: </dt>
                        <dd className="inline">
                          {selectedAsset.exif?.cameraMake
                            ? `${selectedAsset.exif.cameraMake} ${selectedAsset.exif.cameraModel ?? ""}`
                            : "No disponible"}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-stone-500">Óptica: </dt>
                        <dd className="inline">
                          {selectedAsset.exif?.focalLengthMm
                            ? `${selectedAsset.exif.focalLengthMm}mm · f/${selectedAsset.exif.apertureFNumber ?? "—"} · ISO ${selectedAsset.exif.iso ?? "—"}`
                            : "Sin datos ópticos"}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-stone-500">GPS: </dt>
                        <dd className="inline">
                          {selectedAsset.exif?.gpsRedacted === false
                            ? "Presente"
                            : "Redactado por privacidad"}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div>
                    <h2 className="font-semibold text-stone-900">
                      Cuotas y revenue-ledger
                    </h2>
                    <dl className="mt-1.5 space-y-1">
                      <div>
                        <dt className="inline text-stone-500">Cuota primaria: </dt>
                        <dd className="inline">{album.quotaImpact.primaryCategory}</dd>
                      </div>
                      <div>
                        <dt className="inline text-stone-500">Retención: </dt>
                        <dd className="inline">
                          {album.quotaImpact.retentionDays} días
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-stone-500">Peso ledger: </dt>
                        <dd className="inline">
                          {(album.quotaImpact.revenueLedgerWeight * 100).toFixed(0)}%
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-stone-500">Esquema: </dt>
                        <dd className="inline font-mono text-[11px]">
                          v{album.schemaVersion} ({serializeAlbum(album).length} B JSON)
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
