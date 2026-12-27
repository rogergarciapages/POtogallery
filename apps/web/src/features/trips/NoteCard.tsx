"use client";

import type {
  NoteContent,
  NoteTextSize,
  NoteTone,
  NoteTypography,
} from "@potoalbum/album-schema";

interface NoteCardProps {
  note: NoteContent;
  expanded?: boolean;
}

type NoteBlock =
  | { type: "h1"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] };

export function parseNoteBlocks(body: string): NoteBlock[] {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const blocks: NoteBlock[] = [];
  let currentList: string[] | null = null;

  const flushList = () => {
    if (currentList && currentList.length > 0) {
      blocks.push({ type: "ul", items: currentList });
    }
    currentList = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    if (line.startsWith("### ")) {
      flushList();
      blocks.push({ type: "h3", text: line.slice(4).trim() });
    } else if (line.startsWith("## ")) {
      flushList();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flushList();
      blocks.push({ type: "h1", text: line.slice(2).trim() });
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (!currentList) currentList = [];
      currentList.push(line.slice(2).trim());
    } else {
      flushList();
      blocks.push({ type: "p", text: line });
    }
  }

  flushList();
  return blocks;
}

export const NOTE_FONT_META: Record<
  NoteTypography,
  { label: string; familyVar: string; subtitle: string }
> = {
  bodoni: {
    label: "Bodoni",
    familyVar: "var(--font-note-bodoni)",
    subtitle: "Editorial clásico",
  },
  helvetica: {
    label: "Helvetica",
    familyVar: "var(--font-note-helvetica)",
    subtitle: "Suizo limpio",
  },
  bebas: {
    label: "Bebas Neue",
    familyVar: "var(--font-note-bebas)",
    subtitle: "Titular póster",
  },
  garamond: {
    label: "Garamond",
    familyVar: "var(--font-note-garamond)",
    subtitle: "Literario cálido",
  },
  mono: {
    label: "IBM Mono",
    familyVar: "var(--font-note-mono)",
    subtitle: "Diario de campo",
  },
};

const TONE_CLASSES: Record<
  NoteTone,
  { bg: string; heading: string; body: string; bullet: string; border: string }
> = {
  paper: {
    bg: "bg-[#ffffff]",
    heading: "text-stone-950",
    body: "text-stone-700",
    bullet: "marker:text-stone-400",
    border: "ring-1 ring-inset ring-stone-200/80",
  },
  cream: {
    bg: "bg-[#f4efe4]",
    heading: "text-stone-900",
    body: "text-stone-700",
    bullet: "marker:text-stone-500",
    border: "ring-1 ring-inset ring-[#e4dccb]",
  },
  ink: {
    bg: "bg-[#1a1816]",
    heading: "text-stone-50",
    body: "text-stone-300",
    bullet: "marker:text-stone-500",
    border: "ring-1 ring-inset ring-stone-800",
  },
  sage: {
    bg: "bg-[#e7ece5]",
    heading: "text-[#1d2b22]",
    body: "text-[#36483c]",
    bullet: "marker:text-[#667d6e]",
    border: "ring-1 ring-inset ring-[#d3dcd0]",
  },
  terracotta: {
    bg: "bg-[#f2e2d5]",
    heading: "text-[#3a1f14]",
    body: "text-[#5b3828]",
    bullet: "marker:text-[#9c6951]",
    border: "ring-1 ring-inset ring-[#e3cbb8]",
  },
  transparent: {
    bg: "bg-transparent",
    heading: "text-current",
    body: "text-current opacity-85",
    bullet: "marker:text-current",
    border: "",
  },
};

const HEADLINE_SIZE_CLASSES: Record<NoteTextSize, string> = {
  sm: "text-2xl sm:text-3xl leading-tight",
  md: "text-3xl sm:text-4xl leading-[1.1]",
  lg: "text-4xl sm:text-5xl leading-[1.06]",
  xl: "text-5xl sm:text-6xl leading-[1.02]",
};

const SIMPLE_TEXT_SIZE_CLASSES: Record<NoteTextSize, string> = {
  sm: "text-sm leading-relaxed",
  md: "text-base leading-relaxed",
  lg: "text-lg sm:text-xl leading-relaxed",
  xl: "text-xl sm:text-2xl leading-snug",
};

