import { findBestMove } from "./search";

interface SearchRequest { id: number; fen: string; depth: number }
interface SearchResponse { id: number; result: ReturnType<typeof findBestMove>; error?: string }

const workerScope = globalThis as unknown as {
  addEventListener: (type: "message", listener: (event: MessageEvent<SearchRequest>) => void) => void;
  postMessage: (message: SearchResponse) => void;
};

workerScope.addEventListener("message", (event) => {
  const request = event.data;
  try {
    const result = findBestMove(request.fen, Math.min(4, Math.max(1, request.depth)));
    workerScope.postMessage({ id: request.id, result });
  } catch (error) {
    workerScope.postMessage({
      id: request.id,
      result: null,
      error: error instanceof Error ? error.message : "FabricFox search failed.",
    });
  }
});
