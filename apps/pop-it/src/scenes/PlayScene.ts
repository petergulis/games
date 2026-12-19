import Phaser from "phaser";
import {
  POINTS_PER_BUBBLE,
  POINTS_PER_PIECE,
  POINTS_PER_SHAPE,
  addScore,
  gameAudio,
  loadState,
  nextRound,
  type Lang,
} from "@games/shared";
import {
  renderBackground,
  renderFullToy,
  renderGlow,
  renderPiece,
  renderPuzzleToy,
  renderTrayCloud,
} from "../draw";
import { getShapes, pieceCenter, type ShapeDef } from "../shapes";

export type PlayHooks = {
  onHome: () => void;
  getLang: () => Lang;
};

type Phase = "puzzle" | "assemble" | "pop" | "win";

type PieceView = {
  id: string;
  sprite: Phaser.GameObjects.Image;
  homeX: number;
  homeY: number;
  slotX: number;
  slotY: number;
  placed: boolean;
};

const SNAP = 62;
const HINT_MS = 4500;

export class PlayScene extends Phaser.Scene {
  private hooks!: PlayHooks;
  private queue: ShapeDef[] = [];
  private lastId: string | undefined;
  private shape!: ShapeDef;
  private phase: Phase = "puzzle";
  private placed = new Set<string>();
  private popped = new Set<number>();
  private pieces: PieceView[] = [];
  private toy!: Phaser.GameObjects.Image;
  private scoreText!: Phaser.GameObjects.Text;
  private bestText!: Phaser.GameObjects.Text;
  private hud!: Phaser.GameObjects.Container;
  private overlay: Phaser.GameObjects.Container | null = null;
  private hintTimer?: Phaser.Time.TimerEvent;
  private hintGlow?: Phaser.GameObjects.Arc;
  private idleAt = 0;
  private toyX = 195;
  private toyY = 286;
  private bgImage!: Phaser.GameObjects.Image;
  private bgCanvas!: HTMLCanvasElement;
  private trayBox: { x: number; y: number; w: number; h: number } | null = null;
  private glow?: Phaser.GameObjects.Image;

  constructor() {
    super("play");
  }

  init(data: PlayHooks): void {
    this.hooks = data;
  }

  create(): void {
    const { width, height } = this.scale;
    this.bgCanvas = renderBackground(width, height);
    this.textures.addCanvas("bg", this.bgCanvas);
    this.bgImage = this.add.image(width / 2, height / 2, "bg");

    this.hud = this.add.container(0, 0);
    this.drawHud();
    this.refreshHud();

    this.queue = nextRound(getShapes(), undefined);
    this.startShape(this.queue.shift()!);

    this.input.on("pointerdown", () => {
      void gameAudio.unlock();
      this.idleAt = this.time.now;
      this.clearHint();
    });

    this.exposeDebug();
  }

  update(): void {
    if (this.phase !== "puzzle") return;
    if (this.time.now - this.idleAt > HINT_MS) this.showHint();
  }

  private startShape(shape: ShapeDef): void {
    this.clearLevel();
    this.shape = shape;
    this.lastId = shape.id;
    this.phase = "puzzle";
    this.placed = new Set();
    this.popped = new Set();
    this.hud.setVisible(true);
    this.refreshHud();
    this.drawToy();
    this.spawnPieces();
    this.idleAt = this.time.now;
  }

  private drawToy(): void {
    const key = `toy-${this.shape.id}-${[...this.placed].sort().join(",")}-${[...this.popped].sort().join(",")}-${this.phase}`;
    if (this.textures.exists(key)) this.textures.remove(key);
    const canvas =
      this.phase === "puzzle"
        ? renderPuzzleToy(this.shape, this.placed)
        : renderFullToy(this.shape, this.popped);
    this.textures.addCanvas(key, canvas);
    if (this.toy) this.toy.destroy();
    this.toy = this.add.image(this.toyX, this.toyY, key).setDisplaySize(328, 306).setDepth(3);
    this.toy.setData("key", key);
  }

