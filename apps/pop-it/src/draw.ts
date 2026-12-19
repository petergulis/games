import { bubblePalette } from "@games/shared";
import { artImage } from "./art";
import { SHAPE_BOX, pieceBounds, toyCanvas, type Bubble, type PieceDef, type ShapeDef } from "./shapes";

function bubbleIndex(color: string): number {
  const index = bubblePalette.indexOf(color as (typeof bubblePalette)[number]);
  return (index >= 0 ? index : 0) % 6;
}

function drawBubbleSprite(ctx: CanvasRenderingContext2D, bubble: Bubble, popped: boolean): void {
  const sprite = artImage(`bubble-${bubbleIndex(bubble.color) + (popped ? 6 : 0)}`);
  const size = bubble.r * 2.35;
  ctx.drawImage(sprite, bubble.x - size / 2, bubble.y - size / 2, size, size);
}

function pathPoly(ctx: CanvasRenderingContext2D, piece: PieceDef): void {
  const pts = piece.polygon;
  if (!pts[0]) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
  ctx.closePath();
}

function bubblesForPiece(shape: ShapeDef, piece: PieceDef): Bubble[] {
  return shape.bubbles.filter((bubble) => bubble.pieceId === piece.id);
}

function drawToy(ctx: CanvasRenderingContext2D, shape: ShapeDef): void {
  ctx.drawImage(toyCanvas(shape.id), 0, 0);
}

function drawPieceArt(
  ctx: CanvasRenderingContext2D,
  shape: ShapeDef,
  piece: PieceDef,
  withBubbles: boolean,
): void {
  ctx.save();
  if (piece.mask) {
    const layer = document.createElement("canvas");
    layer.width = SHAPE_BOX.w;
    layer.height = SHAPE_BOX.h;
    const layerCtx = layer.getContext("2d");
    if (!layerCtx) throw new Error("Canvas 2D nie je dostupný");
    drawToy(layerCtx, shape);
    layerCtx.globalCompositeOperation = "destination-in";
    layerCtx.drawImage(piece.mask, 0, 0);
    ctx.drawImage(layer, 0, 0);
  } else {
    pathPoly(ctx, piece);
    ctx.clip();
    drawToy(ctx, shape);
  }
  if (withBubbles) {
    for (const bubble of bubblesForPiece(shape, piece)) drawBubbleSprite(ctx, bubble, false);
  }
  ctx.restore();
}

function tightCanvas(source: HTMLCanvasElement, pad: number): HTMLCanvasElement {
  const ctx = source.getContext("2d");
  if (!ctx) return source;
  const { data, width, height } = ctx.getImageData(0, 0, source.width, source.height);
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! > 10) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < minX) return source;
  const canvas = document.createElement("canvas");
  canvas.width = maxX - minX + 1 + pad * 2;
  canvas.height = maxY - minY + 1 + pad * 2;
  const out = canvas.getContext("2d");
  if (!out) return source;
  out.drawImage(source, pad - minX, pad - minY);
  return canvas;
}

export function renderFullToy(shape: ShapeDef, popped?: Set<number>): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SHAPE_BOX.w;
  canvas.height = SHAPE_BOX.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  drawToy(ctx, shape);
  shape.bubbles.forEach((bubble, index) => {
    const isPopped = popped?.has(index) ?? false;
    if (isPopped) {
      if (!shape.socketed) drawBubbleSprite(ctx, bubble, true);
      return;
    }
    drawBubbleSprite(ctx, bubble, false);
  });
  return canvas;
}

export function renderPuzzleToy(shape: ShapeDef, placed: Set<string>): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SHAPE_BOX.w;
  canvas.height = SHAPE_BOX.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");

  ctx.save();
  ctx.globalAlpha = 0.34;
  drawToy(ctx, shape);
  ctx.restore();

  for (const piece of shape.pieces) {
    if (!placed.has(piece.id)) continue;
    drawPieceArt(ctx, shape, piece, true);
  }
  return canvas;
}

export function renderPiece(
  shape: ShapeDef,
  piece: PieceDef,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const b = pieceBounds(piece);
  const pad = 18;
  const raw = document.createElement("canvas");
  raw.width = Math.max(8, Math.ceil(b.maxX - b.minX + pad * 2));
  raw.height = Math.max(8, Math.ceil(b.maxY - b.minY + pad * 2));
  const ctx = raw.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  ctx.translate(pad - b.minX, pad - b.minY);
  drawPieceArt(ctx, shape, piece, true);
  const canvas = tightCanvas(raw, 6);
  return { canvas, width: canvas.width, height: canvas.height };
}

export function renderBackground(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  const garden = artImage("garden");
  const scale = Math.max(width / garden.width, height / garden.height);
  const dw = garden.width * scale;
  const dh = garden.height * scale;
  ctx.drawImage(garden, (width - dw) / 2, (height - dh) / 2, dw, dh);
  return canvas;
}

export function renderTrayCloud(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  ctx.drawImage(artImage("tray"), 0, 0, width, height);
  return canvas;
}

export function renderGlow(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  ctx.drawImage(artImage("glow"), 0, 0, width, height);
  return canvas;
}
