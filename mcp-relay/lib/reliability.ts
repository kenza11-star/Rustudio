// Conservative replay policy: an ambiguous transport failure is not proof
// that a mutating RPC failed. Never automatically replay arbitrary tools.
export function canReplayRpc(method: string | undefined, raw?: Uint8Array): boolean {
  if (method === "GET") return true;
  if (method !== "POST" || !raw) return false;
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const rpc = value as { jsonrpc?: unknown; method?: unknown };
    return rpc.jsonrpc === "2.0" &&
      (rpc.method === "initialize" || rpc.method === "ping" || rpc.method === "tools/list");
  } catch {
    return false;
  }
}

export interface JsonRpcResponse {
  jsonrpc?: string;
  id?: string | number | null;
  result?: Record<string, unknown>;
  error?: { code?: number; message?: string; data?: unknown };
}

// Stop as soon as the matching event arrives, even if upstream keeps SSE open.
export async function readSseRpc(response: Response, expectedId: number): Promise<JsonRpcResponse | null> {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let data: string[] = [];
  let size = 0;
  const maxBytes = 4 * 1024 * 1024;
  const parse = (): JsonRpcResponse | null => {
    const payload = data.join("\n");
    data = [];
    if (!payload) return null;
    try {
      const rpc = JSON.parse(payload) as JsonRpcResponse | null;
      return rpc && rpc.jsonrpc === "2.0" && rpc.id === expectedId ? rpc : null;
    } catch { return null; }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (value) {
        size += value.byteLength;
        if (size > maxBytes) throw new Error("MCP SSE response exceeded 4 MiB.");
        pending += decoder.decode(value, { stream: true });
      }
      if (done) pending += decoder.decode() + "\n\n";
      let end: number;
      while ((end = pending.indexOf("\n")) >= 0) {
        const line = pending.slice(0, end).replace(/\r$/, "");
        pending = pending.slice(end + 1);
        if (line === "") {
          const match = parse();
          if (match) return match;
        } else if (line.startsWith("data:")) {
          data.push(line.slice(5).replace(/^ /, ""));
        }
      }
      if (done) return null;
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}
