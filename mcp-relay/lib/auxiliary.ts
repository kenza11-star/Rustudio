import { getTursoConfig } from "./store";

type Arg = string | number;
type Statement = { sql: string; args?: Arg[] };
interface RowResult { rows?: Array<Array<{ value?: string | null }>> }
const ready = new Set<string>();
// Separate additive tables; never modify tunnel registrations.
export async function auxiliarySql(schema: string, statements: Statement[], timeout = 3500): Promise<string[][][]> {
  const cfg = getTursoConfig();
  if (!cfg) throw new Error("Turso is required for persistent gateway features.");
  const init = !ready.has(schema);
  const all = [...(init ? [{sql:schema}] : []), ...statements];
  const response = await fetch(cfg.url, {
    method:"POST", headers:{Authorization:"Bearer "+cfg.token,"Content-Type":"application/json"},
    signal:AbortSignal.timeout(timeout),
    body:JSON.stringify({requests:[...all.map(s=>({type:"execute",stmt:{sql:s.sql,args:(s.args??[]).map(v=>({type:typeof v==="number"?"integer":"text",value:String(v)}))}})),{type:"close"}]})
  });
  if (!response.ok) throw new Error("Persistent gateway storage unavailable.");
  const data = await response.json() as {results?: Array<{type:string;response?:{result?:RowResult}} >};
  const results = data.results;
  if (!results || results.length !== all.length+1 || results.some(x=>x.type!=="ok")) {
    ready.delete(schema);
    throw new Error("Persistent gateway storage query failed.");
  }
  ready.add(schema);
  return results.slice(init?1:0,all.length).map(x=>(x.response?.result?.rows??[]).map(row=>row.map(c=>c.value??"")));
}
