import "./style.css";
import { FabricFox } from "./engine/client";
import { SwapChessGame } from "./game/model";
import { CanvasBoard, type RenderPiece } from "./render/board";

const canvas = document.querySelector<HTMLCanvasElement>("#chessboard");
const statusLabel = document.querySelector<HTMLElement>("#game-status");
const orientationLabel = document.querySelector<HTMLElement>("#orientation-label");
const moveCountLabel = document.querySelector<HTMLElement>("#move-count");
const cycleCountLabel = document.querySelector<HTMLElement>("#cycle-count");
const progressBar = document.querySelector<HTMLElement>("#cycle-progress");
const whiteOwnerLabel = document.querySelector<HTMLElement>("#white-owner");
const blackOwnerLabel = document.querySelector<HTMLElement>("#black-owner");
const moveList = document.querySelector<HTMLOListElement>("#move-list");
const restartButton = document.querySelector<HTMLButtonElement>("#restart-game");
const flipButton = document.querySelector<HTMLButtonElement>("#flip-board");
const promotionPicker = document.querySelector<HTMLElement>("#promotion-picker");
const promotionButtons = promotionPicker?.querySelectorAll<HTMLButtonElement>("[data-promotion]");

if (!canvas || !statusLabel || !orientationLabel || !moveCountLabel || !cycleCountLabel || !progressBar ||
    !whiteOwnerLabel || !blackOwnerLabel || !moveList || !restartButton || !flipButton || !promotionPicker || !promotionButtons) {
  throw new Error("SwapChess interface is incomplete.");
}

const status = statusLabel!;
const orientation = orientationLabel!;
const moveCount = moveCountLabel!;
const cycleCount = cycleCountLabel!;
const cycleProgress = progressBar!;
const whiteOwner = whiteOwnerLabel!;
const blackOwner = blackOwnerLabel!;
const historyList = moveList!;
const promotionDialog = promotionPicker!;
const promotionControls = promotionButtons!;

const game = new SwapChessGame();
const board = new CanvasBoard(canvas);
const fabricFox = new FabricFox();

let selected: string | null = null;
let legalTargets: string[] = [];
let lastMove: { from: string; to: string } | null = null;
let busy = false;
let pendingPromotion: { from: string; to: string; piece: RenderPiece } | null = null;
let requestId = 0;

function render(): void {
  board.render({
    board: game.board.map((row) => row.map((piece) => piece ? { type: piece.type, color: piece.color } : null)),
    selected,
    legalTargets,
    lastMove,
  });
  const owners = game.ownersSnapshot;
  whiteOwner.textContent = owners.w === "human" ? "You" : "FabricFox";
  blackOwner.textContent = owners.b === "human" ? "You" : "FabricFox";
  orientation.textContent = "You control " + (game.activeController === "human" ? "the side to move" : "the other side");
  moveCount.textContent = String(game.moveCount);
  cycleCount.textContent = String(game.moveCount % 5) + " / 5";
  cycleProgress.style.width = ((game.moveCount % 5) * 20) + "%";
  historyList.replaceChildren();
  const history = game.moves;
  history.slice(-12).forEach((move, index) => {
    const item = document.createElement("li");
    const absoluteIndex = Math.max(0, history.length - 12) + index;
    item.textContent = (Math.floor(absoluteIndex / 2) + 1) + (absoluteIndex % 2 === 0 ? ". " : "... ") + move.san;
    historyList.append(item);
  });
  if (game.isGameOver) {
    status.textContent = game.isCheckmate ? "Checkmate" : "Draw";
  } else if (busy) {
    statusLabel.textContent = game.activeController === "fabricfox" ? "FabricFox is thinking" : "Changing sides";
  } else if (game.isCheck) {
    statusLabel.textContent = "Check";
  } else {
    statusLabel.textContent = game.activeController === "human" ? "Your move" : "FabricFox to move";
  }
}

function clearSelection(): void {
  selected = null;
  legalTargets = [];
}

