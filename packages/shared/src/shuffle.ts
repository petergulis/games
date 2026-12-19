/** Fisher–Yates. Pri ďalšom kole nezačne tvarom, ktorým predchádzajúce skončilo. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = a;
  }
  return copy;
}

export function nextRound<T extends { id: string }>(
  shapes: readonly T[],
  previousLastId: string | undefined,
  random: () => number = Math.random,
): T[] {
  if (shapes.length === 0) return [];
  let order = shuffle(shapes, random);
  if (previousLastId && order[0]?.id === previousLastId && shapes.length > 1) {
    order = shuffle(shapes, random);
    if (order[0]?.id === previousLastId) {
      const swapWith = order.findIndex((shape) => shape.id !== previousLastId);
      if (swapWith > 0) {
        const first = order[0]!;
        order[0] = order[swapWith]!;
        order[swapWith] = first;
      }
    }
  }
  return order;
}
