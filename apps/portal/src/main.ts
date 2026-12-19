import "./style.css";
import Phaser from "phaser";
import { getShapes, renderBackground, renderFullToy, startPopIt } from "@games/pop-it";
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

function unicornCanvas(): HTMLCanvasElement {
  const shape = getShapes().find((item) => item.id === "jednorozec") ?? getShapes()[0]!;
  return renderFullToy(shape);
}

function renderPortal(): void {
  if (game) return;
  const garden = renderBackground(430, 844);
  app.innerHTML = `
    <div class="shell">
      <canvas class="garden" width="430" height="844"></canvas>
      <div class="phone">
        <div class="lang" role="group" aria-label="Language">
          <button type="button" data-lang="sk" aria-pressed="${lang === "sk"}">${t(lang, "langSk")}</button>
          <button type="button" data-lang="en" aria-pressed="${lang === "en"}">${t(lang, "langEn")}</button>
        </div>
        <div class="logo" aria-label="Pop-it">
          <span>P</span><span>o</span><span>p</span><span>-</span><span>i</span><span>t</span>
        </div>
        <div class="card">
          <canvas id="hero" width="300" height="280"></canvas>
          <button class="play" type="button" aria-label="${t(lang, "play")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>
          </button>
        </div>
        <button class="gear" type="button" aria-label="${t(lang, "parentTitle")}">⚙</button>
      </div>
    </div>
  `;

  const gardenCanvas = app.querySelector<HTMLCanvasElement>(".garden");
  gardenCanvas?.getContext("2d")?.drawImage(garden, 0, 0);
  const hero = app.querySelector<HTMLCanvasElement>("#hero");
  const art = unicornCanvas();
  hero?.getContext("2d")?.drawImage(art, 0, 0);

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

document.documentElement.lang = lang;
renderPortal();
