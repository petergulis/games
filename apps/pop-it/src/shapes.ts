import { bubblePalette } from "@games/shared";

export type Point = { x: number; y: number };

export type Bubble = {
  x: number;
  y: number;
  r: number;
  color: string;
};

export type PieceDef = {
  id: string;
  polygon: Point[];
  tint: string;
};

export type ShapeDef = {
  id: string;
  name: { sk: string; en: string };
  fill: string;
  accent: string;
  draw: (ctx: CanvasRenderingContext2D) => void;
  pieces: PieceDef[];
  bubbles: Bubble[];
};

const W = 300;
const H = 280;

const PIECE_TINTS = ["#F4A29A", "#8FCBF0", "#C9B6EA", "#F6C7B0", "#BFE3D4"];

function ellipsePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.moveTo(cx + rx, cy);
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}

function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
): void {
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    const px = cx + x * s;
    const py = cy + y * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function polygonPath(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  if (!pts[0]) return;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
  ctx.closePath();
}

function silhouetteCanvas(draw: (ctx: CanvasRenderingContext2D) => void): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  ctx.fillStyle = "#000";
  ctx.beginPath();
  draw(ctx);
  ctx.fill();
  return ctx.getImageData(0, 0, W, H);
}

function inside(data: ImageData, x: number, y: number): boolean {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return false;
  return data.data[(iy * W + ix) * 4 + 3]! > 20;
}

function silhouetteBounds(data: ImageData): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = W;
  let minY = H;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (data.data[(y * W + x) * 4 + 3]! > 20) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  return { minX, minY, maxX, maxY };
}

function bubblesFromMask(data: ImageData, spacing: number, radius: number): Bubble[] {
  const b = silhouetteBounds(data);
  const bubbles: Bubble[] = [];
  let row = 0;
  for (let y = b.minY + radius + 8; y <= b.maxY - radius - 6; y += spacing) {
    const offset = row % 2 === 0 ? 0 : spacing / 2;
    for (let x = b.minX + radius + 8 + offset; x <= b.maxX - radius - 6; x += spacing) {
      if (
        inside(data, x, y) &&
        inside(data, x - radius + 2, y) &&
        inside(data, x + radius - 2, y) &&
        inside(data, x, y - radius + 2) &&
        inside(data, x, y + radius - 2)
      ) {
        bubbles.push({
          x,
          y,
          r: radius,
          color: bubblePalette[bubbles.length % bubblePalette.length]!,
        });
      }
    }
    row += 1;
  }
  return bubbles;
}

function rect(x0: number, y0: number, x1: number, y1: number): Point[] {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ];
}

function splitVertical(
  box: { minX: number; minY: number; maxX: number; maxY: number },
  count: number,
): PieceDef[] {
  const width = (box.maxX - box.minX) / count;
  const pad = 10;
  return Array.from({ length: count }, (_, i) => {
    const x0 = box.minX + i * width - (i === 0 ? pad : 0);
    const x1 = box.minX + (i + 1) * width + (i === count - 1 ? pad : 0);
    return { id: `p${i}`, polygon: rect(x0, box.minY - pad, x1, box.maxY + pad), tint: "" };
  });
}

function splitHorizontal(
  box: { minX: number; minY: number; maxX: number; maxY: number },
  count: number,
): PieceDef[] {
  const height = (box.maxY - box.minY) / count;
  const pad = 10;
  return Array.from({ length: count }, (_, i) => {
    const y0 = box.minY + i * height - (i === 0 ? pad : 0);
    const y1 = box.minY + (i + 1) * height + (i === count - 1 ? pad : 0);
    return { id: `p${i}`, polygon: rect(box.minX - pad, y0, box.maxX + pad, y1), tint: "" };
  });
}

function splitGrid(
  box: { minX: number; minY: number; maxX: number; maxY: number },
  cols: number,
  rows: number,
  limit: number,
): PieceDef[] {
  const w = (box.maxX - box.minX) / cols;
  const h = (box.maxY - box.minY) / rows;
  const pad = 10;
  const pieces: PieceDef[] = [];
  let n = 0;
  for (let r = 0; r < rows && n < limit; r++) {
    for (let c = 0; c < cols && n < limit; c++) {
      const x0 = box.minX + c * w - (c === 0 ? pad : 0);
      const x1 = box.minX + (c + 1) * w + (c === cols - 1 ? pad : 0);
      const y0 = box.minY + r * h - (r === 0 ? pad : 0);
      const y1 = box.minY + (r + 1) * h + (r === rows - 1 ? pad : 0);
      pieces.push({ id: `p${n++}`, polygon: rect(x0, y0, x1, y1), tint: "" });
    }
  }
  return pieces;
}

