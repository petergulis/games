import { bubblePalette } from "@games/shared";

export type Point = { x: number; y: number };

export type Bubble = {
  x: number;
  y: number;
  r: number;
  color: string;
  pieceId?: string;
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
  paint?: (ctx: CanvasRenderingContext2D) => void;
  decorate?: (ctx: CanvasRenderingContext2D) => void;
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

function maskBits(data: ImageData): Uint8Array {
  const bits = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) bits[i] = data.data[i * 4 + 3]! > 20 ? 1 : 0;
  return bits;
}

function dilateRegion(silhouette: Uint8Array, region: Uint8Array, radius: number): Uint8Array {
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!silhouette[y * W + x]) continue;
      let hit = false;
      for (let dy = -radius; dy <= radius && !hit; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          if (region[ny * W + nx]) {
            hit = true;
            break;
          }
        }
      }
      if (hit) out[y * W + x] = 1;
    }
  }
  return out;
}

function keepLargest(mask: Uint8Array): Uint8Array {
  const seen = new Uint8Array(W * H);
  let best: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || seen[i]) continue;
    const stack = [i];
    const cells: number[] = [];
    seen[i] = 1;
    while (stack.length) {
      const cur = stack.pop()!;
      cells.push(cur);
      const x = cur % W;
      const y = (cur - x) / W;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (!mask[ni] || seen[ni]) continue;
        seen[ni] = 1;
        stack.push(ni);
      }
    }
    if (cells.length > best.length) best = cells;
  }
  const out = new Uint8Array(W * H);
  for (const cell of best) out[cell] = 1;
  return out;
}

function traceContour(mask: Uint8Array): Point[] {
  let startX = -1;
  let startY = -1;
  for (let y = 0; y < H && startX < 0; y++) {
    for (let x = 0; x < W; x++) {
      if (mask[y * W + x]) {
        startX = x;
        startY = y;
        break;
      }
    }
  }
  if (startX < 0) return [];

  const dirs = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ] as const;
  const points: Point[] = [];
  let x = startX;
  let y = startY;
  let dir = 0;
  const limit = W * H * 4;
  for (let step = 0; step < limit; step++) {
    points.push({ x, y });
    let found = false;
    for (let i = 0; i < 8; i++) {
      const nextDir = (dir + 6 + i) % 8;
      const nx = x + dirs[nextDir]![0];
      const ny = y + dirs[nextDir]![1];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (!mask[ny * W + nx]) continue;
      x = nx;
      y = ny;
      dir = nextDir;
      found = true;
      break;
    }
    if (!found) break;
    if (x === startX && y === startY && points.length > 2) break;
  }
  return simplifyContour(points, 1.15);
}

function simplifyContour(points: Point[], epsilon: number): Point[] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop()!;
    const a = points[start]!;
    const b = points[end]!;
    let maxDist = 0;
    let index = start;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    for (let i = start + 1; i < end; i++) {
      const p = points[i]!;
      const dist = Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len;
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }
    if (maxDist > epsilon) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}

function piecesFromRegions(
  silhouette: Uint8Array,
  owners: Int16Array,
  count: number,
): PieceDef[] {
  const pieces: PieceDef[] = [];
  for (let id = 0; id < count; id++) {
    const region = new Uint8Array(W * H);
    for (let i = 0; i < owners.length; i++) region[i] = owners[i] === id ? 1 : 0;
    const grown = keepLargest(dilateRegion(silhouette, region, 2));
    const polygon = traceContour(grown);
    pieces.push({
      id: `p${id}`,
      polygon: polygon.length >= 3 ? polygon : rect(0, 0, W, H),
      tint: "",
    });
  }
  return pieces;
}

function ownerAt(owners: Int16Array, x: number, y: number): number {
  const ix = Math.max(0, Math.min(W - 1, Math.round(x)));
  const iy = Math.max(0, Math.min(H - 1, Math.round(y)));
  return owners[iy * W + ix] ?? -1;
}

