import { bubblePalette } from "@games/shared";
import { SOCKET_RADIUS, SOCKETS } from "./sockets";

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
  mask?: HTMLCanvasElement;
};

export type ShapeDef = {
  id: string;
  name: { sk: string; en: string };
  fill: string;
  accent: string;
  draw?: (ctx: CanvasRenderingContext2D) => void;
  paint?: (ctx: CanvasRenderingContext2D) => void;
  decorate?: (ctx: CanvasRenderingContext2D) => void;
  pieces: PieceDef[];
  bubbles: Bubble[];
  socketed: boolean;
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

function keepLargestOwners(silhouette: Uint8Array, owners: Int16Array, count: number): void {
  for (let id = 0; id < count; id++) {
    const seen = new Uint8Array(W * H);
    let best: number[] = [];
    for (let i = 0; i < owners.length; i++) {
      if (!silhouette[i] || owners[i] !== id || seen[i]) continue;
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
          if (!silhouette[ni] || owners[ni] !== id || seen[ni]) continue;
          seen[ni] = 1;
          stack.push(ni);
        }
      }
      if (cells.length > best.length) best = cells;
    }
    const keep = new Set(best);
    for (let i = 0; i < owners.length; i++) {
      if (owners[i] === id && !keep.has(i)) owners[i] = -1;
    }
  }
}

function fillUnknown(silhouette: Uint8Array, owners: Int16Array): void {
  const queue: number[] = [];
  for (let i = 0; i < owners.length; i++) {
    if (silhouette[i] && owners[i]! >= 0) queue.push(i);
  }
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]!;
    const x = cur % W;
    const y = (cur - x) / W;
    const owner = owners[cur]!;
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
      if (!silhouette[ni] || owners[ni]! >= 0) continue;
      owners[ni] = owner;
      queue.push(ni);
    }
  }
  for (let i = 0; i < owners.length; i++) {
    if (!silhouette[i] || owners[i]! >= 0) continue;
    const x = i % W;
    const y = (i - x) / W;
    let best = 0;
    let bestDist = Infinity;
    for (let j = 0; j < owners.length; j++) {
      if (owners[j]! < 0) continue;
      const ox = j % W;
      const oy = (j - ox) / W;
      const dist = (ox - x) ** 2 + (oy - y) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = owners[j]!;
      }
    }
    owners[i] = best;
  }
}

function masksFromOwners(owners: Int16Array, count: number): HTMLCanvasElement[] {
  return Array.from({ length: count }, (_, id) => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D nie je dostupný");
    const image = ctx.createImageData(W, H);
    for (let i = 0; i < owners.length; i++) {
      if (owners[i] !== id) continue;
      const p = i * 4;
      image.data[p] = 255;
      image.data[p + 1] = 255;
      image.data[p + 2] = 255;
      image.data[p + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  });
}

function piecesWithMasks(silhouette: Uint8Array, owners: Int16Array, count: number): PieceDef[] {
  const masks = masksFromOwners(owners, count);
  return piecesFromRegions(silhouette, owners, count).map((piece, index) => ({
    ...piece,
    mask: masks[index],
  }));
}

function smoothOwners(silhouette: Uint8Array, owners: Int16Array, count: number, radius: number): void {
  const next = new Int16Array(owners);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!silhouette[i] || owners[i]! < 0) continue;
      const votes = new Int16Array(count);
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const owner = owners[ny * W + nx]!;
          if (owner >= 0) votes[owner] = (votes[owner] ?? 0) + 1;
        }
      }
      let best = owners[i]!;
      let bestVotes = votes[best] ?? 0;
      for (let id = 0; id < count; id++) {
        if ((votes[id] ?? 0) > bestVotes) {
          best = id;
          bestVotes = votes[id] ?? 0;
        }
      }
      next[i] = best;
    }
  }
  owners.set(next);
}

/** Jednorožec: hlava s rohom, hriva, hruď, brucho s nohou a zadok. */
function splitUnicorn(mask: ImageData): { pieces: PieceDef[]; owners: Int16Array } {
  const silhouette = maskBits(mask);
  const owners = new Int16Array(W * H);
  owners.fill(-1);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!silhouette[i]) continue;
      const p = i * 4;
      const r = mask.data[p]!;
      const g = mask.data[p + 1]!;
      const b = mask.data[p + 2]!;
      const purple = b > g + 8 && b > r - 8 && b > 120;
      const peach = r > g + 14 && r > b + 6 && r > 140;
      const mint = g > r - 2 && g + 6 > b && g > 130;
      const horn = peach && y < 92 && x < 118;
      const ear = peach && x >= 96 && x < 128 && y >= 36 && y < 86;
      const face = mint && x < 112 && y >= 68 && y < 156;
      if (purple && y < 152 && x > 100) owners[i] = 1;
      else if (horn || ear || face) owners[i] = 0;
      else if (mint && x >= 168) owners[i] = 3;
      else if (peach && x >= 176 && y >= 96 && y < 210) owners[i] = 3;
      else if (y >= 198 && x < 176) owners[i] = 4;
      else owners[i] = 2;
    }
  }
  fillUnknown(silhouette, owners);
  smoothOwners(silhouette, owners, 5, 2);
  keepLargestOwners(silhouette, owners, 5);
  fillUnknown(silhouette, owners);
  smoothOwners(silhouette, owners, 5, 1);
  keepLargestOwners(silhouette, owners, 5);
  fillUnknown(silhouette, owners);
  return { pieces: piecesWithMasks(silhouette, owners, 5), owners };
}

