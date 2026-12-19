import "./style.css";
import Phaser from "phaser";
import {
  artImage,
  getShapes,
  loadArt,
  prepareShapes,
  renderFullToy,
  SHAPE_IDS,
  startPopIt,
} from "@games/pop-it";
import {
  gameAudio,
  loadState,
  saveState,
  t,
  type Lang,
} from "@games/shared";

const root = document.getElementById("app");
if (!root) throw new Error("Chýba #app");
const app: HTMLElement = root;

let lang: Lang = loadState().lang;
let game: Phaser.Game | null = null;
let holdTimer: number | undefined;

function applyLang(next: Lang): void {
  lang = next;
  saveState({ lang });
  document.documentElement.lang = lang;
  renderPortal();
}

function renderPortal(): void {
  if (game) return;
  app.innerHTML = `
    <div class="shell">
      <img class="garden" src="/art/garden.jpg" alt="" />
      <div class="phone">
        <div class="lang" role="group" aria-label="Language">
          <img class="lang-pill" src="/art/pill.png" alt="" />
          <button type="button" data-lang="sk" aria-pressed="${lang === "sk"}">${t(lang, "langSk")}</button>
          <button type="button" data-lang="en" aria-pressed="${lang === "en"}">${t(lang, "langEn")}</button>
        </div>
        <img class="logo" src="/art/logo.png" alt="Pop-it" />
        <div class="card">
          <img class="cloud" src="/art/cloud.png" alt="" />
          <canvas id="hero" width="300" height="280"></canvas>
          <button class="play" type="button" aria-label="${t(lang, "play")}">
            <img src="/art/play.png" alt="" />
          </button>
        </div>
        <button class="gear" type="button" aria-label="${t(lang, "parentTitle")}">
          <img src="/art/gear.png" alt="" />
        </button>
      </div>
    </div>
  `;

  const hero = app.querySelector<HTMLCanvasElement>("#hero");
  const shape = getShapes().find((item) => item.id === "jednorozec") ?? getShapes()[0]!;
  hero?.getContext("2d")?.drawImage(renderFullToy(shape), 0, 0);

  app.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((button) => {
    button.addEventListener("click", () => applyLang(button.dataset.lang as Lang));
  });

  app.querySelector(".play")?.addEventListener("click", () => {
    void startGame();
  });

  const gear = app.querySelector<HTMLButtonElement>(".gear");
  const startHold = () => {
    window.clearTimeout(holdTimer);
    holdTimer = window.setTimeout(() => openParent(), 900);
  };
  const cancelHold = () => window.clearTimeout(holdTimer);
  gear?.addEventListener("pointerdown", startHold);
  gear?.addEventListener("pointerup", cancelHold);
  gear?.addEventListener("pointerleave", cancelHold);
}

async function startGame(): Promise<void> {
  await gameAudio.unlock();
  gameAudio.setEnabled(loadState().sound);
  app.innerHTML = `<div class="game-wrap"><div id="game"></div></div>`;
  const parent = document.getElementById("game");
  if (!parent) return;
  game = startPopIt({
    parent,
    getLang: () => lang,
    onHome: () => {
      game?.destroy(true);
      game = null;
      renderPortal();
    },
  });
}

function openParent(): void {
  const state = loadState();
  const sheet = document.createElement("div");
  sheet.className = "sheet";
  sheet.innerHTML = `
    <div class="sheet-card">
      <h2>${t(lang, "parentTitle")}</h2>
      <button class="sound" type="button">${state.sound ? t(lang, "soundOn") : t(lang, "soundOff")}</button>
      <h2>${t(lang, "privacyTitle")}</h2>
      <p>${t(lang, "privacyBody")}</p>
      <h2>${t(lang, "installTitle")}</h2>
      <p>${t(lang, "installBody")}</p>
      <button class="close" type="button">${t(lang, "close")}</button>
    </div>
  `;
  document.body.append(sheet);
  sheet.querySelector(".close")?.addEventListener("click", () => sheet.remove());
  sheet.querySelector(".sound")?.addEventListener("click", (event) => {
    const next = !loadState().sound;
    saveState({ sound: next });
    gameAudio.setEnabled(next);
    (event.currentTarget as HTMLButtonElement).textContent = next
      ? t(lang, "soundOn")
      : t(lang, "soundOff");
  });
  sheet.addEventListener("click", (event) => {
    if (event.target === sheet) sheet.remove();
  });
}

async function boot(): Promise<void> {
  await loadArt();
  prepareShapes(Object.fromEntries(SHAPE_IDS.map((id) => [id, artImage(`toy-${id}`)])));
  document.documentElement.lang = lang;
  renderPortal();
}

void boot();
