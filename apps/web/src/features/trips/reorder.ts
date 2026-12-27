export function reorderItems<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) return [...items];
  next.splice(toIndex, 0, moved);
  return next;
}

export function swapItems<T>(
  items: readonly T[],
  indexA: number,
  indexB: number,
): T[] {
  if (
    indexA < 0 ||
    indexB < 0 ||
    indexA >= items.length ||
    indexB >= items.length ||
    indexA === indexB
  ) {
    return [...items];
  }

  const next = [...items];
  const a = next[indexA];
  const b = next[indexB];
  if (a === undefined || b === undefined) return [...items];
  next[indexA] = b;
  next[indexB] = a;
  return next;
}

export function insertRelativeTo<T>(
  items: readonly T[],
  fromIndex: number,
  targetIndex: number,
  position: "before" | "after",
): T[] {
  if (
    fromIndex < 0 ||
    targetIndex < 0 ||
    fromIndex >= items.length ||
    targetIndex >= items.length ||
    fromIndex === targetIndex
  ) {
    return [...items];
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) return [...items];

  const adjustedTarget = fromIndex < targetIndex ? targetIndex - 1 : targetIndex;
  const insertIndex = position === "before" ? adjustedTarget : adjustedTarget + 1;
  next.splice(insertIndex, 0, moved);
  return next;
}
