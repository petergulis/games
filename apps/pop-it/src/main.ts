import { startPopIt } from "./game";

const parent = document.getElementById("game");
if (!parent) throw new Error("Chýba #game");

startPopIt({
  parent,
  onHome: () => {
    window.location.reload();
  },
});
