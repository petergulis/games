export const POINTS_PER_PIECE = 10;
export const POINTS_PER_BUBBLE = 1;
export const POINTS_PER_SHAPE = 5;

export function scoreAfterPiece(score: number): number {
  return score + POINTS_PER_PIECE;
}

export function scoreAfterBubble(score: number): number {
  return score + POINTS_PER_BUBBLE;
}

export function scoreAfterShape(score: number): number {
  return score + POINTS_PER_SHAPE;
}

export function nextBest(best: number, score: number): number {
  return Math.max(best, score);
}
