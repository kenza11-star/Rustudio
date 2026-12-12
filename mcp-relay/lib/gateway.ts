import { createHash } from "node:crypto";
import { shouldPauseBatch } from "./control";
import {SKILL_TOOL,skillTool,runSkill} from "./skills";

type Obj = Record<string, unknown>;
type RpcId = string | number;
export const GATEWAY_VERSION = "1.5.0";
const FIND = "gateway_find_tools";
const BATCH = "gateway_read_batch";
const MEMORY_GET = "gateway_project_note_get";
const MEMORY_SET = "gateway_project_note_set";
const READ = new Set(["session_info", "get_tree", "get_properties", "get_source", "grep_scripts", "read_output", "get_selection", "get_camera", "list_scripts", "file_sync_status", "file_sync_diff", "team_create_status"]);
export const isObject = (x: unknown): x is Obj => x !== null && typeof x === "object" && !Array.isArray(x);
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const noteProperties={projectId:{type:"string",description:"Stable project identifier; use cloud place ID or a consistent local project ID."},kind:{type:"string",enum:["memory","checkpoint"]}};
export const noteTools=[
 {name:MEMORY_GET,description:"Read the latest persistent project summary or progress checkpoint. Verify the actual place before resuming.",annotations:readOnly,inputSchema:{type:"object",properties:noteProperties,required:["projectId","kind"],additionalProperties:false}},
 {name:MEMORY_SET,description:"Explicitly store a short project summary or checkpoint (not code, credentials or a map backup). Native save is separate.",annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false},inputSchema:{type:"object",properties:{...noteProperties,note:{type:"string",maxLength:3000}},required:["projectId","kind","note"],additionalProperties:false}}
];
export const gatewayTools = [
  { name: FIND, description: "Find relevant native RuStudio tools and their exact schemas by name or keywords. Use instead of repeatedly reading the entire tool catalog. All original tools remain available.", annotations: readOnly,
    inputSchema: { type: "object", properties: { query: { type: "string", description: "Tool name or keywords, e.g. bulk set property" }, limit: { type: "integer", minimum: 1, maximum: 30, default: 8 }, offset: { type: "integer", minimum: 0, default: 0 }, namesOnly: { type: "boolean", default: false } }, required: ["query"], additionalProperties: false } },
  { name: BATCH, description: "Read several project areas in one request. Calls run sequentially using native permissions. Returns full native results by default; pass a previous per-call hash to omit only an identical successful result. For edits use native tools, including bulk_set_property. Stops on error; no automatic replay.", annotations: readOnly,
    inputSchema: { type: "object", properties: { calls: { type: "array", minItems: 1, maxItems: 12, items: { type: "object", properties: { name: { type: "string", enum: [...READ] }, arguments: { type: "object" }, knownHash: { type: "string", pattern: "^[0-9a-f]{64}$" } }, required: ["name"], additionalProperties: false } } }, required: ["calls"], additionalProperties: false } }
];

export function parseRpc(raw?: Uint8Array): { id: RpcId; method: string; params: Obj } | null {
  if (!raw) return null;
  try {
    const x: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (!isObject(x) || x.jsonrpc !== "2.0" || (typeof x.id !== "string" && typeof x.id !== "number") || typeof x.method !== "string") return null;
    return { id: x.id, method: x.method, params: isObject(x.params) ? x.params : {} };
  } catch { return null; }
}
export function appendGatewayTools(value: unknown, id: RpcId, persistent = false): unknown {
  if (!isObject(value) || value.jsonrpc !== "2.0" || value.id !== id || !isObject(value.result) || !Array.isArray(value.result.tools) || value.result.nextCursor || value.error) return value;
  const native = value.result.tools;
  const names = new Set(native.filter(isObject).map(t => t.name));
  // A future upstream may implement these names itself; never shadow it in the list.
  return { ...value, result: { ...value.result, tools: [...native, ...[...gatewayTools,skillTool,...(persistent?noteTools:[])].filter(t => !names.has(t.name))] } };
}

