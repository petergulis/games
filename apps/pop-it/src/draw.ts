import type { Bubble, PieceDef, Point, ShapeDef } from "./shapes";
import { SHAPE_BOX, pieceBounds, pointInPoly } from "./shapes";

function pathPoly(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  if (!pts[0]) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
  ctx.closePath();
}

function shade(hex: string, amount: number): string {
  const n = hex.replace("#", "");
  const num = parseInt(n, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

export function drawBubble(ctx: CanvasRenderingContext2D, bubble: Bubble, popped: boolean): void {
  const { x, y, r, color } = bubble;
  ctx.save();
  ctx.shadowColor = "rgba(90, 60, 60, 0.18)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  if (popped) {
    ctx.beginPath();
    ctx.ellipse(x, y + 2, r * 0.9, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(color, -36);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r * 0.52, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(color, -58);
    ctx.fill();
    ctx.restore();
    return;
  }
  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.38, r * 0.08, x, y + r * 0.1, r);
  grad.addColorStop(0, shade(color, 48));
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, shade(color, -28));
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.28, y - r * 0.34, r * 0.3, r * 0.16, -0.55, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.fill();
  ctx.restore();
}

function silhouetteStamp(shape: ShapeDef, color: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SHAPE_BOX.w;
  canvas.height = SHAPE_BOX.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  ctx.beginPath();
  shape.draw(ctx);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

function drawSoftBody(
  ctx: CanvasRenderingContext2D,
  shape: ShapeDef,
  fill: string,
  accent: string,
): void {
  const rim = silhouetteStamp(shape, accent);
  ctx.save();
  ctx.shadowColor = "rgba(120, 90, 80, 0.2)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(rim, 0, 6);
  ctx.restore();
  for (let dx = -4; dx <= 4; dx++) {
    for (let dy = -4; dy <= 4; dy++) {
      if (dx * dx + dy * dy > 18) continue;
      ctx.drawImage(rim, dx, dy);
    }
  }

  ctx.save();
  ctx.beginPath();
  shape.draw(ctx);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 20, 0, 260);
  g.addColorStop(0, shade(fill, 30));
  g.addColorStop(0.42, fill);
  g.addColorStop(1, shade(fill, -16));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SHAPE_BOX.w, SHAPE_BOX.h);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(118, 78, 70, 28, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function bubblesForPiece(shape: ShapeDef, piece: PieceDef): Bubble[] {
  return shape.bubbles.filter((bubble) => pointInPoly(bubble, piece.polygon));
}

export function drawToy(
  ctx: CanvasRenderingContext2D,
  shape: ShapeDef,
  options: { popped?: Set<number> } = {},
): void {
  drawSoftBody(ctx, shape, shape.fill, shape.accent);
  const popped = options.popped ?? new Set<number>();
  shape.bubbles.forEach((bubble, i) => drawBubble(ctx, bubble, popped.has(i)));
}

function drawPieceBody(ctx: CanvasRenderingContext2D, shape: ShapeDef, piece: PieceDef): void {
  ctx.save();
  pathPoly(ctx, piece.polygon);
  ctx.clip();
  drawSoftBody(ctx, shape, piece.tint, shade(piece.tint, -28));
  for (const bubble of bubblesForPiece(shape, piece)) {
    drawBubble(ctx, bubble, false);
  }
  ctx.restore();
}

export function renderFullToy(shape: ShapeDef, popped?: Set<number>): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SHAPE_BOX.w;
  canvas.height = SHAPE_BOX.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  drawToy(ctx, shape, { popped });
  return canvas;
}

export function renderPuzzleToy(shape: ShapeDef, placed: Set<string>): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SHAPE_BOX.w;
  canvas.height = SHAPE_BOX.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");

  ctx.save();
  ctx.globalAlpha = 0.72;
  drawSoftBody(ctx, shape, "#F8E7D8", "#E4C4B2");
  ctx.restore();

  for (const piece of shape.pieces) {
    if (!placed.has(piece.id)) continue;
    drawPieceBody(ctx, shape, piece);
  }

  for (const piece of shape.pieces) {
    if (placed.has(piece.id)) continue;
    for (const bubble of bubblesForPiece(shape, piece)) {
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(168, 112, 118, 0.88)";
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  return canvas;
}

export function renderPiece(
  shape: ShapeDef,
  piece: PieceDef,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const b = pieceBounds(piece);
  const pad = 22;
  const width = Math.ceil(b.maxX - b.minX + pad * 2);
  const height = Math.ceil(b.maxY - b.minY + pad * 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(8, width);
  canvas.height = Math.max(8, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");

  ctx.save();
  ctx.translate(pad - b.minX, pad - b.minY);
  ctx.shadowColor = "rgba(110, 80, 70, 0.22)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;
  drawPieceBody(ctx, shape, piece);
  ctx.restore();

  return { canvas, width: canvas.width, height: canvas.height };
}

export function renderBackground(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#FFF6E8");
  sky.addColorStop(0.55, "#FFF3DC");
  sky.addColorStop(1, "#D7EFE4");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const hill = (y: number, color: string, amp: number) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, y);
    for (let x = 0; x <= width; x += 20) {
      ctx.lineTo(x, y + Math.sin(x / 70) * amp);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  hill(height * 0.58, "#E5F5EC", 12);
  hill(height * 0.68, "#D7EFE4", 16);
  hill(height * 0.8, "#CDEADB", 10);

  const cloud = (x: number, y: number, s: number) => {
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.ellipse(x, y, 34 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 22 * s, y + 2, 24 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 20 * s, y + 4, 20 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  cloud(70, 96, 1);
  cloud(width - 80, 124, 0.9);
  cloud(width * 0.55, 74, 0.6);

  const flower = (x: number, y: number, petal: string) => {
    ctx.fillStyle = petal;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#F6D98A";
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  };
  flower(36, height - 48, "#F7B7C8");
  flower(78, height - 28, "#D7C6F0");
  flower(width - 42, height - 52, "#F6D98A");
  flower(width - 88, height - 30, "#F7B7C8");

  return canvas;
}

export function renderTrayCloud(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  const blobs = [
    [width * 0.5, height * 0.58, width * 0.46, height * 0.34],
    [width * 0.22, height * 0.55, width * 0.2, height * 0.28],
    [width * 0.78, height * 0.55, width * 0.2, height * 0.28],
    [width * 0.34, height * 0.38, width * 0.18, height * 0.24],
    [width * 0.66, height * 0.38, width * 0.18, height * 0.24],
    [width * 0.5, height * 0.32, width * 0.2, height * 0.22],
  ] as const;
  for (const [x, y, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}