function isFlowerYellow(data: Uint8ClampedArray, i: number): boolean {
  const r = data[i * 4]!;
  const g = data[i * 4 + 1]!;
  const b = data[i * 4 + 2]!;
  return r > 200 && g > 160 && b < 160 && g > b + 30;
}

function isFlowerStem(data: Uint8ClampedArray, i: number): boolean {
  const r = data[i * 4]!;
  const g = data[i * 4 + 1]!;
  const b = data[i * 4 + 2]!;
  return g > r + 10 && g > b + 10;
}

function flowerCenter(mask: ImageData, silhouette: Uint8Array): Point {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let i = 0; i < silhouette.length; i++) {
    if (!silhouette[i] || !isFlowerYellow(mask.data, i)) continue;
    sx += i % W;
    sy += Math.floor(i / W);
    n += 1;
  }
  if (n < 40) return { x: 150, y: 118 };
  return { x: sx / n, y: sy / n };
}

/** Zárezy medzi lupienkami: lokálne minimá polomeru hlavy kvetu. */
function flowerValleys(mask: ImageData, silhouette: Uint8Array, center: Point): number[] {
  const samples = 720;
  const radii = new Float64Array(samples);
  for (let s = 0; s < samples; s++) {
    const angle = -Math.PI + (s / samples) * Math.PI * 2;
    let rad = 0;
    for (let t = 1; t < 180; t++) {
      const x = Math.round(center.x + Math.cos(angle) * t);
      const y = Math.round(center.y + Math.sin(angle) * t);
      if (x < 0 || y < 0 || x >= W || y >= H) break;
      const i = y * W + x;
      if (!silhouette[i] || isFlowerStem(mask.data, i)) break;
      rad = t;
    }
    radii[s] = rad;
  }
  const smooth = new Float64Array(samples);
  const k = 11;
  for (let s = 0; s < samples; s++) {
    let sum = 0;
    for (let d = -k; d <= k; d++) sum += radii[(s + d + samples) % samples]!;
    smooth[s] = sum / (k * 2 + 1);
  }
  const candidates: number[] = [];
  for (let s = 0; s < samples; s++) {
    let lowest = true;
    for (let d = -8; d <= 8; d++) {
      if (smooth[(s + d + samples) % samples]! < smooth[s]!) lowest = false;
    }
    if (lowest && smooth[s]! < 85) candidates.push(s);
  }
  const clusters: number[][] = [];
  for (const s of candidates) {
    const last = clusters[clusters.length - 1];
    if (!last || s - last[last.length - 1]! > 15) clusters.push([s]);
    else last.push(s);
  }
  if (clusters.length > 1) {
    const first = clusters[0]!;
    const last = clusters[clusters.length - 1]!;
    if (first[0] === 0 && last[last.length - 1]! > samples - 20) {
      clusters[0] = [...last, ...first];
      clusters.pop();
    }
  }
  const valleys = clusters.map((cluster) => {
    let best = cluster[0]!;
    for (const s of cluster) {
      if (smooth[s]! < smooth[best]!) best = s;
    }
    return -Math.PI + (best / samples) * Math.PI * 2;
  });
  valleys.sort((a, b) => a - b);
  return valleys;
}

function sectorOf(angle: number, valleys: number[]): number {
  for (let i = 0; i < valleys.length; i++) {
    const a0 = valleys[i]!;
    const a1 = i === valleys.length - 1 ? valleys[0]! + Math.PI * 2 : valleys[i + 1]!;
    let a = angle;
    if (a < a0) a += Math.PI * 2;
    if (a >= a0 && a < a1) return i;
  }
  return 0;
}

