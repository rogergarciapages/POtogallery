"use client";

import {
  parseNoteContent,
  type NoteAlign,
  type NoteContent,
  type NoteTone,
  type NoteTypography,
} from "@potoalbum/album-schema";
import {
  AlignCenter,
  AlignLeft,
  List,
  Loader2,
  Trash2,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { NOTE_FONT_META, NoteCard } from "@/features/trips/NoteCard";

interface NoteComposerProps {
  initialNote?: NoteContent;
  initialCaption?: string;
  mode: "create" | "edit";
  saving: boolean;
  onSave: (note: NoteContent, caption: string) => void;
  onDelete?: () => void;
  onClose: () => void;
}

const TONE_OPTIONS: Array<{ id: NoteTone; label: string; swatch: string }> = [
  { id: "paper", label: "Papel", swatch: "bg-white border-stone-300" },
  { id: "cream", label: "Crema", swatch: "bg-[#f4efe4] border-[#d7ccb7]" },
  { id: "ink", label: "Tinta", swatch: "bg-[#1a1816] border-stone-700" },
  { id: "sage", label: "Salvia", swatch: "bg-[#e7ece5] border-[#bac8b7]" },
  {
    id: "terracotta",
    label: "Terracota",
    swatch: "bg-[#f2e2d5] border-[#d6b297]",
  },
];

const DEFAULT_SAMPLE_BODY =
  "### Día 2 · Notas del camino\n# Café frente al mar\nParamos sin prisa antes de que abriera el puerto.\n- Luz suave de octubre\n- Ni un alma en la cala\n- Volveremos seguro";

export function NoteComposer({
  initialNote,
  initialCaption = "",
  mode,
  saving,
  onSave,
  onDelete,
  onClose,
}: NoteComposerProps) {
  const [body, setBody] = useState(initialNote?.body ?? DEFAULT_SAMPLE_BODY);
  const [fontFamily, setFontFamily] = useState<NoteTypography>(
    initialNote?.fontFamily ?? "bodoni",
  );
  const [tone, setTone] = useState<NoteTone>(initialNote?.tone ?? "cream");
  const [align, setAlign] = useState<NoteAlign>(initialNote?.align ?? "left");
  const [caption, setCaption] = useState(initialCaption);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const insertPrefix = (prefix: string) => {
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => `${prev}\n${prefix}`);
      return;
    }

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = body.slice(0, start);
    const selected = body.slice(start, end);
    const after = body.slice(end);
    const needsNewline = before.length > 0 && !before.endsWith("\n");
    const insertion = `${needsNewline ? "\n" : ""}${prefix}${selected || ""}`;
    const nextValue = `${before}${insertion}${after}`;
    setBody(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursor = before.length + insertion.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const previewNote: NoteContent = {
    body: body.trim() || "# Tu nota aquí",
    fontFamily,
    tone,
    align,
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = body.trim();
    if (!cleaned) return;
    const validated = parseNoteContent({
      body: cleaned,
      fontFamily,
      tone,
      align,
    });
    onSave(validated, caption.trim());
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={mode === "create" ? "Nueva nota tipográfica" : "Editar nota"}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: controls + text editor */}
        <div className="space-y-4 lg:col-span-7">
          {/* Typography selector */}
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
              Tipografía clásica
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {(Object.keys(NOTE_FONT_META) as NoteTypography[]).map((key) => {
                const meta = NOTE_FONT_META[key];
                const active = fontFamily === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFontFamily(key)}
                    className={`cursor-pointer rounded-2xl border px-3 py-2 text-left transition-colors ${
                      active
                        ? "border-stone-900 bg-stone-900 text-stone-50"
                        : "border-stone-200 bg-stone-50/70 text-stone-800 hover:border-stone-400"
                    }`}
                  >
                    <span
                      style={{ fontFamily: meta.familyVar }}
                      className="block text-base leading-tight"
                    >
                      {meta.label}
                    </span>
                    <span
                      className={`mt-0.5 block text-[10px] ${
                        active ? "text-stone-300" : "text-stone-500"
                      }`}
                    >
                      {meta.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tone & Alignment */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                Papel / fondo
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {TONE_OPTIONS.map(({ id, label, swatch }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTone(id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      tone === id
                        ? "border-stone-900 bg-stone-900 text-stone-50"
                        : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
                    }`}
                  >
                    <span
                      className={`h-3 w-3 rounded-full border ${swatch}`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                Alineación
              </p>
              <div className="mt-1.5 flex rounded-full bg-stone-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setAlign("left")}
                  aria-label="Alinear a la izquierda"
                  className={`cursor-pointer rounded-full px-2.5 py-1.5 ${
                    align === "left"
                      ? "bg-white text-stone-900 shadow-xs"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                >
                  <AlignLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setAlign("center")}
                  aria-label="Centrar texto"
                  className={`cursor-pointer rounded-full px-2.5 py-1.5 ${
                    align === "center"
                      ? "bg-white text-stone-900 shadow-xs"
                      : "text-stone-500 hover:text-stone-900"
                  }`}
                >
                  <AlignCenter className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Quick semantic format buttons */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="note-body-textarea"
                className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500"
              >
                Contenido (H1, H2, H3, párrafos y listas)
              </label>
              <div className="flex items-center gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => insertPrefix("# ")}
                  className="cursor-pointer rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 font-semibold text-stone-700 hover:border-stone-400 hover:bg-white"
                >
                  H1
                </button>
                <button
                  type="button"
                  onClick={() => insertPrefix("## ")}
                  className="cursor-pointer rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 font-semibold text-stone-700 hover:border-stone-400 hover:bg-white"
                >
                  H2
                </button>
                <button
                  type="button"
                  onClick={() => insertPrefix("### ")}
                  className="cursor-pointer rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 font-semibold text-stone-700 hover:border-stone-400 hover:bg-white"
                >
                  H3
                </button>
                <button
                  type="button"
                  onClick={() => insertPrefix("- ")}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 font-medium text-stone-700 hover:border-stone-400 hover:bg-white"
                >
                  <List className="h-3 w-3" aria-hidden="true" />
                  <span>Lista</span>
                </button>
              </div>
            </div>

            <textarea
              ref={textareaRef}
              id="note-body-textarea"
              required
              rows={6}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="# Titular&#10;## Subtítulo&#10;Texto sencillo...&#10;- Primer punto&#10;- Segundo punto"
              className="mt-2 w-full rounded-2xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 font-mono text-xs leading-relaxed text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="note-caption-input"
              className="block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500"
            >
              Pie opcional (aparece debajo de la tarjeta)
            </label>
            <input
              id="note-caption-input"
              type="text"
              maxLength={120}
              placeholder="Ej. Nota del día 2 (puedes dejarlo vacío)"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-900 focus:bg-white"
            />
          </div>
        </div>

        {/* Right: live editorial preview */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
              Vista previa en galería
            </p>
            <div className="mt-2 aspect-[4/3] w-full overflow-hidden rounded-2xl shadow-xs">
              <NoteCard note={previewNote} />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {mode === "edit" && onDelete ? (
              <button
                type="button"
                disabled={saving}
                onClick={onDelete}
                className="inline-flex cursor-pointer items-center gap-1 text-xs text-red-600 hover:text-red-800"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Eliminar nota</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-full border border-stone-200 px-4 py-2 text-xs text-stone-600 hover:text-stone-900"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !body.trim()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-stone-900 px-5 py-2 text-xs font-medium text-stone-50 hover:bg-stone-800 disabled:opacity-60"
              >
                {saving && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {mode === "create" ? "Añadir a la galería" : "Guardar nota"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