export function NoteCard({ note, expanded = false }: NoteCardProps) {
  const kind = note.kind ?? "note";
  const textSize: NoteTextSize = note.textSize ?? "md";
  const tone = TONE_CLASSES[note.tone] ?? TONE_CLASSES.cream;
  const font = NOTE_FONT_META[note.fontFamily];
  const isBebas = note.fontFamily === "bebas";
  const isMono = note.fontFamily === "mono";
  const isTransparent = note.tone === "transparent";

  const alignClasses =
    note.align === "center"
      ? "items-center text-center"
      : note.align === "right"
        ? "items-end text-right"
        : "items-start text-left";

  // 1. Standalone Headline mode (titular limpio acompañando las fotos)
  if (kind === "headline") {
    return (
      <div
        data-preserve-palette={isTransparent ? undefined : "true"}
        style={{ fontFamily: font.familyVar }}
        className={`flex h-full w-full flex-col justify-center overflow-hidden ${tone.bg} ${tone.border} ${
          isTransparent
            ? expanded
              ? "min-h-[30dvh] px-4 py-8"
              : "px-2 py-5 sm:px-4 sm:py-6"
            : expanded
              ? "min-h-[40dvh] p-8 sm:p-14"
              : "p-6 sm:p-8"
        } ${alignClasses}`}
      >
        <p
          className={`w-full whitespace-pre-line font-normal tracking-tight ${
            isBebas ? "tracking-[0.06em]" : ""
          } ${HEADLINE_SIZE_CLASSES[textSize]} ${tone.heading}`}
        >
          {note.body}
        </p>
      </div>
    );
  }

  // 2. Simple accompanying text mode (texto simple junto a fotos)
  if (kind === "simple_text") {
    return (
      <div
        data-preserve-palette={isTransparent ? undefined : "true"}
        style={{ fontFamily: font.familyVar }}
        className={`flex h-full w-full flex-col justify-center overflow-hidden ${tone.bg} ${tone.border} ${
          isTransparent
            ? expanded
              ? "min-h-[30dvh] px-4 py-8"
              : "px-2 py-4 sm:px-4 sm:py-5"
            : expanded
              ? "min-h-[40dvh] p-8 sm:p-14"
              : "p-6 sm:p-8"
        } ${alignClasses}`}
      >
        <p
          className={`w-full max-w-3xl whitespace-pre-line ${SIMPLE_TEXT_SIZE_CLASSES[textSize]} ${tone.body}`}
        >
          {note.body}
        </p>
      </div>
    );
  }

  // 3. Full typographic Note mode (H1, H2, H3, lists, paragraphs)
  const blocks = parseNoteBlocks(note.body);
  const h1Size = expanded
    ? isBebas
      ? "text-5xl sm:text-6xl tracking-[0.06em] leading-[0.98]"
      : "text-4xl sm:text-5xl leading-[1.08] tracking-tight"
    : isBebas
      ? "text-3xl sm:text-4xl tracking-[0.06em] leading-[1.02]"
      : isMono
        ? "text-xl sm:text-2xl leading-snug tracking-tight"
        : "text-2xl sm:text-3xl leading-[1.12] tracking-tight";

  const h2Size = expanded
    ? isBebas
      ? "text-3xl tracking-[0.05em] leading-tight"
      : "text-2xl leading-snug"
    : isBebas
      ? "text-2xl tracking-[0.05em] leading-tight"
      : isMono
        ? "text-base font-medium leading-snug"
        : "text-lg sm:text-xl leading-snug";

  const h3Size = expanded
    ? "text-xs uppercase tracking-[0.18em] opacity-75"
    : "text-[11px] uppercase tracking-[0.16em] opacity-75";

  const bodyFontStyle = isBebas
    ? { fontFamily: "var(--font-note-helvetica)" }
    : { fontFamily: font.familyVar };

  return (
    <div
      data-preserve-palette={isTransparent ? undefined : "true"}
      style={{ fontFamily: font.familyVar }}
      className={`flex h-full w-full flex-col justify-center overflow-hidden ${tone.bg} ${tone.border} ${
        expanded ? "min-h-[44dvh] p-8 sm:p-14" : "p-6 sm:p-8"
      } ${alignClasses}`}
    >
      <div
        className={`w-full space-y-2.5 overflow-hidden ${
          expanded ? "max-w-2xl space-y-4" : ""
        }`}
      >
        {blocks.map((block, idx) => {
          if (block.type === "h1") {
            return (
              <h1
                key={idx}
                className={`font-normal ${h1Size} ${tone.heading}`}
              >
                {block.text}
              </h1>
            );
          }

          if (block.type === "h2") {
            return (
              <h2
                key={idx}
                className={`font-normal ${h2Size} ${tone.heading} ${
                  note.fontFamily === "bodoni" || note.fontFamily === "garamond"
                    ? "italic"
                    : ""
                }`}
              >
                {block.text}
              </h2>
            );
          }

          if (block.type === "h3") {
            return (
              <h3
                key={idx}
                style={bodyFontStyle}
                className={`font-medium ${h3Size} ${tone.heading}`}
              >
                {block.text}
              </h3>
            );
          }

          if (block.type === "ul") {
            return (
              <ul
                key={idx}
                style={bodyFontStyle}
                className={`list-disc space-y-1 pl-4 ${
                  expanded ? "text-base leading-relaxed" : "text-sm leading-snug"
                } ${tone.body} ${tone.bullet} ${
                  note.align === "center" ? "inline-block text-left" : ""
                }`}
              >
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{item}</li>
                ))}
              </ul>
            );
          }

          return (
            <p
              key={idx}
              style={bodyFontStyle}
              className={`${
                expanded
                  ? "text-base leading-relaxed sm:text-lg"
                  : isMono
                    ? "text-xs leading-relaxed sm:text-sm"
                    : "text-sm leading-relaxed"
              } ${tone.body}`}
            >
              {block.text}
            </p>
          );
        })}
      </div>
    </div>
  );
}
