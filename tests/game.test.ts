import { describe, expect, it } from "vitest";
import { SwapChessGame } from "../src/game/model";
import { findBestMove } from "../src/engine/search";

describe("SwapChess game rules", () => {
  it("starts as a standard chess position", () => {
    const game = new SwapChessGame();
    expect(game.fen).toContain("rnbqkbnr/pppppppp");
    expect(game.activeController).toBe("human");
    expect(game.moveCount).toBe(0);
  });

  it("does not swap ownership before the fifth ply", () => {
    const game = new SwapChessGame();
    game.play("e2", "e4");
    game.play("e7", "e5");
    game.play("g1", "f3");
    game.play("b8", "c6");
    expect(game.controllerFor("w")).toBe("human");
    expect(game.controllerFor("b")).toBe("fabricfox");
  });

  it("exchanges ownership exactly after five plies", () => {
    const game = new SwapChessGame();
    game.play("e2", "e4");
    game.play("e7", "e5");
    game.play("g1", "f3");
    game.play("b8", "c6");
    const fifth = game.play("f1", "b5");
    expect(fifth.swapped).toBe(true);
    expect(game.controllerFor("w")).toBe("fabricfox");
    expect(game.controllerFor("b")).toBe("human");
    expect(game.swapCount).toBe(1);
    expect(game.activeController).toBe("human");
  });

  it("swaps ownership again after the next five plies", () => {
    const game = new SwapChessGame();
    game.play("e2", "e4");
    game.play("e7", "e5");
    game.play("g1", "f3");
    game.play("b8", "c6");
    game.play("f1", "b5");
    game.play("g8", "f6");
    game.play("b5", "c6");
    game.play("d7", "c6");
    game.play("e1", "g1");
    const tenth = game.play("f8", "c5");
    expect(tenth.swapped).toBe(true);
    expect(game.swapCount).toBe(2);
    expect(game.controllerFor("w")).toBe("human");
    expect(game.controllerFor("b")).toBe("fabricfox");
  });

  it("FabricFox returns a legal standard-chess move", () => {
    const game = new SwapChessGame();
    const result = findBestMove(game.fen, 1);
    expect(result).not.toBeNull();
    expect(result?.uci).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
    if (result) expect(() => game.playUci(result.uci)).not.toThrow();
  });

  it("resets the position, move counter, and ownership", () => {
    const game = new SwapChessGame();
    game.play("e2", "e4");
    game.reset();
    expect(game.moveCount).toBe(0);
    expect(game.swapCount).toBe(0);
    expect(game.controllerFor("w")).toBe("human");
    expect(game.controllerFor("b")).toBe("fabricfox");
  });

  it("rejects illegal chess moves", () => {
    const game = new SwapChessGame();
    expect(() => game.play("e2", "e5")).toThrow();
    expect(game.moveCount).toBe(0);
  });
});
