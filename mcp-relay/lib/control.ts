import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export const digest = (...v:string[]):string => createHash("sha256").update(JSON.stringify(v)).digest("hex");
export function adminConfigured(secret=process.env.RELAY_DASHBOARD_TOKEN):boolean { return typeof secret==="string" && secret.length>=32; }
export function adminAuthorized(header: unknown, secret=process.env.RELAY_DASHBOARD_TOKEN):boolean {
  if (!adminConfigured(secret) || typeof header!=="string" || !header.startsWith("Bearer ") || header.length>1024) return false;
  return timingSafeEqual(Buffer.from(digest(header.slice(7)),"hex"),Buffer.from(digest(secret!),"hex"));
}
export function maskNetwork(value:unknown):string {
  if(typeof value!=="string")return "unknown";
  const ip=value.split(",")[0].trim();
  if(isIP(ip)===4)return ip.split(".").slice(0,3).join(".")+".0/24";
  if(isIP(ip)===6)return "IPv6 (masked)";
  return "unknown";
}
export function classifyClient(name:unknown, agent:unknown):string {
  const s=[name,agent].filter(x=>typeof x==="string").join(" ").toLowerCase().slice(0,512);
  if(/claude|anthropic/.test(s))return "Claude";
  if(/chatgpt|openai|codex/.test(s))return /codex/.test(s)?"Codex":"ChatGPT / OpenAI";
  if(/antigravity|antigrafity/.test(s))return "Antigravity";
  if(/gemini|google/.test(s))return "Gemini / Google";
  if(/cursor/.test(s))return "Cursor";
  if(/windsurf/.test(s))return "Windsurf";
  if(/mcp-inspector/.test(s))return "MCP Inspector";
  return "Unknown";
}
export function validateProject(args:Record<string,unknown>, write:boolean):{project:string;slot:string;note:string} {
  const {projectId,kind,note}=args;
  if(typeof projectId!=="string"||!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(projectId))throw Error("projectId must be a stable identifier, 1–96 characters (letters, digits, . _ : -).");
  if(kind!=="memory"&&kind!=="checkpoint")throw Error("kind must be memory or checkpoint.");
  if(write&&(typeof note!=="string"||!note.trim()||note.length>3000))throw Error("note must be 1–3000 characters. Do not include credentials or source code.");
  return {project:projectId,slot:kind,note:write?(note as string).trim():""};
}
export class SchemaCache {
  private entries=new Map<string,{expires:number;value:Record<string,unknown>}>();
  private ttl:number; private max:number;
  constructor(ttl=60_000,max=24){this.ttl=ttl;this.max=max;}
  get(scope:string,now=Date.now()):Record<string,unknown>|undefined {
    const hit=this.entries.get(scope);if(!hit)return;
    if(hit.expires<=now){this.entries.delete(scope);return;}
    return hit.value;
  }
  set(scope:string,value:Record<string,unknown>,now=Date.now()):void{
    if(!Array.isArray(value.tools)||value.nextCursor||JSON.stringify(value).length>2_000_000)return;
    this.entries.delete(scope);
    while(this.entries.size>=this.max){const first=this.entries.keys().next().value;if(first===undefined)break;this.entries.delete(first);}
    this.entries.set(scope,{expires:now+this.ttl,value});
  }
}
export function shouldPauseBatch(start:number,bytes:number,count:number,now=Date.now()):boolean{
  return count>0 && (now-start>=35_000 || bytes>=1_000_000);
}
