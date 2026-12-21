export const SHAPE_ART_IDS = [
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

export type ArtKey =
  | "garden"
  | "tray"
  | "cloud"
  | "logo"
  | "play"
  | "next"
  | "back"
  | "confetti"
  | "glow"
  | "tablet"
  | "star"
  | "pill"
  | "gear"
  | `toy-${(typeof SHAPE_ART_IDS)[number]}`
  | `bubble-${number}`;

const FILES: Record<string, string> = {
  garden: "/art/garden.jpg",
  tray: "/art/tray.png",
  cloud: "/art/cloud.png",
  logo: "/art/logo.png",
  play: "/art/play.png",
  next: "/art/next.png",
  back: "/art/back.png",
  confetti: "/art/confetti.png",
  glow: "/art/glow.png",
  tablet: "/art/tablet.png",
  star: "/art/star.png",
  pill: "/art/pill.png",
  gear: "/art/gear.png",
};

for (const id of SHAPE_ART_IDS) FILES[`toy-${id}`] = `/art/toy-${id}.png`;
for (let i = 0; i < 12; i++) FILES[`bubble-${i}`] = `/art/bubble-${i}.png`;

const images = new Map<string, HTMLImageElement>();
let loading: Promise<void> | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Nepodarilo sa načítať ${src}`));
    image.src = src;
  });
}

export function artUrl(key: string): string {
  const src = FILES[key];
  if (!src) throw new Error(`Chýba obrázok ${key}`);
  return src;
}

export function artImage(key: string): HTMLImageElement {
  const image = images.get(key);
  if (!image) throw new Error(`Obrázok ${key} ešte nie je načítaný`);
  return image;
}

export function loadArt(): Promise<void> {
  if (loading) return loading;
  loading = Promise.all(
    Object.entries(FILES).map(async ([key, src]) => {
      images.set(key, await loadImage(src));
    }),
  ).then(() => undefined);
  return loading;
}
