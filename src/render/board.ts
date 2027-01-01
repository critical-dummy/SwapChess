import type { Color } from "../game/model";

export interface RenderPiece { type: string; color: Color }
export type BoardPosition = (RenderPiece | null)[][];

export interface BoardRenderState {
  board: BoardPosition;
  selected: string | null;
  legalTargets: string[];
  lastMove: { from: string; to: string } | null;
}

const FILES = "abcdefgh";
const GLYPHS: Record<string, string> = {
  wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
};
const LIGHT = "#e7e3d8";
const DARK = "#78877c";

function mixColor(a: string, b: string, amount: number): string {
  const parse = (hex: string) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
  const aa = parse(a);
  const bb = parse(b);
  const channels = aa.map((value, index) => Math.round(value + (bb[index] - value) * amount));
  return "#" + channels.map((value) => value.toString(16).padStart(2, "0")).join("");
}

function easeInOut(value: number): number {
  return value < 0.5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

interface MoveAnimation {
  from: string; to: string; piece: RenderPiece; started: number; duration: number; resolve: () => void;
}
interface RotationAnimation {
  started: number; duration: number; invertPalette: boolean; resolve: () => void;
}

export class CanvasBoard {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private size = 0;
  private flipped = false;
  private paletteInverted = false;
  private angle = 0;
  private paletteProgress = 0;
  private moveAnimation: MoveAnimation | null = null;
  private rotationAnimation: RotationAnimation | null = null;
  private latest: BoardRenderState | null = null;
  private pixelRatio = 1;
  private readonly resizeObserver: ResizeObserver;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is unavailable.");
    this.context = context;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  get isAnimating(): boolean { return this.moveAnimation !== null || this.rotationAnimation !== null; }

  render(state: BoardRenderState): void {
    this.latest = state;
    this.draw(performance.now());
  }

  private resize(): void {
    const bounds = this.canvas.getBoundingClientRect();
    this.size = Math.floor(Math.min(bounds.width, 760));
    if (!this.size) return;
    this.pixelRatio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    this.canvas.width = Math.round(this.size * this.pixelRatio);
    this.canvas.height = Math.round(this.size * this.pixelRatio);
    this.draw(performance.now());
  }

  private squarePoint(square: string): { x: number; y: number } {
    const col = FILES.indexOf(square[0]);
    const row = 8 - Number(square[1]);
    const displayCol = this.flipped ? 7 - col : col;
    const displayRow = this.flipped ? 7 - row : row;
    const cell = this.size / 8;
    return { x: displayCol * cell, y: displayRow * cell };
  }

  private drawPiece(piece: RenderPiece, x: number, y: number, cell: number): void {
    const glyph = GLYPHS[piece.color + piece.type] ?? "?";
    const ctx = this.context;
    ctx.font = (cell * 0.76) + 'px "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = Math.max(1, cell * 0.018);
    ctx.strokeStyle = piece.color === "w" ? "#303632" : "#f4f0e7";
    ctx.fillStyle = piece.color === "w" ? "#fbfaf5" : "#242a27";
    ctx.strokeText(glyph, x + cell / 2, y + cell / 2 + cell * 0.025);
    ctx.fillText(glyph, x + cell / 2, y + cell / 2 + cell * 0.025);
  }

  private draw(now: number): void {
    if (!this.latest || !this.size) return;
    let moveFinished: (() => void) | null = null;
    let rotationFinished: (() => void) | null = null;

    if (this.moveAnimation) {
      const progress = Math.min(1, (now - this.moveAnimation.started) / this.moveAnimation.duration);
      if (progress >= 1) {
        moveFinished = this.moveAnimation.resolve;
        this.moveAnimation = null;
      }
    }
    if (this.rotationAnimation) {
      const progress = Math.min(1, (now - this.rotationAnimation.started) / this.rotationAnimation.duration);
      const eased = easeInOut(progress);
      this.angle = Math.PI * eased;
      this.paletteProgress = this.rotationAnimation.invertPalette ? eased : 0;
      if (progress >= 1) {
        this.flipped = !this.flipped;
        if (this.rotationAnimation.invertPalette) this.paletteInverted = !this.paletteInverted;
        rotationFinished = this.rotationAnimation.resolve;
        this.rotationAnimation = null;
        this.angle = 0;
        this.paletteProgress = 0;
      }
    }

    const ctx = this.context;
    const cell = this.size / 8;
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.clearRect(0, 0, this.size, this.size);
    ctx.save();
    ctx.translate(this.size / 2, this.size / 2);
    ctx.rotate(this.angle);
    ctx.translate(-this.size / 2, -this.size / 2);

    const light = mixColor(LIGHT, DARK, this.paletteProgress);
    const dark = mixColor(DARK, LIGHT, this.paletteProgress);
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const originalLight = (row + col) % 2 === 0;
        const useLight = this.paletteInverted ? !originalLight : originalLight;
        ctx.fillStyle = useLight ? light : dark;
        ctx.fillRect(col * cell, row * cell, cell + 0.5, cell + 0.5);
      }
    }

    const targets = new Set(this.latest.legalTargets);
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const actualRow = this.flipped ? 7 - row : row;
        const actualCol = this.flipped ? 7 - col : col;
        const square = FILES[actualCol] + String(8 - actualRow);
        const x = col * cell;
        const y = row * cell;
        if (this.latest.lastMove && (square === this.latest.lastMove.from || square === this.latest.lastMove.to)) {
          ctx.fillStyle = "rgba(221, 190, 102, 0.28)";
          ctx.fillRect(x, y, cell, cell);
        }
        if (square === this.latest.selected) {
          ctx.fillStyle = "rgba(74, 115, 75, 0.58)";
          ctx.fillRect(x, y, cell, cell);
        }
        if (targets.has(square)) {
          const piece = this.latest.board[actualRow][actualCol];
          if (piece) {
            ctx.beginPath();
            ctx.strokeStyle = "rgba(44, 57, 48, 0.72)";
            ctx.lineWidth = Math.max(2, cell * 0.055);
            ctx.arc(x + cell / 2, y + cell / 2, cell * 0.43, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.fillStyle = "rgba(35, 47, 39, 0.34)";
            ctx.arc(x + cell / 2, y + cell / 2, cell * 0.12, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        const piece = this.latest.board[actualRow][actualCol];
        const movingTo = this.moveAnimation?.to === square;
        if (piece && !movingTo) this.drawPiece(piece, x, y, cell);
      }
    }

    if (this.moveAnimation) {
      const progress = Math.min(1, (now - this.moveAnimation.started) / this.moveAnimation.duration);
      const eased = easeInOut(progress);
      const from = this.squarePoint(this.moveAnimation.from);
      const to = this.squarePoint(this.moveAnimation.to);
      this.drawPiece(
        this.moveAnimation.piece,
        from.x + (to.x - from.x) * eased,
        from.y + (to.y - from.y) * eased,
        cell,
      );
    }

    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const actualRow = this.flipped ? 7 - row : row;
        const actualCol = this.flipped ? 7 - col : col;
        const isLight = ((row + col) % 2 === 0) !== this.paletteInverted;
        ctx.fillStyle = isLight ? "#59635b" : "#f1eee5";
        ctx.font = (Math.max(9, cell * 0.12)) + 'px system-ui, sans-serif';
        if (col === 0) {
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillText(String(8 - actualRow), col * cell + 4, row * cell + 3);
        }
        if (row === 7) {
          ctx.textAlign = "right";
          ctx.textBaseline = "bottom";
          ctx.fillText(FILES[actualCol], col * cell + cell - 4, row * cell + cell - 3);
        }
      }
    }
    ctx.restore();

    moveFinished?.();
    rotationFinished?.();
    if (this.moveAnimation || this.rotationAnimation) requestAnimationFrame((time) => this.draw(time));
  }

  animateMove(from: string, to: string, piece: RenderPiece): Promise<void> {
    return new Promise((resolve) => {
      this.moveAnimation = { from, to, piece, started: performance.now(), duration: 230, resolve };
      requestAnimationFrame((time) => this.draw(time));
    });
  }

  private rotate(duration: number, invertPalette: boolean): Promise<void> {
    return new Promise((resolve) => {
      this.rotationAnimation = { started: performance.now(), duration, invertPalette, resolve };
      requestAnimationFrame((time) => this.draw(time));
    });
  }

  animateSwap(): Promise<void> { return this.rotate(1050, true); }
  flipView(): Promise<void> { return this.rotate(520, false); }

  squareAt(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect();
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (row < 0 || row > 7 || col < 0 || col > 7) return null;
    const actualRow = this.flipped ? 7 - row : row;
    const actualCol = this.flipped ? 7 - col : col;
    return FILES[actualCol] + String(8 - actualRow);
  }

  destroy(): void { this.resizeObserver.disconnect(); }
}