/** 2 hore + 3 dole: veľké dieliky aj pri piatich kusoch. */
function splitFive(box: { minX: number; minY: number; maxX: number; maxY: number }): PieceDef[] {
  const pad = 10;
  const midY = box.minY + (box.maxY - box.minY) * 0.46;
  const midX = (box.minX + box.maxX) / 2;
  const third = (box.maxX - box.minX) / 3;
  return [
    { id: "p0", polygon: rect(box.minX - pad, box.minY - pad, midX, midY), tint: "" },
    { id: "p1", polygon: rect(midX, box.minY - pad, box.maxX + pad, midY), tint: "" },
    { id: "p2", polygon: rect(box.minX - pad, midY, box.minX + third, box.maxY + pad), tint: "" },
    { id: "p3", polygon: rect(box.minX + third, midY, box.minX + third * 2, box.maxY + pad), tint: "" },
    { id: "p4", polygon: rect(box.minX + third * 2, midY, box.maxX + pad, box.maxY + pad), tint: "" },
  ];
}

type Build = {
  id: string;
  name: { sk: string; en: string };
  fill: string;
  accent: string;
  draw: (ctx: CanvasRenderingContext2D) => void;
  pieceCount: number;
  split: "v" | "h" | "grid" | "five";
  spacing?: number;
};

function buildShape(spec: Build): ShapeDef {
  const mask = silhouetteCanvas(spec.draw);
  const box = silhouetteBounds(mask);
  const pieces = (
    spec.split === "five"
      ? splitFive(box)
      : spec.split === "v"
        ? splitVertical(box, spec.pieceCount)
        : spec.split === "h"
          ? splitHorizontal(box, spec.pieceCount)
          : splitGrid(box, 2, Math.ceil(spec.pieceCount / 2), spec.pieceCount)
  ).map((piece, index) => ({
    ...piece,
    tint: PIECE_TINTS[index % PIECE_TINTS.length]!,
  }));
  return {
    id: spec.id,
    name: spec.name,
    fill: spec.fill,
    accent: spec.accent,
    draw: spec.draw,
    pieces,
    bubbles: bubblesFromMask(mask, spec.spacing ?? 30, 12),
  };
}

export const SHAPE_IDS = [
  "srdce",
  "hviezda",
  "zmrzlina",
  "rybka",
  "auticko",
  "domcek",
  "motyl",
  "jablko",
  "jednorozec",
  "kvet",
] as const;

let cache: ShapeDef[] | null = null;

