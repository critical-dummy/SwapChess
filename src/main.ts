import "./style.css";

const canvas = document.querySelector<HTMLCanvasElement>("#chessboard");
const flipButton = document.querySelector<HTMLButtonElement>("#flip-board");
const orientationLabel = document.querySelector<HTMLElement>("#orientation-label");

if (!canvas || !flipButton || !orientationLabel) {
  throw new Error("SwapChess could not initialize its board.");
}

const context = canvas.getContext("2d");
if (!context) throw new Error("Canvas 2D is not available.");

const files = "abcdefgh";
const startingPosition = [
  "rnbqkbnr",
  "pppppppp",
  "........",
  "........",
  "........",
  "........",
  "PPPPPPPP",
  "RNBQKBNR",
];

const pieces: Record<string, string> = {
  K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙",
  k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟",
};

let flipped = false;
let pixelRatio = Math.max(1, window.devicePixelRatio || 1);

function drawBoard() {
  const bounds = canvas!.getBoundingClientRect();
  const size = Math.floor(Math.min(bounds.width, 720));
  if (!size) return;

  pixelRatio = Math.max(1, window.devicePixelRatio || 1);
  canvas!.width = Math.round(size * pixelRatio);
  canvas!.height = Math.round(size * pixelRatio);
  context!.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  const square = size / 8;
  const light = "#e7e3d8";
  const dark = "#78877c";

  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const x = col * square;
      const y = row * square;
      const isLight = (row + col) % 2 === 0;
      context!.fillStyle = isLight ? light : dark;
      context!.fillRect(x, y, square, square);

      const sourceRow = flipped ? 7 - row : row;
      const sourceCol = flipped ? 7 - col : col;
      const piece = startingPosition[sourceRow][sourceCol];
      if (piece !== ".") {
        const white = piece === piece.toUpperCase();
        context!.font = `${square * 0.76}px "Segoe UI Symbol", "Noto Sans Symbols 2", serif`;
        context!.textAlign = "center";
        context!.textBaseline = "middle";
        context!.lineWidth = Math.max(1, square * 0.018);
        context!.strokeStyle = white ? "#303632" : "#f4f0e7";
        context!.fillStyle = white ? "#fbfaf5" : "#242a27";
        context!.strokeText(pieces[piece], x + square / 2, y + square / 2 + square * 0.025);
        context!.fillText(pieces[piece], x + square / 2, y + square / 2 + square * 0.025);
      }

      context!.font = `${Math.max(9, square * 0.12)}px system-ui, sans-serif`;
      context!.fillStyle = isLight ? "#59635b" : "#f1eee5";
      if (col === 0) {
        context!.textAlign = "left";
        context!.textBaseline = "top";
        context!.fillText(String(flipped ? row + 1 : 8 - row), x + 4, y + 3);
      }
      if (row === 7) {
        context!.textAlign = "right";
        context!.textBaseline = "bottom";
        context!.fillText(files[flipped ? 7 - col : col], x + square - 4, y + square - 3);
      }
    }
  }
}

flipButton.addEventListener("click", () => {
  flipped = !flipped;
  orientationLabel.textContent = flipped ? "Black at bottom" : "White at bottom";
  drawBoard();
});

const resizeObserver = new ResizeObserver(drawBoard);
resizeObserver.observe(canvas);
window.addEventListener("resize", drawBoard);
drawBoard();
