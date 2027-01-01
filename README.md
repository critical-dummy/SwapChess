# SwapChess

A browser-based single-player chess game built around periodic side and piece-ownership swaps.

## Core concept

- Runs as a static web application on GitHub Pages.
- Canvas-first interface for the board and pieces.
- Five plies (individual moves by either side) trigger a board transition.
- The board rotates 180 degrees and its square colors invert.
- Player sides and piece ownership exchange.
- FabricFox is a separately designed, general-purpose browser chess engine. It must understand standard chess only; SwapChess-specific rules stay in the game layer.

## Development

```sh
npm install
npm run dev
npm run build
```

## Deployment

GitHub Actions builds the Vite app and deploys `dist/` to GitHub Pages.

## Current status

Project bootstrap. The initial UI and architecture are being established; full legal move handling, ownership transfer, and FabricFox are separate implementation steps.