function selectSquare(square: string): void {
  const row = 8 - Number(square[1]);
  const col = square.charCodeAt(0) - 97;
  const piece = game.board[row]?.[col];
  if (!piece || piece.color !== game.turn || game.activeController !== "human") {
    clearSelection();
    render();
    return;
  }
  selected = square;
  legalTargets = game.chess.moves({ square: square as never, verbose: true }).map((move) => move.to);
  render();
}

function showPromotion(from: string, to: string, piece: RenderPiece): void {
  pendingPromotion = { from, to, piece };
  promotionDialog.hidden = false;
  promotionControls.forEach((button) => button.focus());
}

function closePromotion(): void {
  pendingPromotion = null;
  promotionPicker.hidden = true;
}

async function performMove(from: string, to: string, promotion?: "q" | "r" | "b" | "n"): Promise<void> {
  if (busy || game.activeController !== "human") return;
  const row = 8 - Number(from[1]);
  const col = from.charCodeAt(0) - 97;
  const moving = game.board[row]?.[col];
  if (!moving) return;
  busy = true;
  clearSelection();
  let result;
  try {
    result = game.play(from as never, to as never, promotion);
  } catch {
    busy = false;
    render();
    return;
  }
  lastMove = { from, to };
  render();
  await board.animateMove(from, to, { type: moving.type, color: moving.color });
  if (result.swapped) {
    await board.animateSwap();
  }
  busy = false;
  render();
  void continueGame();
}

async function continueGame(): Promise<void> {
  if (game.isGameOver || busy || game.activeController !== "fabricfox") return;
  busy = true;
  render();
  const id = ++requestId;
  try {
    const result = await fabricFox.search(game.fen, 3);
    if (id !== requestId || !result) {
      busy = false;
      render();
      return;
    }
    const uci = result.uci;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const row = 8 - Number(from[1]);
    const col = from.charCodeAt(0) - 97;
    const moving = game.board[row]?.[col];
    if (!moving) throw new Error("FabricFox selected an empty square.");
    const moveResult = game.playUci(uci);
    lastMove = { from, to };
    render();
    await board.animateMove(from, to, { type: moving.type, color: moving.color });
    if (moveResult.swapped) await board.animateSwap();
  } catch (error) {
    console.error(error);
    statusLabel.textContent = "FabricFox error";
  } finally {
    busy = false;
    render();
    if (!game.isGameOver && game.activeController === "fabricfox") void continueGame();
  }
}

canvas.addEventListener("pointerup", (event) => {
  if (busy || board.isAnimating || game.activeController !== "human" || game.isGameOver) return;
  const square = board.squareAt(event.clientX, event.clientY);
  if (!square) return;
  if (selected && legalTargets.includes(square)) {
    const row = 8 - Number(selected[1]);
    const col = selected.charCodeAt(0) - 97;
    const piece = game.board[row]?.[col];
    const targetRow = 8 - Number(square[1]);
    const targetPiece = game.board[targetRow]?.[square.charCodeAt(0) - 97];
    if (piece?.type === "p" && (square.endsWith("8") || square.endsWith("1"))) {
      showPromotion(selected, square, { type: piece.type, color: piece.color });
      return;
    }
    if (targetPiece || piece) {
      void performMove(selected, square);
      return;
    }
  }
  selectSquare(square);
});

promotionButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (!pendingPromotion) return;
    const move = pendingPromotion;
    const promotion = button.dataset.promotion as "q" | "r" | "b" | "n";
    closePromotion();
    void performMove(move.from, move.to, promotion);
  });
});

restartButton.addEventListener("click", () => {
  requestId += 1;
  game.reset();
  selected = null;
  legalTargets = [];
  lastMove = null;
  pendingPromotion = null;
  promotionPicker.hidden = true;
  busy = false;
  render();
});

flipButton.addEventListener("click", async () => {
  if (busy || board.isAnimating) return;
  busy = true;
  await board.flipView();
  busy = false;
  render();
});

window.addEventListener("beforeunload", () => {
  fabricFox.terminate();
  board.destroy();
});

render();
