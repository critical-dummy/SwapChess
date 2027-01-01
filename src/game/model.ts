import { Chess, type Move, type Square } from "chess.js";

export type Controller = "human" | "fabricfox";
export type Color = "w" | "b";

export interface MoveResult {
  move: Move;
  swapped: boolean;
  ply: number;
}

export class SwapChessGame {
  readonly chess = new Chess();
  private owners: Record<Color, Controller> = { w: "human", b: "fabricfox" };
  private plies = 0;
  private swaps = 0;

  get board() { return this.chess.board(); }
  get fen() { return this.chess.fen(); }
  get turn(): Color { return this.chess.turn(); }
  get moveCount() { return this.plies; }
  get swapCount() { return this.swaps; }
  get moves() { return this.chess.history({ verbose: true }); }
  get isGameOver() { return this.chess.isGameOver(); }
  get isCheck() { return this.chess.isCheck(); }
  get isCheckmate() { return this.chess.isCheckmate(); }
  get isDraw() { return this.chess.isDraw(); }
  get ownersSnapshot() { return { ...this.owners }; }

  controllerFor(color: Color): Controller { return this.owners[color]; }
  get activeController(): Controller { return this.owners[this.chess.turn()]; }

  play(from: Square, to: Square, promotion?: "q" | "r" | "b" | "n"): MoveResult {
    const move = this.chess.move({ from, to, promotion });
    return this.afterMove(move);
  }

  playUci(uci: string): MoveResult {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) {
      throw new Error("FabricFox returned an invalid UCI move.");
    }
    const move = this.chess.move({
      from: uci.slice(0, 2) as Square,
      to: uci.slice(2, 4) as Square,
      promotion: uci[4] as "q" | "r" | "b" | "n" | undefined,
    });
    return this.afterMove(move);
  }

  private afterMove(move: Move): MoveResult {
    this.plies += 1;
    const swapped = this.plies % 5 === 0;
    if (swapped) {
      const previousWhite = this.owners.w;
      this.owners.w = this.owners.b;
      this.owners.b = previousWhite;
      this.swaps += 1;
    }
    return { move, swapped, ply: this.plies };
  }

  reset(): void {
    this.chess.reset();
    this.owners = { w: "human", b: "fabricfox" };
    this.plies = 0;
    this.swaps = 0;
  }
}