/** Jednorožec: hlava, predok tela, chvost, zadok a nohy. Rez ide po obryse. */
function splitUnicorn(mask: ImageData): { pieces: PieceDef[]; owners: Int16Array } {
  const silhouette = maskBits(mask);
  const owners = new Int16Array(W * H);
  owners.fill(-1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!silhouette[y * W + x]) continue;
      const headLimit = 126 + Math.sin((y - 36) / 22) * 14;
      const legTop = 196 + Math.sin(x / 16) * 9;
      const tailEdge = 228 + Math.sin(y / 13) * 10;
      const bodySplit = 176 + Math.sin(y / 15) * 12;
      let id = 1;
      if (x < headLimit && y < 204) id = 0;
      else if (y >= legTop) id = 4;
      else if (x >= tailEdge) id = 2;
      else if (x >= bodySplit) id = 3;
      owners[y * W + x] = id;
    }
  }
  return { pieces: piecesFromRegions(silhouette, owners, 5), owners };
}

/** Kvet: štyri lupienkové dieliky a stonka. Rezy sledujú lupienky, nie biely kríž. */
function splitFive(mask: ImageData): { pieces: PieceDef[]; owners: Int16Array } {
  const silhouette = maskBits(mask);
  const owners = new Int16Array(W * H);
  owners.fill(-1);
  const centers = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return { x: 150 + Math.cos(a) * 52, y: 128 + Math.sin(a) * 52, petal: i };
  });
  const petalPiece = [0, 1, 2, 4, 3, 0];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!silhouette[y * W + x]) continue;
      if (y > 176 && Math.abs(x - 150) < 18) {
        owners[y * W + x] = 4;
        continue;
      }
      let best = 0;
      let bestDist = Infinity;
      for (const center of centers) {
        const dist = Math.hypot(x - center.x, y - center.y);
        if (dist < bestDist) {
          bestDist = dist;
          best = center.petal;
        }
      }
      owners[y * W + x] = petalPiece[best]!;
    }
  }
  return { pieces: piecesFromRegions(silhouette, owners, 5), owners };
}

type Build = {
  id: string;
  name: { sk: string; en: string };
  fill: string;
  accent: string;
  draw: (ctx: CanvasRenderingContext2D) => void;
  paint?: (ctx: CanvasRenderingContext2D) => void;
  decorate?: (ctx: CanvasRenderingContext2D) => void;
  skipBubble?: (x: number, y: number) => boolean;
  pieceCount: number;
  split: "v" | "h" | "grid" | "five" | "unicorn";
  spacing?: number;
  radius?: number;
};