  /** Hlava je vysoká; ostatné dieliky patria do mriežky vedľa nej, nie pod ňu. */
  private layoutUnicornTray<T extends { piece: { id: string }; width: number; height: number }>(
    rendered: T[],
    areaTop: number,
    areaBottom: number,
  ): { item: T; x: number; y: number; scale: number }[] {
    const head = rendered.find((item) => item.piece.id === "p0") ?? rendered[0]!;
    const byId = (id: string) => rendered.find((item) => item.piece.id === id)!;
    const topRow = [byId("p1"), byId("p2")];
    const bottomRow = [byId("p3"), byId("p4")];
    const gap = 14;
    const areaLeft = 38;
    const areaRight = 352;
    const areaH = areaBottom - areaTop;

    const headScale = Math.min(1.02, areaH / head.height, 118 / head.width);
    const headW = head.width * headScale;
    const headX = areaLeft + headW / 2;
    const headY = areaTop + areaH / 2;

    const gridLeft = areaLeft + headW + gap;
    const gridW = areaRight - gridLeft;
    const topH = Math.max(...topRow.map((item) => item.height));
    const bottomH = Math.max(...bottomRow.map((item) => item.height));
    const topW = topRow.reduce((sum, item) => sum + item.width, 0);
    const bottomW = bottomRow.reduce((sum, item) => sum + item.width, 0);
    const gridScale = Math.min(
      1.02,
      (gridW - gap) / topW,
      (gridW - gap) / bottomW,
      (areaH - gap) / (topH + bottomH),
    );
    const gridH = (topH + bottomH) * gridScale + gap;
    let rowTop = areaTop + (areaH - gridH) / 2;
    const slots: { item: T; x: number; y: number; scale: number }[] = [
      { item: head, x: headX, y: headY, scale: headScale },
    ];
    for (const row of [topRow, bottomRow]) {
      const rowH = Math.max(...row.map((item) => item.height)) * gridScale;
      const rowW = row.reduce((sum, item) => sum + item.width, 0) * gridScale + gap;
      let cursorX = gridLeft + (gridW - rowW) / 2;
      const homeY = rowTop + rowH / 2;
      for (const item of row) {
        const drawW = item.width * gridScale;
        slots.push({ item, x: cursorX + drawW / 2, y: homeY, scale: gridScale });
        cursorX += drawW + gap;
      }
      rowTop += rowH + gap;
    }
    return slots;
  }

  private paintSceneBg(withTray: boolean): void {
    const canvas = document.createElement("canvas");
    canvas.width = this.bgCanvas.width;
    canvas.height = this.bgCanvas.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D nie je dostupný");
    ctx.drawImage(this.bgCanvas, 0, 0);
    if (withTray && this.trayBox) {
      ctx.drawImage(renderTrayCloud(this.trayBox.w, this.trayBox.h), this.trayBox.x, this.trayBox.y);
    }
    if (this.textures.exists("bg")) this.textures.remove("bg");
    this.textures.addCanvas("bg", canvas);
    this.bgImage.setTexture("bg");
  }