/** 10 vlastných tvarov. Ďalší tvar sa pridá ďalším záznamom. */
export function getShapes(): ShapeDef[] {
  if (cache) return cache;
  cache = [
    buildShape({
      id: "srdce",
      name: { sk: "Srdce", en: "Heart" },
      fill: "#F4A29A",
      accent: "#E89A90",
      draw: (ctx) => heartPath(ctx, 150, 148, 7.4),
      pieceCount: 2,
      split: "v",
    }),
    buildShape({
      id: "hviezda",
      name: { sk: "Hviezda", en: "Star" },
      fill: "#F6D98A",
      accent: "#E0BE62",
      draw: (ctx) => starPath(ctx, 150, 142, 112, 50),
      pieceCount: 2,
      split: "v",
      spacing: 26,
    }),
    buildShape({
      id: "zmrzlina",
      name: { sk: "Zmrzlina", en: "Ice cream" },
      fill: "#F6C7B0",
      accent: "#E0B094",
      draw: (ctx) => {
        ellipsePath(ctx, 150, 86, 68, 58);
        ctx.moveTo(92, 118);
        ctx.lineTo(208, 118);
        ctx.lineTo(168, 248);
        ctx.lineTo(132, 248);
        ctx.closePath();
      },
      pieceCount: 3,
      split: "h",
    }),
    buildShape({
      id: "rybka",
      name: { sk: "Rybka", en: "Fish" },
      fill: "#8FCBF0",
      accent: "#6AADD4",
      draw: (ctx) => {
        ellipsePath(ctx, 132, 140, 92, 62);
        polygonPath(ctx, [
          { x: 210, y: 140 },
          { x: 276, y: 96 },
          { x: 258, y: 140 },
          { x: 276, y: 184 },
        ]);
      },
      pieceCount: 3,
      split: "v",
    }),
    buildShape({
      id: "auticko",
      name: { sk: "Autíčko", en: "Car" },
      fill: "#C9B6EA",
      accent: "#B09AD4",
      draw: (ctx) => {
        roundRectPath(ctx, 36, 108, 228, 92, 28);
        roundRectPath(ctx, 78, 62, 120, 62, 22);
        ctx.moveTo(86, 204);
        ctx.arc(86, 204, 22, 0, Math.PI * 2);
        ctx.moveTo(214, 204);
        ctx.arc(214, 204, 22, 0, Math.PI * 2);
      },
      pieceCount: 3,
      split: "v",
      spacing: 30,
    }),
    buildShape({
      id: "domcek",
      name: { sk: "Domček", en: "House" },
      fill: "#BFE3D4",
      accent: "#97C9B4",
      draw: (ctx) => {
        polygonPath(ctx, [
          { x: 150, y: 28 },
          { x: 274, y: 118 },
          { x: 26, y: 118 },
        ]);
        roundRectPath(ctx, 52, 112, 196, 140, 16);
      },
      pieceCount: 4,
      split: "grid",
    }),
    buildShape({
      id: "motyl",
      name: { sk: "Motýľ", en: "Butterfly" },
      fill: "#F4A0AE",
      accent: "#DE8494",
      draw: (ctx) => {
        ellipsePath(ctx, 92, 112, 72, 58);
        ellipsePath(ctx, 208, 112, 72, 58);
        ellipsePath(ctx, 108, 188, 54, 42);
        ellipsePath(ctx, 192, 188, 54, 42);
        ellipsePath(ctx, 150, 148, 16, 48);
      },
      pieceCount: 4,
      split: "grid",
      spacing: 32,
    }),
    buildShape({
      id: "jablko",
      name: { sk: "Jablko", en: "Apple" },
      fill: "#F4A29A",
      accent: "#86B56E",
      draw: (ctx) => {
        ellipsePath(ctx, 150, 158, 96, 90);
        ctx.moveTo(150, 78);
        ctx.quadraticCurveTo(168, 36, 186, 48);
        ctx.quadraticCurveTo(164, 58, 150, 78);
      },
      pieceCount: 4,
      split: "grid",
    }),
    buildShape({
      id: "jednorozec",
      name: { sk: "Jednorožec", en: "Unicorn" },
      fill: "#BFE3D4",
      accent: "#F0BFA8",
      draw: (ctx) => {
        ellipsePath(ctx, 168, 158, 92, 62);
        ellipsePath(ctx, 78, 128, 46, 40);
        polygonPath(ctx, [
          { x: 92, y: 96 },
          { x: 118, y: 28 },
          { x: 128, y: 98 },
        ]);
        ellipsePath(ctx, 108, 96, 16, 22);
        roundRectPath(ctx, 118, 196, 22, 52, 10);
        roundRectPath(ctx, 196, 196, 22, 52, 10);
      },
      pieceCount: 5,
      split: "five",
      spacing: 26,
    }),
    buildShape({
      id: "kvet",
      name: { sk: "Kvet", en: "Flower" },
      fill: "#F7B7C8",
      accent: "#E8D07A",
      draw: (ctx) => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          ellipsePath(ctx, 150 + Math.cos(a) * 52, 128 + Math.sin(a) * 52, 42, 42);
        }
        ellipsePath(ctx, 150, 128, 36, 36);
        roundRectPath(ctx, 140, 168, 20, 86, 10);
      },
      pieceCount: 5,
      split: "five",
      spacing: 28,
    }),
  ];
  return cache;
}

export function pieceCenter(piece: PieceDef): Point {
  const xs = piece.polygon.map((p) => p.x);
  const ys = piece.polygon.map((p) => p.y);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

export function pieceBounds(piece: PieceDef) {
  const xs = piece.polygon.map((p) => p.x);
  const ys = piece.polygon.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

export function pointInPoly(p: Point, poly: Point[]): boolean {
  let insidePoly = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    const intersect =
      a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y + 0.00001) + a.x;
    if (intersect) insidePoly = !insidePoly;
  }
  return insidePoly;
}

export const SHAPE_BOX = { w: W, h: H };
