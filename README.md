# SwapChess

A single-player browser chess game with a five-ply side and ownership exchange.

## Game rules

- The game uses standard chess legality.
- Every five individual moves (plies), the two player controllers exchange ownership of the white and black sides.
- The board performs a 180-degree rotation and its square palette inverts during the same transition.
- The exchange changes which player controls each color. Chess pieces remain their standard chess colors and positions.
- The active controller is determined by the side to move after the ownership exchange.

## FabricFox

FabricFox is a separate, browser-based standard chess engine. It receives a normal FEN position and searches legal standard-chess moves. It does not contain SwapChess's five-ply rule or ownership mapping. Search runs in a Web Worker so the board remains responsive.

## Stack

- TypeScript
- Canvas 2D renderer
- chess.js for standard legal move generation and game-state validation
- FabricFox alpha-beta search
- Vite
- GitHub Pages via GitHub Actions

## Development

```sh
npm install
npm run dev
npm test
npm run build
```

## Status

Playable early prototype. The board, move animation, promotion selection, legal move validation, local FabricFox opponent, five-ply ownership exchange, and board transition are implemented. Search strength and visual polish remain under active development.