  private spawnPieces(): void {
    const count = this.shape.pieces.length;
    const trayW = 366;
    const trayH = count > 3 ? 312 : 248;
    const trayTop = count > 3 ? 508 : 568;
    this.trayBox = { x: (390 - trayW) / 2, y: trayTop, w: trayW, h: trayH };
    this.paintSceneBg(true);
    this.pieces = [];

    const rendered = this.shape.pieces.map((piece) => {
      const art = renderPiece(this.shape, piece);
      const key = `piece-${this.shape.id}-${piece.id}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      this.textures.addCanvas(key, art.canvas);
      return { piece, key, width: art.width, height: art.height };
    });

    const gap = 16;
    const areaTop = trayTop + 22;
    const areaBottom = trayTop + trayH - 22;
    const areaH = areaBottom - areaTop;

    type Slot = { item: (typeof rendered)[number]; x: number; y: number; scale: number };
    const slots: Slot[] = [];
    if (this.shape.id === "jednorozec" && rendered.length === 5) {
      slots.push(...this.layoutUnicornTray(rendered, areaTop, areaBottom));
    } else {
      const rows =
        count <= 3
          ? [rendered]
          : count === 4
            ? [rendered.slice(0, 2), rendered.slice(2)]
            : [rendered.slice(0, 2), rendered.slice(2, 5)];
      const rowGap = 14;
      const innerW = trayW - 40;
      const rowHeights = rows.map((row) => Math.max(...row.map((item) => item.height)));
      const contentWidths = rows.map((row) => row.reduce((sum, item) => sum + item.width, 0));
      const scale = Math.min(
        1.08,
        ...rows.map((row, i) => (innerW - gap * (row.length - 1)) / contentWidths[i]!),
        (areaH - rowGap * (rows.length - 1)) / rowHeights.reduce((sum, h) => sum + h, 0),
      );
      const totalH =
        rowHeights.reduce((sum, h) => sum + h, 0) * scale + rowGap * (rows.length - 1);
      let cursorY = areaTop + (areaH - totalH) / 2;
      rows.forEach((row, rowIndex) => {
        const rowH = rowHeights[rowIndex]! * scale;
        const rowW = contentWidths[rowIndex]! * scale + gap * (row.length - 1);
        let cursorX = 195 - rowW / 2;
        const homeY = cursorY + rowH / 2;
        row.forEach((item) => {
          const drawW = item.width * scale;
          slots.push({ item, x: cursorX + drawW / 2, y: homeY, scale });
          cursorX += drawW + gap;
        });
        cursorY += rowH + rowGap;
      });
    }

    for (const slot of slots) {
      const { item, scale } = slot;
      const sprite = this.add
        .image(slot.x, slot.y, item.key)
        .setScale(scale)
        .setDepth(8)
        .setInteractive({ useHandCursor: true });
      this.input.setDraggable(sprite);

      const center = pieceCenter(item.piece);
      const slotX = this.toyX + (center.x - 150) * (328 / 300);
      const slotY = this.toyY + (center.y - 140) * (306 / 280);

      const view: PieceView = {
        id: item.piece.id,
        sprite,
        homeX: slot.x,
        homeY: slot.y,
        slotX,
        slotY,
        placed: false,
      };
      this.pieces.push(view);

      sprite.on("dragstart", () => {
        if (view.placed || this.phase !== "puzzle") return;
        sprite.setScale(scale * 1.08);
        sprite.setDepth(20);
        gameAudio.playClick();
      });
      sprite.on("drag", (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
        if (view.placed || this.phase !== "puzzle") return;
        sprite.setPosition(dragX, dragY);
      });
      sprite.on("dragend", () => {
        if (view.placed || this.phase !== "puzzle") return;
        sprite.setScale(scale);
        sprite.setDepth(8);
        const dist = Phaser.Math.Distance.Between(sprite.x, sprite.y, view.slotX, view.slotY);
        if (dist <= SNAP) this.snapPiece(view);
        else this.returnPiece(view);
      });
    }
  }

  private snapPiece(view: PieceView): void {
    view.placed = true;
    view.sprite.disableInteractive();
    this.tweens.add({
      targets: view.sprite,
      x: view.slotX,
      y: view.slotY,
      scale: view.sprite.scaleX * 0.96,
      duration: 160,
      ease: "Back.Out",
    });
    this.placed.add(view.id);
    addScore(POINTS_PER_PIECE);
    this.refreshHud();
    gameAudio.playSnap();
    this.time.delayedCall(180, () => {
      view.sprite.setVisible(false);
      this.drawToy();
      if (this.placed.size === this.shape.pieces.length) this.finishPuzzle();
    });
  }

  private returnPiece(view: PieceView): void {
    this.tweens.add({
      targets: view.sprite,
      x: view.homeX,
      y: view.homeY,
      duration: 280,
      ease: "Sine.Out",
    });
  }

  private finishPuzzle(): void {
    this.phase = "assemble";
    this.hud.setVisible(false);
    this.clearHint();
    gameAudio.playFanfare();
    this.celebrate(false);
    this.time.delayedCall(1400, () => this.startPop());
  }

  private startPop(): void {
    this.phase = "pop";
    this.overlay?.destroy();
    this.overlay = null;
    this.paintSceneBg(true);
    this.hud.setVisible(true);
    this.refreshHud();
    this.drawToy();
    this.toy.setInteractive();
    this.toy.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.phase !== "pop") return;
      const localX = (pointer.x - this.toyX) / (this.toy.displayWidth / 300) + 150;
      const localY = (pointer.y - this.toyY) / (this.toy.displayHeight / 280) + 140;
      this.shape.bubbles.forEach((bubble, index) => {
        if (this.popped.has(index)) return;
        const d = Phaser.Math.Distance.Between(localX, localY, bubble.x, bubble.y);
        if (d <= bubble.r + 8) this.popBubble(index);
      });
    });
  }

  private popBubble(index: number): void {
    this.popped.add(index);
    addScore(POINTS_PER_BUBBLE);
    this.refreshHud();
    gameAudio.playPop();
    const bubble = this.shape.bubbles[index]!;
    const spark = this.add.circle(
      this.toyX + (bubble.x - 150) * (this.toy.displayWidth / 300),
      this.toyY + (bubble.y - 140) * (this.toy.displayHeight / 280),
      12,
      0xffffff,
      0.95,
    );
    this.tweens.add({
      targets: spark,
      scale: 2.2,
      alpha: 0,
      duration: 220,
      onComplete: () => spark.destroy(),
    });
    this.drawToy();
    if (this.phase === "pop") {
      this.toy.setInteractive();
    }
    if (this.popped.size === this.shape.bubbles.length) this.finishPop();
  }

  private finishPop(): void {
    this.phase = "win";
    this.hud.setVisible(false);
    addScore(POINTS_PER_SHAPE);
    this.refreshHud();
    gameAudio.playFanfare();
    this.celebrate(true);
  }

  private celebrate(withNext: boolean): void {
    this.overlay?.destroy();
    const { width, height } = this.scale;
    const layer = this.add.container(0, 0).setDepth(40);
    this.overlay = layer;

    for (let i = 0; i < 28; i++) {
      const color = Phaser.Display.Color.HexStringToColor(
        ["#F4A29A", "#8FCBF0", "#C9B6EA", "#F6D98A", "#BFE3D4", "#F4A0AE"][i % 6]!,
      ).color;
      const bit =
        i % 3 === 0
          ? this.add.circle(Phaser.Math.Between(16, width - 16), Phaser.Math.Between(-50, 40), 6, color)
          : this.add.rectangle(
              Phaser.Math.Between(16, width - 16),
              Phaser.Math.Between(-50, 60),
              11,
              15,
              color,
            );
      layer.add(bit);
      this.tweens.add({
        targets: bit,
        y: height + 24,
        angle: Phaser.Math.Between(-90, 90),
        duration: Phaser.Math.Between(1600, 2600),
        delay: i * 28,
      });
    }

    if (!this.textures.exists("toy-glow")) {
      this.textures.addCanvas("toy-glow", renderGlow(360, 300));
    }
    this.glow?.destroy();
    this.glow = this.add
      .image(this.toyX, this.toyY + 8, "toy-glow")
      .setDisplaySize(420, 340)
      .setDepth(2)
      .setAlpha(1);
    this.toy.setDepth(3);
    this.tweens.add({
      targets: this.glow,
      alpha: 0.45,
      scaleX: 1.08,
      scaleY: 1.08,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });
    this.tweens.add({
      targets: this.toy,
      scale: 1.06,
      duration: 280,
      yoyo: true,
    });
    this.paintSceneBg(false);

    if (withNext) {
      const btn = this.add.container(width / 2, height - 92);
      const pill = this.add.graphics();
      pill.fillStyle(0xd88980, 0.32);
      pill.fillRoundedRect(-118, -28, 236, 78, 39);
      pill.fillStyle(0xf3a39a, 1);
      pill.fillRoundedRect(-118, -36, 236, 76, 38);
      pill.fillStyle(0xffffff, 0.22);
      pill.fillRoundedRect(-96, -30, 120, 16, 8);
      const hit = this.add.rectangle(0, 0, 236, 76, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      const arrow = this.add.graphics();
      arrow.fillStyle(0xffffff, 1);
      arrow.fillRoundedRect(-28, -7, 42, 14, 7);
      arrow.fillTriangle(8, -18, 8, 18, 34, 0);
      btn.add([pill, hit, arrow]);
      layer.add(btn);
      hit.on("pointerup", () => this.nextShape());
    }
  }

  private nextShape(): void {
    if (this.queue.length === 0) {
      this.queue = nextRound(getShapes(), this.lastId);
    }
    this.startShape(this.queue.shift()!);
  }

  private drawHud(): void {
    const makePill = (x: number, withStar: boolean) => {
      const g = this.add.graphics();
      g.fillStyle(0xc9b8a4, 0.28);
      g.fillRoundedRect(x - 86, 36, 172, 58, 29);
      g.fillStyle(0xfff9f1, 1);
      g.fillRoundedRect(x - 88, 26, 176, 58, 29);
      g.fillStyle(0xffffff, 0.55);
      g.fillRoundedRect(x - 70, 32, 88, 12, 6);
      this.hud.add(g);
      if (withStar) {
        const star = this.add.star(x - 46, 55, 5, 8, 16, 0xf0c14a);
        this.hud.add(star);
      }
    };
    makePill(124, false);
    makePill(294, true);
    this.scoreText = this.add
      .text(124, 56, "0", {
        fontFamily: "Nunito, Trebuchet MS, sans-serif",
        fontSize: "32px",
        fontStyle: "bold",
        color: "#F4A0AE",
      })
      .setOrigin(0.5);
    this.bestText = this.add
      .text(314, 56, "0", {
        fontFamily: "Nunito, Trebuchet MS, sans-serif",
        fontSize: "32px",
        fontStyle: "bold",
        color: "#F4A0AE",
      })
      .setOrigin(0.5);
    this.hud.add([this.scoreText, this.bestText]);

    const homeBg = this.add.circle(32, 54, 18, 0xfff9f1, 0.95).setInteractive({ useHandCursor: true });
    const home = this.add
      .text(32, 54, "←", {
        fontFamily: "Nunito, sans-serif",
        fontSize: "22px",
        color: "#C98990",
      })
      .setOrigin(0.5);
    homeBg.on("pointerup", () => this.hooks.onHome());
    this.hud.add([homeBg, home]);
  }

  private refreshHud(): void {
    const state = loadState();
    this.scoreText.setText(String(state.score));
    this.bestText.setText(String(state.best));
  }

  private showHint(): void {
    if (this.hintGlow || this.phase !== "puzzle") return;
    const missing = this.pieces.find((p) => !p.placed);
    if (!missing) return;
    this.hintGlow = this.add.circle(missing.slotX, missing.slotY, 28, 0xffffff, 0.28);
    this.tweens.add({
      targets: this.hintGlow,
      alpha: 0.08,
      scale: 1.25,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });
  }

  private clearHint(): void {
    this.hintGlow?.destroy();
    this.hintGlow = undefined;
  }

  private clearLevel(): void {
    this.clearHint();
    this.overlay?.destroy();
    this.overlay = null;
    this.toy?.destroy();
    this.trayBox = null;
    this.paintSceneBg(false);
    this.glow?.destroy();
    this.glow = undefined;
    for (const piece of this.pieces) piece.sprite.destroy();
    this.pieces = [];
  }

  private exposeDebug(): void {
    const api = {
      phase: () => this.phase,
      shapeId: () => this.shape?.id,
      score: () => loadState().score,
      best: () => loadState().best,
      lang: () => this.hooks.getLang(),
      pieceCount: () => this.shape.pieces.length,
      bubbleCount: () => this.shape.bubbles.length,
      placedCount: () => this.placed.size,
      poppedCount: () => this.popped.size,
      snapAll: () => {
        for (const piece of [...this.pieces]) {
          if (!piece.placed) this.snapPiece(piece);
        }
      },
      popAll: () => {
        this.shape.bubbles.forEach((_, i) => {
          if (!this.popped.has(i)) this.popBubble(i);
        });
      },
      next: () => this.nextShape(),
      startShape: (id: string) => {
        const shape = getShapes().find((item) => item.id === id);
        if (shape) this.startShape(shape);
      },
      missFirst: () => {
        const piece = this.pieces.find((p) => !p.placed);
        if (!piece) return;
        piece.sprite.setPosition(piece.homeX + 40, piece.homeY - 80);
        this.returnPiece(piece);
      },
    };
    (window as unknown as { __POPIT__?: typeof api }).__POPIT__ = api;
  }
}