function boundedInt(x: unknown, fallback: number, min: number, max: number): number {
  if (x === undefined) return fallback;
  if (typeof x !== "number" || !Number.isSafeInteger(x) || x < min || x > max) throw new Error("Invalid integer parameter.");
  return x;
}
export function findTools(native: unknown[], args: Obj): Obj {
  if (typeof args.query !== "string" || !args.query.trim() || args.query.length > 250) throw new Error("query must be 1–250 characters.");
  const query = args.query.trim().toLowerCase();
  const words = query.split(/[\s_-]+/).filter(Boolean);
  if (!words.length) throw new Error("query needs a keyword.");
  const limit = boundedInt(args.limit, 8, 1, 30);
  const offset = boundedInt(args.offset, 0, 0, Number.MAX_SAFE_INTEGER);
  if (args.namesOnly !== undefined && typeof args.namesOnly !== "boolean") throw new Error("namesOnly must be a boolean.");
  const scored = native.filter(isObject).filter(t => typeof t.name === "string").map(t => {
    const name = String(t.name).toLowerCase();
    const desc = typeof t.description === "string" ? t.description.toLowerCase() : "";
    const score = (name === query ? 1000 : 0) + (name.includes(query.replace(/\s+/g, "_")) ? 50 : 0) + words.reduce((n,w) => n + (name.includes(w) ? 10 : desc.includes(w) ? 1 : 0), 0);
    return { t, score };
  }).filter(x => x.score > 0).sort((a,b) => b.score - a.score || String(a.t.name).localeCompare(String(b.t.name)));
  const matches = scored.slice(offset, offset + limit).map(x => args.namesOnly ? { name: x.t.name } : x.t);
  return { total: scored.length, tools: matches, ...(offset + limit < scored.length ? { nextOffset: offset + limit } : {}) };
}
export interface ReadCall { name: string; arguments: Obj; knownHash?: string }
export function validateBatch(args: Obj): ReadCall[] {
  if (!Array.isArray(args.calls) || args.calls.length < 1 || args.calls.length > 12) throw new Error("calls must contain 1–12 read operations.");
  return args.calls.map((c): ReadCall => {
    if (!isObject(c) || typeof c.name !== "string" || !READ.has(c.name)) throw new Error("Only the listed read-only native tools may be batched.");
    if (c.arguments !== undefined && !isObject(c.arguments)) throw new Error("arguments must be an object.");
    if (c.knownHash !== undefined && (typeof c.knownHash !== "string" || !/^[0-9a-f]{64}$/.test(c.knownHash))) throw new Error("Invalid knownHash.");
    return { name: c.name, arguments: (c.arguments as Obj | undefined) ?? {}, ...(typeof c.knownHash === "string" ? { knownHash: c.knownHash } : {}) };
  });
}
function canonical(x: unknown): string {
  if (Array.isArray(x)) return "[" + x.map(canonical).join(",") + "]";
  if (isObject(x)) return "{" + Object.keys(x).sort().map(k => JSON.stringify(k) + ":" + canonical(x[k])).join(",") + "}";
  return JSON.stringify(x) ?? "null";
}
export function fingerprint(call: ReadCall, result: Obj): string {
  return createHash("sha256").update(canonical([call.name, call.arguments, result])).digest("hex");
}
export async function executeReadBatch(calls: ReadCall[], invoke: (name: string, args: Obj) => Promise<Obj>): Promise<Obj> {
  const results: Obj[] = [];
  let failed = false;
  const started=Date.now(); let bytes=0; let paused=false;
  // No concurrency: native editor remains in control of its frame loop and approvals.
  for (const call of calls) {
    if(shouldPauseBatch(started,bytes,results.length)){paused=true;break;}
    try {
      const result = await invoke(call.name, call.arguments);
      if (result.isError === true) {
        results.push({ name: call.name, status: "error", result });
        failed = true; break;
      }
      const hash = fingerprint(call, result);
      results.push({ name: call.name, status: hash === call.knownHash ? "unchanged" : "ok", hash, ...(hash !== call.knownHash ? { result } : {}) });
      bytes+=Buffer.byteLength(JSON.stringify(results[results.length-1]));
    } catch (err) {
      results.push({ name: call.name, status: "error", error: err instanceof Error ? err.message : "Native request failed" });
      failed = true; break;
    }
  }
  return { failed, attempted: results.length, remaining: calls.length - results.length, results, ...(paused?{paused:true,reason:"Batch budget reached; continue remaining reads separately."}:{}) };
}
export function isNoteTool(name:unknown):boolean{return name===MEMORY_GET||name===MEMORY_SET;}
export function isGatewayTool(name: unknown): boolean { return name === FIND || name === BATCH || name === SKILL_TOOL || isNoteTool(name); }
export async function runGatewayTool(name: unknown, args: Obj, invoke: (method: string, params: Obj) => Promise<Obj>): Promise<Obj> {
  if(name===SKILL_TOOL)return runSkill(args);
  if (name === FIND) {
    const catalog = await invoke("tools/list", {});
    if (!Array.isArray(catalog.tools) || catalog.nextCursor) throw new Error("Native catalog is paginated or unavailable; use native tools/list.");
    return { content: [{ type: "text", text: JSON.stringify(findTools(catalog.tools, args)) }], isError: false };
  }
  if (name === BATCH) {
    const calls = validateBatch(args);
    const result = await executeReadBatch(calls, (name, args) => invoke("tools/call", { name, arguments: args }));
    return { content: [{ type: "text", text: JSON.stringify(result) }], isError: result.failed };
  }
  throw new Error("Unknown gateway tool.");
}
