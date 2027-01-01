import type { SearchResult } from "./search";

interface PendingSearch {
  resolve: (result: SearchResult | null) => void;
  reject: (error: Error) => void;
}

interface WorkerResponse {
  id: number;
  result: SearchResult | null;
  error?: string;
}

export class FabricFox {
  private readonly worker = new Worker(new URL("./fabricfox.worker.ts", import.meta.url), { type: "module" });
  private sequence = 0;
  private pending = new Map<number, PendingSearch>();

  constructor() {
    this.worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      const request = this.pending.get(response.id);
      if (!request) return;
      this.pending.delete(response.id);
      if (response.error) request.reject(new Error(response.error));
      else request.resolve(response.result);
    });
    this.worker.addEventListener("error", () => {
      for (const request of this.pending.values()) request.reject(new Error("FabricFox worker stopped unexpectedly."));
      this.pending.clear();
    });
  }

  search(fen: string, depth = 3): Promise<SearchResult | null> {
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, fen, depth });
    });
  }

  terminate(): void {
    this.worker.terminate();
    for (const request of this.pending.values()) request.reject(new Error("FabricFox was stopped."));
    this.pending.clear();
  }
}
