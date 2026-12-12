import type { VercelRequest, VercelResponse } from "@vercel/node";
import { canReplayRpc } from "../../lib/reliability";
import { forwardBody,isExpectedTransportStatus,isTunnelHtml,remainingBudget,reportTransport,type Phase } from "../../lib/transport";
import { appendGatewayTools, isGatewayTool, isNoteTool, isObject, parseRpc, runGatewayTool } from "../../lib/gateway";
import { SchemaCache,digest } from "../../lib/control";
import { projectNote } from "../../lib/project";
import { scheduleUsage } from "../../lib/telemetry";
import { isUsingTurso } from "../../lib/store";
const schemas=new SchemaCache();
import {
  type TunnelRecord,
  getTunnel,
  invalidateCachedTunnel,
  setCorsHeaders,
  validateKey,
} from "../../lib/store";

export const config = {
  api: {
    bodyParser: false,
  },
};



async function readRawBody(req: VercelRequest): Promise<Buffer | undefined> {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return undefined;
  }

  // Handle cases where a runtime/test harness pre-populates req.body
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === "string") {
    return Buffer.from(req.body, "utf8");
  }
  if (req.body && typeof req.body === "object") {
    return Buffer.from(JSON.stringify(req.body), "utf8");
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (chunks.length === 0) {
    return undefined;
  }
  return Buffer.concat(chunks);
}

function extractJsonRpcId(rawBody?: Buffer): string | number | null {
  if (!rawBody || rawBody.length === 0) return null;
  try {
    const parsed = JSON.parse(rawBody.toString("utf8")) as { id?: unknown };
    if (typeof parsed?.id === "string" || typeof parsed?.id === "number") {
      return parsed.id;
    }
  } catch {
    // Ignore non-JSON bodies
  }
  return null;
}

function getHeaderValue(
  value: string | string[] | undefined
): string | undefined {
  if (!value) return undefined;
  return Array.isArray(value) ? value.join(", ") : value;
}

function buildUpstreamUrl(tunnelUrl: string, req: VercelRequest): string {
  const upstream = new URL(tunnelUrl);
  if (req.url) {
    const incoming = new URL(req.url, "http://localhost");
    incoming.searchParams.forEach((value, param) => {
      if (param !== "key") {
        upstream.searchParams.append(param, value);
      }
    });
  }
  return upstream.toString();
}

function buildUpstreamHeaders(req: VercelRequest, record: TunnelRecord): Headers {
  const upstreamHeaders = new Headers();
  upstreamHeaders.set("bypass-tunnel-reminder", "true");

  const forwardHeaderNames = [
    "content-type",
    "accept",
    "mcp-session-id",
    "last-event-id",
    "mcp-protocol-version",
  ] as const;

  for (const name of forwardHeaderNames) {
    const val = getHeaderValue(req.headers[name]);
    if (val) {
      upstreamHeaders.set(name, val);
    }
  }

  const incomingAuth = getHeaderValue(req.headers.authorization);
  if (incomingAuth) {
    upstreamHeaders.set("authorization", incomingAuth);
  } else if (record.token) {
    upstreamHeaders.set("authorization", `Bearer ${record.token}`);
  }

  return upstreamHeaders;
}

