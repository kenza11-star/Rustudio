// Public projection: fixed provider categories and aggregate counts only.
const allowed=new Set(["Claude","ChatGPT / OpenAI","Codex","Gemini / Google","Antigravity","Cursor","Windsurf","MCP Inspector","Unknown"]);
const n=(v:unknown):number=>{const x=Number(v);return Number.isFinite(x)&&x>=0?Math.floor(x):0;};
export function publicMonitor(totals:string[],providers:string[][],days:string[][],active:string[]):Record<string,unknown>{
 const map=new Map<string,{client:string;requests:number;toolCalls:number;httpErrors:number;active:number}>();
 for(const r of providers){const client=allowed.has(r[0])?r[0]:"Unknown";const p=map.get(client)??{client,requests:0,toolCalls:0,httpErrors:0,active:0};p.requests+=n(r[1]);p.toolCalls+=n(r[2]);p.httpErrors+=n(r[3]);p.active+=n(r[4]);map.set(client,p);}
 return {periodDays:30,activeWindowSeconds:300,requests:n(totals[0]),toolCalls:n(totals[1]),httpErrors:n(totals[2]),connections:n(totals[3]),sessions:n(totals[4]),avgMs:n(totals[5]),activeSessions:n(active[0]),providers:[...map.values()].sort((a,b)=>b.active-a.active||b.requests-a.requests||a.client.localeCompare(b.client)),days:days.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r[0])).map(r=>({day:r[0],requests:n(r[1]),toolCalls:n(r[2])}))};
}