function petalIdForMid(mid: number): number {
  const targets = [-Math.PI / 2, Math.PI, -0.3, 2.2, 0.9];
  let best = 0;
  let bestDist = Infinity;
  targets.forEach((target, index) => {
    let dist = Math.abs(mid - target);
    if (dist > Math.PI) dist = Math.PI * 2 - dist;
    if (dist < bestDist) {
      bestDist = dist;
      best = index;
    }
  });
  return best;
}

/** Kvet: celý lupienok s výsekom stredu. Stonka patrí k spodným lupienkom. */
function splitFive(mask: ImageData): { pieces: PieceDef[]; owners: Int16Array } {
  const silhouette = maskBits(mask);
  const center = flowerCenter(mask, silhouette);
  const valleys = flowerValleys(mask, silhouette, center);
  const owners = new Int16Array(W * H);
  owners.fill(-1);
  const cuts = valleys.length === 5 ? valleys : [-2.2, -0.91, 0.31, 1.56, 2.83];
  const sectorPetal = cuts.map((a0, index) => {
    const a1 = index === cuts.length - 1 ? cuts[0]! + Math.PI * 2 : cuts[index + 1]!;
    let mid = (a0 + a1) / 2;
    if (mid > Math.PI) mid -= Math.PI * 2;
    return petalIdForMid(mid);
  });
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!silhouette[i]) continue;
      if (isFlowerStem(mask.data, i) && y > center.y + 18) {
        owners[i] = x < center.x ? 3 : 4;
        continue;
      }
      const sector = sectorOf(Math.atan2(y - center.y, x - center.x), cuts);
      owners[i] = sectorPetal[sector] ?? 0;
    }
  }
  fillUnknown(silhouette, owners);
  return { pieces: piecesWithMasks(silhouette, owners, 5), owners };
}

function splitIceCream(box: { minX: number; minY: number; maxX: number; maxY: number }): PieceDef[] {
  const cuts = [box.minY - 10, 111, 184, box.maxY + 10];
  return [0, 1, 2].map((index) => ({
    id: `p${index}`,
    polygon: rect(box.minX - 10, cuts[index]!, box.maxX + 10, cuts[index + 1]!),
    tint: "",
  }));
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
    socketed: false,
  };
}

export const SHAPE_IDS = [
  "srdce",
  "rybka",
  "auticko",
  "jablko",
  "kvet",
  "banan",
  "mesiac",
  "slnko",
  "macka",
  "lodka",
  "raketa",
  "korytnacka",
  "hrib",
  "balon",
  "kacka",
  "motyl",
  "hviezda",
  "zmrzlina",
  "domcek",
  "jednorozec",
] as const;

let cache: ShapeDef[] | null = null;
const toyCanvases = new Map<string, HTMLCanvasElement>();

const SHAPE_META: Record<
  (typeof SHAPE_IDS)[number],
  { name: { sk: string; en: string }; fill: string; accent: string; pieceCount: number; split: "v" | "h" | "grid" | "five" | "unicorn" }
> = {
  srdce: { name: { sk: "Srdce", en: "Heart" }, fill: "#F4A29A", accent: "#E89A90", pieceCount: 2, split: "v" },
  rybka: { name: { sk: "Rybka", en: "Fish" }, fill: "#8FCBF0", accent: "#6AADD4", pieceCount: 3, split: "v" },
  auticko: { name: { sk: "Autíčko", en: "Car" }, fill: "#F3A39A", accent: "#E08980", pieceCount: 3, split: "v" },
  jablko: { name: { sk: "Jablko", en: "Apple" }, fill: "#F4A29A", accent: "#E88980", pieceCount: 4, split: "grid" },
  kvet: { name: { sk: "Kvet", en: "Flower" }, fill: "#F4A0AE", accent: "#F6D98A", pieceCount: 5, split: "five" },
  banan: { name: { sk: "Banán", en: "Banana" }, fill: "#F6D98A", accent: "#E0BE62", pieceCount: 3, split: "v" },
  mesiac: { name: { sk: "Mesiac", en: "Moon" }, fill: "#F6D98A", accent: "#E0BE62", pieceCount: 2, split: "v" },
  slnko: { name: { sk: "Slnko", en: "Sun" }, fill: "#F6D98A", accent: "#E0BE62", pieceCount: 4, split: "grid" },
  macka: { name: { sk: "Mačka", en: "Cat" }, fill: "#F6C7B0", accent: "#E0B094", pieceCount: 4, split: "grid" },
  lodka: { name: { sk: "Loďka", en: "Boat" }, fill: "#8FCBF0", accent: "#6AADD4", pieceCount: 3, split: "v" },
  raketa: { name: { sk: "Raketa", en: "Rocket" }, fill: "#BFE3D4", accent: "#F0BFA8", pieceCount: 3, split: "h" },
  korytnacka: { name: { sk: "Korytnačka", en: "Turtle" }, fill: "#BFE3D4", accent: "#8FCBB4", pieceCount: 4, split: "grid" },
  hrib: { name: { sk: "Hríb", en: "Mushroom" }, fill: "#F4A29A", accent: "#F6C7B0", pieceCount: 2, split: "h" },
  balon: { name: { sk: "Balón", en: "Balloon" }, fill: "#C9B6EA", accent: "#B09AD4", pieceCount: 2, split: "v" },
  kacka: { name: { sk: "Kačka", en: "Duck" }, fill: "#F6D98A", accent: "#F0BFA8", pieceCount: 3, split: "v" },
  motyl: { name: { sk: "Motýľ", en: "Butterfly" }, fill: "#C9B6EA", accent: "#B09AD4", pieceCount: 4, split: "grid" },
  hviezda: { name: { sk: "Hviezda", en: "Star" }, fill: "#F6D98A", accent: "#E0BE62", pieceCount: 2, split: "v" },
  zmrzlina: { name: { sk: "Zmrzlina", en: "Ice cream" }, fill: "#F6C7B0", accent: "#E0B094", pieceCount: 3, split: "h" },
  domcek: { name: { sk: "Domček", en: "House" }, fill: "#F6C7B0", accent: "#E0B094", pieceCount: 4, split: "grid" },
  jednorozec: { name: { sk: "Jednorožec", en: "Unicorn" }, fill: "#BFE3D4", accent: "#F0BFA8", pieceCount: 5, split: "unicorn" },
};

