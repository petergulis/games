export { colors, bubblePalette } from "./colors";
export { strings, t, otherLang, type Lang, type StringKey } from "./i18n";
export { loadState, saveState, addScore, type SavedState } from "./storage";
export {
  POINTS_PER_PIECE,
  POINTS_PER_BUBBLE,
  POINTS_PER_SHAPE,
  scoreAfterPiece,
  scoreAfterBubble,
  scoreAfterShape,
  nextBest,
} from "./score";
export { shuffle, nextRound } from "./shuffle";
export { GameAudio, gameAudio } from "./audio";