function buildShape(spec: Build): ShapeDef {
  const mask = silhouetteCanvas(spec.draw);
  const box = silhouetteBounds(mask);
  const shaped =
    spec.split === "unicorn" ? splitUnicorn(mask) : spec.split === "five" ? splitFive(mask) : null;
  const pieces = (
    shaped
      ? shaped.pieces
      : spec.split === "v"
        ? splitVertical(box, spec.pieceCount)
        : spec.split === "h"
          ? splitHorizontal(box, spec.pieceCount)
          : splitGrid(box, 2, Math.ceil(spec.pieceCount / 2), spec.pieceCount)
  ).map((piece, index) => ({
    ...piece,
    tint: PIECE_TINTS[index % PIECE_TINTS.length]!,
  }));
  const bubbles = bubblesFromMask(mask, spec.spacing ?? 32, spec.radius ?? 13)
    .filter((bubble) => !spec.skipBubble?.(bubble.x, bubble.y))
    .map((bubble) => {
      if (shaped) {
        const owner = ownerAt(shaped.owners, bubble.x, bubble.y);
        return { ...bubble, pieceId: `p${owner >= 0 ? owner : 0}` };
      }
      const owner = pieces.find((piece) => pointInPoly(bubble, piece.polygon));
      return { ...bubble, pieceId: owner?.id ?? pieces[0]!.id };
    });
  return {
    id: spec.id,
    name: spec.name,
    fill: spec.fill,
    accent: spec.accent,
    draw: spec.draw,
    paint: spec.paint,
    decorate: spec.decorate,
    pieces,
    bubbles,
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
      decorate: (ctx) => {
        ctx.strokeStyle = "#5A463C";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(128, 132, 7, Math.PI * 1.1, Math.PI * 1.9);
        ctx.arc(172, 132, 7, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(150, 156, 12, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.fillStyle = "#F4A0AE";
        ctx.beginPath();
        ctx.ellipse(112, 150, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.ellipse(188, 150, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      },
      skipBubble: (x, y) => y > 118 && y < 176 && x > 108 && x < 192,
      pieceCount: 2,
      split: "v",
    }),
    buildShape({
      id: "hviezda",
      name: { sk: "Hviezda", en: "Star" },
      fill: "#F6D98A",
      accent: "#E0BE62",
      draw: (ctx) => starPath(ctx, 150, 142, 112, 50),
      decorate: (ctx) => {
        ctx.strokeStyle = "#5A463C";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(134, 136, 6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.arc(166, 136, 6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(150, 152, 10, 0.2, Math.PI - 0.2);
        ctx.stroke();
      },
      skipBubble: (x, y) => y > 124 && y < 170 && x > 122 && x < 178,
      pieceCount: 2,
      split: "v",
      spacing: 28,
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
      decorate: (ctx) => {
        ctx.fillStyle = "#F4A0AE";
        ctx.beginPath();
        ctx.arc(150, 36, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath();
        ctx.arc(146, 32, 4, 0, Math.PI * 2);
        ctx.fill();
      },
      skipBubble: (x, y) => y < 52,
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
      decorate: (ctx) => {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(78, 128, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#5A463C";
        ctx.beginPath();
        ctx.arc(80, 128, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#5A463C";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(70, 148, 11, 0.15, Math.PI - 0.2);
        ctx.stroke();
        ctx.strokeStyle = "#6AADD4";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(148, 140, 16, -0.8, 0.8);
        ctx.stroke();
      },
      skipBubble: (x, y) => x < 100 && y > 112 && y < 160,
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
      decorate: (ctx) => {
        ctx.fillStyle = "#FFF6E8";
        ctx.beginPath();
        ctx.roundRect(92, 74, 42, 36, 10);
        ctx.roundRect(142, 74, 42, 36, 10);
        ctx.fill();
        ctx.fillStyle = "#F6D98A";
        ctx.beginPath();
        ctx.arc(48, 140, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#5A463C";
        ctx.beginPath();
        ctx.arc(86, 204, 8, 0, Math.PI * 2);
        ctx.arc(214, 204, 8, 0, Math.PI * 2);
        ctx.fill();
      },
      skipBubble: (x, y) => y < 118 && x > 84 && x < 196,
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
      decorate: (ctx) => {
        ctx.fillStyle = "#F6C7B0";
        ctx.beginPath();
        ctx.roundRect(124, 176, 52, 76, 12);
        ctx.fill();
        ctx.fillStyle = "#8FCBF0";
        ctx.beginPath();
        ctx.roundRect(72, 140, 36, 32, 8);
        ctx.roundRect(192, 140, 36, 32, 8);
        ctx.fill();
        ctx.fillStyle = "#F4A0AE";
        ctx.beginPath();
        ctx.arc(166, 214, 4, 0, Math.PI * 2);
        ctx.fill();
      },
      skipBubble: (x, y) =>
        (x > 118 && x < 182 && y > 170) ||
        (x > 68 && x < 112 && y > 134 && y < 178) ||
        (x > 188 && x < 232 && y > 134 && y < 178),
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
      decorate: (ctx) => {
        ctx.strokeStyle = "#5A463C";
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(150, 108);
        ctx.quadraticCurveTo(138, 86, 128, 78);
        ctx.moveTo(150, 108);
        ctx.quadraticCurveTo(162, 86, 172, 78);
        ctx.stroke();
        ctx.fillStyle = "#5A463C";
        ctx.beginPath();
        ctx.arc(144, 140, 2.4, 0, Math.PI * 2);
        ctx.arc(156, 140, 2.4, 0, Math.PI * 2);
        ctx.fill();
      },
      skipBubble: (x) => x > 136 && x < 164,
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
      decorate: (ctx) => {
        ctx.fillStyle = "#6FA35A";
        ctx.beginPath();
        ctx.ellipse(176, 52, 16, 8, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#8A5A3A";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(150, 82);
        ctx.quadraticCurveTo(154, 62, 158, 50);
        ctx.stroke();
      },
      skipBubble: (x, y) => y < 92,
      pieceCount: 4,
      split: "grid",
    }),
    buildShape({
      id: "jednorozec",
      name: { sk: "Jednorožec", en: "Unicorn" },
      fill: "#BFE3D4",
      accent: "#F0BFA8",
      draw: (ctx) => {
        ctx.moveTo(108, 132);
        ctx.bezierCurveTo(128, 104, 168, 96, 214, 112);
        ctx.bezierCurveTo(252, 126, 268, 156, 252, 184);
        ctx.bezierCurveTo(240, 202, 214, 214, 184, 216);
        ctx.lineTo(214, 216);
        ctx.quadraticCurveTo(226, 252, 206, 258);
        ctx.quadraticCurveTo(188, 252, 192, 218);
        ctx.lineTo(168, 218);
        ctx.quadraticCurveTo(176, 254, 156, 258);
        ctx.quadraticCurveTo(138, 252, 144, 218);
        ctx.lineTo(128, 214);
        ctx.quadraticCurveTo(134, 252, 114, 256);
        ctx.quadraticCurveTo(96, 250, 104, 210);
        ctx.bezierCurveTo(90, 196, 82, 174, 80, 156);
        ctx.bezierCurveTo(58, 168, 28, 158, 24, 138);
        ctx.bezierCurveTo(20, 118, 40, 104, 64, 106);
        ctx.lineTo(78, 98);
        ctx.lineTo(102, 18);
        ctx.lineTo(114, 96);
        ctx.quadraticCurveTo(132, 74, 140, 100);
        ctx.quadraticCurveTo(128, 116, 118, 128);
        ctx.closePath();
        ctx.moveTo(246, 142);
        ctx.quadraticCurveTo(292, 124, 282, 164);
        ctx.quadraticCurveTo(266, 152, 244, 158);
      },
      paint: (ctx) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(108, 132);
        ctx.bezierCurveTo(128, 104, 168, 96, 214, 112);
        ctx.bezierCurveTo(252, 126, 268, 156, 252, 184);
        ctx.bezierCurveTo(240, 202, 214, 214, 184, 216);
        ctx.lineTo(128, 214);
        ctx.bezierCurveTo(108, 196, 96, 170, 108, 132);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = "#F6C7B0";
        ctx.beginPath();
        ctx.ellipse(176, 176, 62, 36, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      decorate: (ctx) => {
        const mane = [
          [112, 108, 15, "#F6C7B0"],
          [128, 96, 16, "#F4A29A"],
          [146, 92, 16, "#C9B6EA"],
          [164, 94, 15, "#F6C7B0"],
          [182, 100, 15, "#C9B6EA"],
          [198, 110, 13, "#F4A29A"],
        ] as const;
        for (const [x, y, r, color] of mane) {
          ctx.fillStyle = "rgba(120, 80, 70, 0.12)";
          ctx.beginPath();
          ctx.arc(x + 1, y + 3, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.35)";
          ctx.beginPath();
          ctx.ellipse(x - r * 0.28, y - r * 0.32, r * 0.34, r * 0.18, -0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#F7D2C0";
        ctx.beginPath();
        ctx.moveTo(100, 26);
        ctx.lineTo(108, 92);
        ctx.lineTo(86, 94);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#E7B59A";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(98, 40);
        ctx.lineTo(104, 86);
        ctx.stroke();
        ctx.fillStyle = "#F6C7B0";
        ctx.beginPath();
        ctx.ellipse(128, 92, 8, 14, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#5A463C";
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(58, 128, 9, Math.PI * 1.08, Math.PI * 1.88);
        ctx.stroke();
        ctx.fillStyle = "#F4A0AE";
        ctx.beginPath();
        ctx.ellipse(46, 146, 8, 5.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#5A463C";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(40, 154, 9, 0.15, Math.PI - 0.25);
        ctx.stroke();
        ctx.fillStyle = "#5A463C";
        ctx.beginPath();
        ctx.arc(32, 138, 2.4, 0, Math.PI * 2);
        ctx.fill();
      },
      skipBubble: (x, y) => x < 112 && y > 112 && y < 178,
      pieceCount: 5,
      split: "unicorn",
      spacing: 28,
      radius: 12,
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
      decorate: (ctx) => {
        ctx.fillStyle = "#F6D98A";
        ctx.beginPath();
        ctx.arc(150, 128, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFF6E8";
        ctx.beginPath();
        ctx.arc(150, 128, 7, 0, Math.PI * 2);
        ctx.fill();
      },
      skipBubble: (x, y) => Math.hypot(x - 150, y - 128) < 28 || y > 176,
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
