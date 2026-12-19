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
  renderPiece,
  renderPuzzleToy,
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
  private toyY = 300;

  constructor() {
    super("play");
  }

  init(data: PlayHooks): void {
    this.hooks = data;
  }

  create(): void {
    const { width, height } = this.scale;
    const bg = renderBackground(width, height);
    this.textures.addCanvas("bg", bg);
    this.add.image(width / 2, height / 2, "bg");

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
    this.toy = this.add.image(this.toyX, this.toyY, key).setDisplaySize(300, 280);
    this.toy.setData("key", key);
  }

  private spawnPieces(): void {
    const trayY = 708;
    const count = this.shape.pieces.length;
    const cloud = this.add.ellipse(195, trayY + 4, 352, count > 3 ? 188 : 156, 0xffffff, 0.82);
    cloud.setStrokeStyle(0, 0xffffff);
    this.pieces = [];

    this.shape.pieces.forEach((piece, index) => {
      const rendered = renderPiece(this.shape, piece);
      const key = `piece-${this.shape.id}-${piece.id}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      this.textures.addCanvas(key, rendered.canvas);

      const cols = count <= 3 ? count : Math.ceil(count / 2);
      const row = count <= 3 ? 0 : index < cols ? 0 : 1;
      const col = count <= 3 ? index : index < cols ? index : index - cols;
      const rowCount = count <= 3 ? count : row === 0 ? cols : count - cols;
      const gapX = count <= 2 ? 130 : count === 3 ? 108 : count === 4 ? 100 : 96;
      const homeX = 195 + (col - (rowCount - 1) / 2) * gapX;
      const homeY = trayY - (count > 3 ? 34 : 8) + row * (count > 4 ? 70 : 78);
      const maxSide = count <= 2 ? 128 : count === 3 ? 108 : count === 4 ? 92 : 70;
      const scale = Math.min(1, maxSide / Math.max(rendered.width, rendered.height));

      const sprite = this.add
        .image(homeX, homeY, key)
        .setScale(scale)
        .setInteractive({ useHandCursor: true });
      this.input.setDraggable(sprite);

      const center = pieceCenter(piece);
      const slotX = this.toyX + (center.x - 150);
      const slotY = this.toyY + (center.y - 140);

      const view: PieceView = {
        id: piece.id,
        sprite,
        homeX,
        homeY,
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
        sprite.setDepth(5);
        const dist = Phaser.Math.Distance.Between(sprite.x, sprite.y, view.slotX, view.slotY);
        if (dist <= SNAP) this.snapPiece(view);
        else this.returnPiece(view);
      });
    });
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
      this.toyX + (bubble.x - 150),
      this.toyY + (bubble.y - 140),
      10,
      0xffffff,
      0.9,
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

    for (let i = 0; i < 18; i++) {
      const bit = this.add.rectangle(
        Phaser.Math.Between(20, width - 20),
        Phaser.Math.Between(-40, 80),
        10,
        14,
        Phaser.Display.Color.HexStringToColor(
          ["#F4A29A", "#8FCBF0", "#C9B6EA", "#F6D98A", "#BFE3D4"][i % 5]!,
        ).color,
      );
      layer.add(bit);
      this.tweens.add({
        targets: bit,
        y: height + 20,
        angle: Phaser.Math.Between(-80, 80),
        duration: Phaser.Math.Between(1400, 2200),
        delay: i * 40,
      });
    }

    this.tweens.add({
      targets: this.toy,
      scale: 1.06,
      duration: 280,
      yoyo: true,
    });

    if (withNext) {
      const btn = this.add.container(width / 2, height - 92);
      const pill = this.add.graphics();
      pill.fillStyle(0xf3a39a, 1);
      pill.fillRoundedRect(-110, -36, 220, 72, 36);
      const hit = this.add.rectangle(0, 0, 220, 72, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      const arrow = this.add.triangle(8, 0, -18, -16, -18, 16, 22, 0, 0xffffff);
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
      g.fillStyle(0xfff9f1, 0.95);
      g.fillRoundedRect(x - 78, 28, 156, 52, 26);
      this.hud.add(g);
      if (withStar) {
        const star = this.add.star(x - 42, 54, 5, 7, 14, 0xf0c14a);
        this.hud.add(star);
      }
    };
    makePill(128, false);
    makePill(292, true);
    this.scoreText = this.add
      .text(128, 54, "0", {
        fontFamily: "Nunito, Trebuchet MS, sans-serif",
        fontSize: "28px",
        fontStyle: "bold",
        color: "#F4A0AE",
      })
      .setOrigin(0.5);
    this.bestText = this.add
      .text(310, 54, "0", {
        fontFamily: "Nunito, Trebuchet MS, sans-serif",
        fontSize: "28px",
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
    for (const piece of this.pieces) piece.sprite.destroy();
    this.pieces = [];
    this.children.list
      .filter((obj) => obj instanceof Phaser.GameObjects.Ellipse)
      .forEach((obj) => obj.destroy());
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
