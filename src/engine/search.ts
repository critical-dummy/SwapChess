import { Chess, type Move, type PieceSymbol } from "chess.js";

const VALUE: Record<PieceSymbol, number> = {
  p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000,
};

function evaluate(chess: Chess, rootColor: "w" | "b"): number {
  if (chess.isCheckmate()) return chess.turn() === rootColor ? -100000 : 100000;
  if (chess.isDraw()) return 0;

  const board = chess.board();
  let score = 0;
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = board[row][col];
      if (!piece) continue;
      const sign = piece.color === rootColor ? 1 : -1;
      const center = 3.5 - (Math.abs(3.5 - row) + Math.abs(3.5 - col)) / 2;
      const positional = piece.type === "p" ? (piece.color === "w" ? 6 - row : row - 1) * 7 : center * (piece.type === "n" || piece.type === "b" ? 9 : 3);
      score += sign * (VALUE[piece.type] + positional);
    }
  }
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => {
    const value = (move: Move) => (move.captured ? VALUE[move.captured] * 10 - VALUE[move.piece] : 0) + (move.promotion ? VALUE[move.promotion] : 0);
    return value(b) - value(a);
  });
}

function search(chess: Chess, depth: number, alpha: number, beta: number, rootColor: "w" | "b", budget: { nodes: number }): number {
  budget.nodes += 1;
  if (depth === 0 || chess.isGameOver() || budget.nodes > 90000) return evaluate(chess, rootColor);

  const maximizing = chess.turn() === rootColor;
  let best = maximizing ? -Infinity : Infinity;
  const moves = orderMoves(chess.moves({ verbose: true }));
  for (const move of moves) {
    chess.move(move);
    const score = search(chess, depth - 1, alpha, beta, rootColor, budget);
    chess.undo();
    if (maximizing) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (beta <= alpha || budget.nodes > 90000) break;
  }
  return best;
}

export interface SearchResult {
  uci: string;
  san: string;
  depth: number;
  nodes: number;
}

export function findBestMove(fen: string, requestedDepth = 3): SearchResult | null {
  const chess = new Chess(fen);
  if (chess.isGameOver()) return null;
  const rootColor = chess.turn();
  const budget = { nodes: 0 };
  const moves = orderMoves(chess.moves({ verbose: true }));
  let bestMove: Move | null = null;
  let bestScore = -Infinity;
  let alpha = -Infinity;
  for (const move of moves) {
    chess.move(move);
    const score = search(chess, Math.max(0, requestedDepth - 1), alpha, Infinity, rootColor, budget);
    chess.undo();
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    alpha = Math.max(alpha, bestScore);
    if (budget.nodes > 90000) break;
  }
  if (!bestMove) return null;
  return {
    uci: bestMove.from + bestMove.to + (bestMove.promotion ?? ""),
    san: bestMove.san,
    depth: requestedDepth,
    nodes: budget.nodes,
  };
}
