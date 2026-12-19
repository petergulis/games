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
  if (popped) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, r * 0.92, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(color, -28);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + 2, r * 0.55, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(color, -48);
    ctx.fill();
    return;
  }
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, shade(color, 36));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shade(color, -22));
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - r * 0.28, y - r * 0.32, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fill();
}

function fillSilhouette(ctx: CanvasRenderingContext2D, shape: ShapeDef): void {
  ctx.beginPath();
  shape.draw(ctx);
  ctx.fillStyle = shape.fill;
  ctx.fill();
  ctx.beginPath();
  shape.draw(ctx);
  ctx.lineWidth = 8;
  ctx.lineJoin = "round";
  ctx.strokeStyle = shape.accent;
  ctx.stroke();
}

export function drawToy(
  ctx: CanvasRenderingContext2D,
  shape: ShapeDef,
  options: {
    popped?: Set<number>;
    missingPieces?: Set<string>;
    ghostSlots?: boolean;
  } = {},
): void {
  ctx.save();
  ctx.shadowColor = "rgba(120, 90, 80, 0.18)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  fillSilhouette(ctx, shape);
  ctx.restore();
  fillSilhouette(ctx, shape);

  const popped = options.popped ?? new Set<number>();
  shape.bubbles.forEach((bubble, i) => {
    const owner = shape.pieces.find((piece) => pointInPoly(bubble, piece.polygon));
    if (owner && options.missingPieces?.has(owner.id)) {
      if (options.ghostSlots) {
        ctx.beginPath();
        ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      return;
    }
    drawBubble(ctx, bubble, popped.has(i));
  });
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
  ctx.globalAlpha = 0.28;
  drawToy(ctx, shape);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  shape.draw(ctx);
  ctx.lineWidth = 7;
  ctx.strokeStyle = shape.accent;
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.restore();

  for (const piece of shape.pieces) {
    if (!placed.has(piece.id)) continue;
    ctx.save();
    pathPoly(ctx, piece.polygon);
    ctx.clip();
    drawToy(ctx, shape);
    ctx.restore();
  }

  for (const piece of shape.pieces) {
    if (placed.has(piece.id)) continue;
    shape.bubbles.forEach((bubble) => {
      if (!pointInPoly(bubble, piece.polygon)) return;
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(196, 150, 150, 0.7)";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
    });
  }

  return canvas;
}

export function renderPiece(
  shape: ShapeDef,
  piece: PieceDef,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const b = pieceBounds(piece);
  const pad = 16;
  const width = Math.ceil(b.maxX - b.minX + pad * 2);
  const height = Math.ceil(b.maxY - b.minY + pad * 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(8, width);
  canvas.height = Math.max(8, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");

  ctx.save();
  ctx.translate(pad - b.minX, pad - b.minY);
  pathPoly(ctx, piece.polygon);
  ctx.clip();
  drawToy(ctx, shape);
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
  hill(height * 0.62, "#E5F5EC", 10);
  hill(height * 0.7, "#D7EFE4", 14);
  hill(height * 0.8, "#CDEADB", 8);

  const cloud = (x: number, y: number, s: number) => {
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.beginPath();
    ctx.ellipse(x, y, 34 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 22 * s, y + 2, 24 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 20 * s, y + 4, 20 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  cloud(70, 90, 1);
  cloud(width - 80, 120, 0.9);
  cloud(width * 0.55, 70, 0.6);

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
