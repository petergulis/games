import { loadArt, artImage, SHAPE_ART_IDS } from "./art";
import { startPopIt } from "./game";
import { prepareShapes } from "./shapes";

const parent = document.getElementById("game");
if (!parent) throw new Error("Chýba #game");

await loadArt();
prepareShapes(Object.fromEntries(SHAPE_ART_IDS.map((id) => [id, artImage(`toy-${id}`)])));

startPopIt({
  parent,
  onHome: () => {
    window.location.reload();
  },
});
