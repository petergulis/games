import type { Lang } from "./i18n";

const PREFIX = "games.popit.";

export type SavedState = {
  score: number;
  best: number;
  lang: Lang;
  sound: boolean;
  seenShapeIds: string[];
};

const defaults: SavedState = {
  score: 0,
  best: 0,
  lang: "sk",
  sound: true,
  seenShapeIds: [],
};

function readRaw(): Partial<SavedState> {
  try {
    const raw = localStorage.getItem(PREFIX + "state");
    if (!raw) return {};
    return JSON.parse(raw) as Partial<SavedState>;
  } catch {
    return {};
  }
}

export function loadState(): SavedState {
  const raw = readRaw();
  return {
    score: typeof raw.score === "number" ? raw.score : defaults.score,
    best: typeof raw.best === "number" ? raw.best : defaults.best,
    lang: raw.lang === "en" || raw.lang === "sk" ? raw.lang : defaults.lang,
    sound: typeof raw.sound === "boolean" ? raw.sound : defaults.sound,
    seenShapeIds: Array.isArray(raw.seenShapeIds)
      ? raw.seenShapeIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

export function saveState(patch: Partial<SavedState>): SavedState {
  const next = { ...loadState(), ...patch };
  localStorage.setItem(PREFIX + "state", JSON.stringify(next));
  return next;
}

export function addScore(points: number): SavedState {
  const current = loadState();
  const score = current.score + points;
  const best = Math.max(current.best, score);
  return saveState({ score, best });
}
