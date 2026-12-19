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
  if (popped) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1.5, r * 1.02, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = shade(color, -28);
    ctx.fill();
    const well = ctx.createRadialGradient(x - r * 0.08, y - r * 0.05, r * 0.08, x, y + r * 0.18, r * 0.82);
    well.addColorStop(0, shade(color, -78));
    well.addColorStop(0.55, shade(color, -48));
    well.addColorStop(1, shade(color, -18));
    ctx.beginPath();
    ctx.ellipse(x, y + 2.2, r * 0.74, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = well;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.28, r * 0.42, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.shadowColor = "rgba(92, 58, 52, 0.34)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.arc(x, y + 1.6, r, 0, Math.PI * 2);
  ctx.fillStyle = shade(color, -34);
  ctx.fill();
  ctx.shadowColor = "transparent";

  const grad = ctx.createRadialGradient(x - r * 0.38, y - r * 0.46, r * 0.04, x + r * 0.1, y + r * 0.2, r * 1.02);
  grad.addColorStop(0, "#ffffff");
  grad.addColorStop(0.12, shade(color, 62));
  grad.addColorStop(0.42, shade(color, 16));
  grad.addColorStop(0.78, color);
  grad.addColorStop(1, shade(color, -32));
  ctx.beginPath();
  ctx.arc(x, y, r * 0.98, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(x - r * 0.32, y - r * 0.38, r * 0.34, r * 0.18, -0.55, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + r * 0.26, y + r * 0.32, r * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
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
  const shadow = silhouetteStamp(shape, "rgba(92, 64, 58, 0.28)");
  const rim = silhouetteStamp(shape, accent);
  ctx.save();
  ctx.shadowColor = "rgba(110, 78, 70, 0.22)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 10;
  ctx.drawImage(shadow, 2, 10);
  ctx.restore();

  for (let dx = -5; dx <= 5; dx++) {
    for (let dy = -5; dy <= 6; dy++) {
      if (dx * dx + dy * dy > 28) continue;
      ctx.drawImage(rim, dx, dy + 1);
    }
  }

  ctx.save();
  ctx.beginPath();
  shape.draw(ctx);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 16, 0, 270);
  g.addColorStop(0, shade(fill, 36));
  g.addColorStop(0.38, fill);
  g.addColorStop(1, shade(fill, -22));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SHAPE_BOX.w, SHAPE_BOX.h);
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(112, 72, 78, 30, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = shade(fill, -40);
  ctx.beginPath();
  ctx.ellipse(168, 230, 90, 28, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  shape.paint?.(ctx);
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
  shape.decorate?.(ctx);
}

function drawPieceBody(ctx: CanvasRenderingContext2D, shape: ShapeDef, piece: PieceDef): void {
  ctx.save();
  pathPoly(ctx, piece.polygon);
  ctx.clip();
  drawSoftBody(ctx, shape, piece.tint, shade(piece.tint, -32));
  for (const bubble of bubblesForPiece(shape, piece)) {
    drawBubble(ctx, bubble, false);
  }
  shape.decorate?.(ctx);
  ctx.beginPath();
  shape.draw(ctx);
  ctx.clip();
  pathPoly(ctx, piece.polygon);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  ctx.stroke();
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
  ctx.globalAlpha = 0.88;
  drawSoftBody(ctx, shape, shape.fill, shape.accent);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.92;
  shape.decorate?.(ctx);
  ctx.restore();

  for (const piece of shape.pieces) {
    if (!placed.has(piece.id)) continue;
    drawPieceBody(ctx, shape, piece);
  }

  for (const piece of shape.pieces) {
    if (placed.has(piece.id)) continue;
    for (const bubble of bubblesForPiece(shape, piece)) {
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.r * 0.92, 0, Math.PI * 2);
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = "rgba(176, 118, 122, 0.9)";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  return canvas;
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

export function renderPiece(
  shape: ShapeDef,
  piece: PieceDef,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const b = pieceBounds(piece);
  const pad = 28;
  const width = Math.ceil(b.maxX - b.minX + pad * 2);
  const height = Math.ceil(b.maxY - b.minY + pad * 2);
  const raw = document.createElement("canvas");
  raw.width = Math.max(8, width);
  raw.height = Math.max(8, height);
  const ctx = raw.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");

  ctx.save();
  ctx.translate(pad - b.minX, pad - b.minY);
  ctx.shadowColor = "rgba(110, 80, 70, 0.28)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 6;
  drawPieceBody(ctx, shape, piece);
  ctx.restore();

  const canvas = tightCanvas(raw, 8);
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
  sky.addColorStop(0.38, "#FFF3DE");
  sky.addColorStop(0.62, "#F3F8F1");
  sky.addColorStop(1, "#D7EFE4");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width * 0.5, 40, 10, width * 0.5, 80, 220);
  glow.addColorStop(0, "rgba(255,255,255,0.55)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height * 0.45);

  const hill = (y: number, color: string, amp: number) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, y);
    for (let x = 0; x <= width; x += 12) {
      ctx.lineTo(x, y + Math.sin(x / 58) * amp + Math.sin(x / 23) * (amp * 0.25));
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  hill(height * 0.5, "#F7FCF8", 16);
  hill(height * 0.6, "#E7F6EE", 18);
  hill(height * 0.72, "#D7EFE4", 14);
  hill(height * 0.84, "#CDEADB", 10);
  hill(height * 0.93, "#C3E4D2", 6);

  const cloud = (x: number, y: number, s: number) => {
    ctx.save();
    ctx.shadowColor = "rgba(150, 164, 156, 0.22)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.beginPath();
    ctx.ellipse(x, y, 38 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 26 * s, y + 4, 26 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 24 * s, y + 5, 22 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 4 * s, y - 10 * s, 20 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  cloud(64, 118, 1.08);
  cloud(width - 70, 148, 0.98);
  cloud(width * 0.5, 86, 0.58);
  cloud(width * 0.22, 188, 0.42);
  cloud(width * 0.78, 214, 0.38);

  const flower = (x: number, y: number, petal: string, scale = 1) => {
    ctx.strokeStyle = "#8FCBAA";
    ctx.lineWidth = 2.4 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y + 6 * scale);
    ctx.quadraticCurveTo(x + 3 * scale, y + 18 * scale, x, y + 30 * scale);
    ctx.stroke();
    ctx.fillStyle = petal;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(a) * 8 * scale,
        y + Math.sin(a) * 8 * scale,
        7.2 * scale,
        7.2 * scale,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = "#F6D98A";
    ctx.beginPath();
    ctx.arc(x, y, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(x - 1.2 * scale, y - 1.2 * scale, 1.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  };
  flower(28, height - 78, "#F7B7C8", 1.05);
  flower(64, height - 48, "#D7C6F0", 0.9);
  flower(104, height - 70, "#F6D98A", 0.82);
  flower(width - 34, height - 80, "#F6D98A", 1);
  flower(width - 74, height - 46, "#F7B7C8", 0.92);
  flower(width - 116, height - 68, "#D7C6F0", 0.8);
  flower(148, height * 0.58, "#F7B7C8", 0.55);
  flower(width - 150, height * 0.62, "#D7C6F0", 0.5);

  return canvas;
}

export function renderTrayCloud(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  ctx.save();
  ctx.shadowColor = "rgba(130, 150, 140, 0.28)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = "rgba(255,255,255,0.98)";
  const plateY = height * 0.62;
  ctx.beginPath();
  ctx.ellipse(width * 0.5, plateY, width * 0.46, height * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(width * 0.2, plateY + 4, width * 0.16, height * 0.2, 0, 0, Math.PI * 2);
  ctx.ellipse(width * 0.8, plateY + 4, width * 0.16, height * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  ctx.ellipse(width * 0.5, plateY - height * 0.08, width * 0.28, height * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

export function renderGlow(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  const g = ctx.createRadialGradient(width / 2, height / 2, 16, width / 2, height / 2, width * 0.5);
  g.addColorStop(0, "rgba(255, 248, 210, 1)");
  g.addColorStop(0.38, "rgba(255, 226, 140, 0.72)");
  g.addColorStop(0.72, "rgba(255, 232, 170, 0.28)");
  g.addColorStop(1, "rgba(255, 232, 170, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  return canvas;
}