function isGatewayError(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  const started=Date.now();
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (
    req.method !== "POST" &&
    req.method !== "GET" &&
    req.method !== "DELETE"
  ) {
    res.status(405).json({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32600,
        message: "Method not allowed. MCP endpoint accepts POST, GET, DELETE, or OPTIONS.",
      },
    });
    return;
  }

  const rawKey = Array.isArray(req.query.key) ? req.query.key[0] : req.query.key;
  const keyCheck = validateKey(rawKey);
  if (!keyCheck.ok) {
    res.status(400).json({
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32602,
        message: `Invalid MCP key: ${keyCheck.error}`,
      },
    });
    return;
  }

  const rawBody = await readRawBody(req);
  const rpcId = extractJsonRpcId(rawBody);
  const rpc = req.method === "POST" ? parseRpc(rawBody) : null;
  const smart = process.env.RELAY_SMART_TOOLS !== "false";

  let record: TunnelRecord | null;
  try {
    record = await getTunnel(keyCheck.key);
  } catch (err) {
    reportTransport("lookup",started,503,"storage");
    res.status(503).json({
      jsonrpc: "2.0",
      id: rpcId,
      error: {
        code: -32603,
        message: "MCP relay storage temporarily unavailable. Retry after checking relay health.",
      },
    });
    return;
  }

  if (!record) {
    res.status(503).json({
      jsonrpc: "2.0",
      id: rpcId,
      error: {
        code: -32001,
        message:
          "Rustudio is offline. Open Rustudio on your Android device and toggle MCP ON to reconnect.",
      },
    });
    return;
  }

  const controller = new AbortController();
  let phase:Phase="upstream";
  const persistent=isUsingTurso() && process.env.RELAY_PROJECT_MEMORY !== "false";
  const scope=(rec:TunnelRecord)=>{const sid=getHeaderValue(req.headers["mcp-session-id"]);return sid&&!req.headers.authorization?digest(keyCheck.key,rec.tunnelUrl,rec.token??"",sid):undefined;};
  const timeoutHandle = setTimeout(() => controller.abort(), remainingBudget(started));
  const onResClose = () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  };
  res.on("close", onResClose);

  const callUpstream = async (rec: TunnelRecord): Promise<Response> => {
    const targetUrl = buildUpstreamUrl(rec.tunnelUrl, req);
    return fetch(targetUrl, {
      method: req.method,
      headers: buildUpstreamHeaders(req, rec),
      body: rawBody,
      redirect: "error",
      signal: controller.signal,
    });
  };

  try {
    controller.signal.throwIfAborted();
    if (smart && rpc?.method === "tools/call" && isGatewayTool(rpc.params.name)) {
      phase="gateway";
      // Delegate each operation to the same authenticated native MCP session.
      // Never create a second session or bypass tool-group permissions.
      let sequence = 0;
      const invoke = async (method: string, params: Record<string, unknown>): Promise<Record<string, unknown>> => {
        const id = "gateway:" + String(rpc.id) + ":" + (++sequence);
        const headers = buildUpstreamHeaders(req, record!);
        headers.set("content-type", "application/json");
        headers.set("accept", "application/json");
        const response = await fetch(buildUpstreamUrl(record!.tunnelUrl, req), {
          method: "POST", headers, redirect: "error", signal: controller.signal,
          body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
        });
        if (!response.ok) {
          void response.body?.cancel().catch(() => undefined);
          throw new Error("Native MCP HTTP " + response.status + ". Reconnect if needed.");
        }
        if(isTunnelHtml(response.headers.get("content-type"))){void response.body?.cancel().catch(()=>undefined);reportTransport("gateway",started,503,"html");throw new Error("Tunnel returned HTML instead of MCP JSON. Reconnect RuStudio.");}
        const value: unknown = await response.json();
        if (!isObject(value) || value.jsonrpc !== "2.0" || value.id !== id) throw new Error("Invalid native MCP response.");
        if (isObject(value.error)) throw new Error(typeof value.error.message === "string" ? value.error.message : "Native RPC error.");
        if (!isObject(value.result)) throw new Error("Native MCP result missing.");
        return value.result;
      };
      try {
        if (rpc.params.arguments !== undefined && !isObject(rpc.params.arguments)) throw new Error("arguments must be an object.");
        const args=(rpc.params.arguments as Record<string,unknown>|undefined)??{};
        let result:Record<string,unknown>;
        if(isNoteTool(rpc.params.name)){
          if(!persistent)throw new Error("Persistent memory disabled or Turso unavailable.");
          const native=await invoke("tools/call",{name:"session_info",arguments:{}});
          if(native.isError===true)throw new Error("Native session_info not permitted.");
          const value=await projectNote(keyCheck.key,args,rpc.params.name==="gateway_project_note_set");
          result={content:[{type:"text",text:JSON.stringify(value)}],isError:false};
        }else{
          const cacheScope=scope(record!);
          result=await runGatewayTool(rpc.params.name,args,async(method,params)=>{
            if(method==="tools/list"&&cacheScope){
              const hit=schemas.get(cacheScope);if(hit)return hit;
              const fresh=await invoke(method,params);schemas.set(cacheScope,fresh);return fresh;
            }
            return invoke(method,params);
          });
        }
        res.status(200).json({ jsonrpc: "2.0", id: rpc.id, result });
      } catch (err) {
        if (!res.destroyed && !res.writableEnded) res.status(200).json({ jsonrpc: "2.0", id: rpc.id, result: { isError: true, content: [{ type: "text", text: err instanceof Error ? err.message : "Gateway request failed." }] } });
      }
      return;
    }
    let upstream: Response | null = null;
    let firstErr: unknown = null;
    try {
      upstream = await callUpstream(record);
    } catch (err) {
      firstErr = err;
    }

    // If the cached tunnel URL returned 502/503/504 or failed to connect, bypass the warm
    // cache once and retry if Studio already registered a newer tunnel URL.
    if ((!upstream || isGatewayError(upstream.status)) && !controller.signal.aborted && canReplayRpc(req.method, rawBody)) {
      phase="retry_lookup";
      invalidateCachedTunnel(keyCheck.key);
      const freshRecord = await getTunnel(keyCheck.key, { bypassCache: true }).catch(() => null);
      if (
        freshRecord &&
        (freshRecord.tunnelUrl !== record.tunnelUrl || freshRecord.token !== record.token)
      ) {
        if (upstream?.body) {
          upstream.body.cancel().catch(() => undefined);
        }
        record = freshRecord;
        firstErr = null;
        phase="retry";
        controller.signal.throwIfAborted();
        upstream = await callUpstream(record);
      }
    }

    if (!upstream) {
      throw firstErr instanceof Error ? firstErr : new Error("Upstream tunnel unreachable.");
    }

    // Never leak raw HTML 502/503/504 error pages from localtunnel to JSON-RPC MCP clients.
    const upstreamContentType = upstream.headers.get("content-type")?.toLowerCase() ?? "";
    if (isTunnelHtml(upstreamContentType) || (isGatewayError(upstream.status) && !upstreamContentType.includes("application/json"))) {
      reportTransport(phase,started,503,isTunnelHtml(upstreamContentType)?"html":"http");
      if (upstream.body) {
        upstream.body.cancel().catch(() => undefined);
      }
      res.status(503).json({
        jsonrpc: "2.0",
        id: rpcId,
        error: {
          code: -32002,
          message: `Rustudio tunnel did not return a usable MCP response (HTTP ${upstream.status}). Keep Rustudio open and toggle MCP OFF/ON if needed.`,
        },
      });
      return;
    }

    if(upstream.status>=400&&!isExpectedTransportStatus(req.method,upstream.status))reportTransport(phase,started,upstream.status,"http");
    const contentType = upstream.headers.get("content-type");
    const sessionId = upstream.headers.get("mcp-session-id");
    const protocolVersion = upstream.headers.get("mcp-protocol-version");
    const cacheControl = upstream.headers.get("cache-control");
    const allow = upstream.headers.get("allow");
    const wwwAuth = upstream.headers.get("www-authenticate");

    if (contentType) {
      res.setHeader("Content-Type", contentType);
    }
    if (sessionId) {
      res.setHeader("Mcp-Session-Id", sessionId);
    }
    if (protocolVersion) {
      res.setHeader("MCP-Protocol-Version", protocolVersion);
    }
    if (allow) {
      res.setHeader("Allow", allow);
    }
    if (wwwAuth) {
      res.setHeader("WWW-Authenticate", wwwAuth);
    }

    const isSse = contentType?.toLowerCase().includes("text/event-stream") ?? false;
    if (isSse) {
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
    } else if (cacheControl) {
      res.setHeader("Cache-Control", cacheControl);
    }

    if (smart && rpc?.method === "tools/list" && upstream.ok && contentType?.toLowerCase().includes("application/json")) {
      const raw = await upstream.text();
      let body = raw;
      try {
        const original: unknown = JSON.parse(raw);
        const cacheScope=scope(record);
        if(cacheScope&&isObject(original)&&original.id===rpc.id&&isObject(original.result))schemas.set(cacheScope,original.result);
        const extended = appendGatewayTools(original, rpc.id, persistent);
        if (extended !== original) body = JSON.stringify(extended);
      } catch { /* preserve native response if it cannot be parsed */ }
      res.status(upstream.status).end(body);
      return;
    }

    res.status(upstream.status);
    res.flushHeaders?.();

    if (!upstream.body) {
      res.end();
      return;
    }

    phase="stream";
    await forwardBody(upstream.body,res,controller.signal);
    res.end();
  } catch (err) {
    if (res.destroyed || res.writableEnded) {
      return;
    }
    const timedOut=controller.signal.aborted;
    reportTransport(phase,started,503,timedOut?"timeout":"network");
    if (!res.headersSent) {
      res.status(503).json({
        jsonrpc: "2.0",
        id: rpcId,
        error: {
          code: -32002,
          message: timedOut ? "MCP request exceeded the relay time budget. Inspect project state before retrying an edit." : "Could not reach your Rustudio device. Reconnect the tunnel; inspect project state before retrying an edit.",
        },
      });
    } else {
      // A partial JSON/SSE response must not masquerade as a successful complete response.
      res.destroy();
    }
  } finally {
    clearTimeout(timeoutHandle);
    res.off("close", onResClose);
    const info=rpc?.method==="initialize"&&isObject(rpc.params.clientInfo)?rpc.params.clientInfo.name:undefined;
    scheduleUsage(req,res,keyCheck.key,started,rpc?.method==="tools/call",info);
  }
}
