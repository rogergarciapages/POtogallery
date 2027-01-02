"use client";

import type { MediaAsset } from "@potoalbum/album-schema";
import { useId } from "react";
import { PhotoGradeFilterDefs } from "@/features/trips/PhotoGradeFilterDefs";
import {
  buildMediaTransform,
  getPhotoGradeVisuals,
} from "@/features/trips/photo-grade";

interface GradedPhotoViewProps {
  asset: MediaAsset;
  className?: string;
  imgClassName?: string;
}

/**
 * Renders a standalone full-size photo (for Lightbox and Slideshow) with its
 * exact non-destructive Lightroom SVG filter, rotation/flip, vignette, and film grain.
 */
export function GradedPhotoView({
  asset,
  className = "",
  imgClassName = "",
}: GradedPhotoViewProps) {
  const reactId = useId();
  const filterId = `gp-view-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const adjustments = asset.presentation?.adjustments;
  const grade = getPhotoGradeVisuals(adjustments, filterId, false);
  // In full-screen contain views, apply rotation & flips without grid crop-zoom
  const transformValue = buildMediaTransform(1, adjustments);

  return (
    <div className={`relative inline-flex overflow-hidden ${className}`}>
      <PhotoGradeFilterDefs filterId={filterId} adjustments={adjustments} />
      <img
        src={asset.previewUrl}
        alt={asset.alt}
        width={asset.width}
        height={asset.height}
        style={{
          filter: grade.filterCss,
          transform: transformValue,
        }}
        className={imgClassName}
      />
      {grade.grainStyle && (
        <div
          aria-hidden="true"
          style={grade.grainStyle}
          className="pointer-events-none absolute inset-0"
        />
      )}
      {grade.vignetteStyle && (
        <div
          aria-hidden="true"
          style={grade.vignetteStyle}
          className="pointer-events-none absolute inset-0"
        />
      )}
    </div>
  );
}