function fitToy(image: HTMLImageElement): { canvas: HTMLCanvasElement; mask: ImageData } {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D nie je dostupný");
  const pad = 8;
  const scale = Math.min((W - pad * 2) / image.width, (H - pad * 2) / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image, (W - dw) / 2, (H - dh) / 2, dw, dh);
  return { canvas, mask: ctx.getImageData(0, 0, W, H) };
}

function socketsFor(id: string): Bubble[] {
  const points = SOCKETS[id] ?? [];
  const radius = SOCKET_RADIUS[id] ?? 10;
  return points.map(([x, y], index) => ({
    x,
    y,
    r: radius,
    color: bubblePalette[index % bubblePalette.length]!,
  }));
}

export function toyCanvas(id: string): HTMLCanvasElement {
  const canvas = toyCanvases.get(id);
  if (!canvas) throw new Error(`Chýba hračka ${id}`);
  return canvas;
}

export function prepareShapes(images: Record<string, HTMLImageElement>): void {
  cache = SHAPE_IDS.map((id) => {
    const meta = SHAPE_META[id];
    const image = images[id];
    if (!image) throw new Error(`Chýba obrázok tvaru ${id}`);
    const fitted = fitToy(image);
    toyCanvases.set(id, fitted.canvas);
    const box = silhouetteBounds(fitted.mask);
    const shaped =
      meta.split === "unicorn" ? splitUnicorn(fitted.mask) : meta.split === "five" ? splitFive(fitted.mask) : null;
    const pieces = (
      shaped
        ? shaped.pieces
        : meta.split === "v"
            ? splitVertical(box, meta.pieceCount)
            : meta.split === "h"
              ? splitHorizontal(box, meta.pieceCount)
              : splitGrid(box, 2, Math.ceil(meta.pieceCount / 2), meta.pieceCount)
    ).map((piece, index) => ({
      ...piece,
      tint: PIECE_TINTS[index % PIECE_TINTS.length]!,
    }));
    const raw = socketsFor(id);
    const bubbles = raw.map((bubble) => {
      if (shaped) {
        const owner = ownerAt(shaped.owners, bubble.x, bubble.y);
        return { ...bubble, pieceId: `p${owner >= 0 ? owner : 0}` };
      }
      const owner = pieces.find((piece) => pointInPoly(bubble, piece.polygon));
      return { ...bubble, pieceId: owner?.id ?? pieces[0]!.id };
    });
    return {
      id,
      name: meta.name,
      fill: meta.fill,
      accent: meta.accent,
      pieces,
      bubbles,
      socketed: true,
    };
  });
}

/** Vlastné tvary. Ďalší tvar sa pridá ďalším záznamom. */
export function getShapes(): ShapeDef[] {
  if (cache) return cache;
  throw new Error("Tvary ešte nie sú pripravené");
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
  if (piece.mask) {
    const ctx = piece.mask.getContext("2d");
    if (ctx) {
      const { data } = ctx.getImageData(0, 0, W, H);
      let minX = W;
      let minY = H;
      let maxX = 0;
      let maxY = 0;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (data[(y * W + x) * 4 + 3]! < 20) continue;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
      if (maxX >= minX) return { minX, minY, maxX, maxY };
    }
  }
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
