import { waitUntil } from "@vercel/functions";
import type { VercelRequest,VercelResponse } from "@vercel/node";
import { auxiliarySql } from "./auxiliary";
import { publicMonitor } from "./public-monitor";
import { transportHttpError } from "./transport";
import { adminConfigured, classifyClient, digest, maskNetwork } from "./control";

const SCHEMA="CREATE TABLE IF NOT EXISTS gateway_usage_daily (day TEXT NOT NULL, connection TEXT NOT NULL, session TEXT NOT NULL, client TEXT NOT NULL, network TEXT NOT NULL, requests INTEGER NOT NULL, tool_calls INTEGER NOT NULL, http_errors INTEGER NOT NULL, elapsed INTEGER NOT NULL, last_seen INTEGER NOT NULL, PRIMARY KEY(day,connection,session))";
const text=(v:unknown)=>typeof v==="string"?v:"";
export function scheduleUsage(req:VercelRequest,res:VercelResponse,key:string,started:number,tool:boolean,clientName?:unknown):void {
  if(process.env.RELAY_USAGE_ENABLED!=="true")return;
  const now=Date.now(), day=new Date(now).toISOString().slice(0,10);
  const sid=text(res.getHeader("Mcp-Session-Id"))||text(req.headers["mcp-session-id"])||"no-session";
  const connection=digest("connection",key).slice(0,20), session=digest("session",key,sid).slice(0,20);
  const client=classifyClient(clientName,req.headers["user-agent"]);
  const network=adminConfigured()?maskNetwork(req.headers["x-vercel-forwarded-for"]??req.headers["x-forwarded-for"]):"not collected";
  const errors=Number(transportHttpError(req.method,res.statusCode,res.destroyed&&!res.writableEnded));
  const pending=auxiliarySql(SCHEMA,[
    {sql:"INSERT INTO gateway_usage_daily VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(day,connection,session) DO UPDATE SET client=CASE WHEN excluded.client='Unknown' THEN client ELSE excluded.client END, network=excluded.network, requests=requests+1,tool_calls=tool_calls+excluded.tool_calls,http_errors=http_errors+excluded.http_errors,elapsed=elapsed+excluded.elapsed,last_seen=MAX(last_seen,excluded.last_seen)",args:[day,connection,session,client,network,1,Number(tool),errors,Math.max(0,now-started),now]},
    {sql:"DELETE FROM gateway_usage_daily WHERE day < ?",args:[new Date(now-29*86400000).toISOString().slice(0,10)]}
  ],1800).catch(()=>undefined);
  try { waitUntil(pending); } catch { void pending; }
}
export async function usageSummary():Promise<Record<string,unknown>>{
  const since=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
  const [totals,rows,days]=await auxiliarySql(SCHEMA,[
    {sql:"SELECT COALESCE(SUM(requests),0), COALESCE(SUM(tool_calls),0), COALESCE(SUM(http_errors),0), COUNT(DISTINCT connection), COUNT(DISTINCT session), COALESCE(SUM(elapsed)/NULLIF(SUM(requests),0),0) FROM gateway_usage_daily WHERE day>=?",args:[since]},
    {sql:"SELECT connection,session,client,network,SUM(requests),SUM(tool_calls),SUM(http_errors),MAX(last_seen) FROM gateway_usage_daily WHERE day>=? GROUP BY connection,session,client,network ORDER BY MAX(last_seen) DESC LIMIT 100",args:[since]},
    {sql:"SELECT day,SUM(requests),SUM(tool_calls) FROM gateway_usage_daily WHERE day>=? GROUP BY day ORDER BY day",args:[since]}
  ]);
  const t=totals[0]??[];
  return {periodDays:30,requests:Number(t[0]??0),toolCalls:Number(t[1]??0),httpErrors:Number(t[2]??0),connections:Number(t[3]??0),sessions:Number(t[4]??0),avgMs:Number(t[5]??0),rows:rows.map(r=>({connection:r[0],session:r[1],client:r[2],network:r[3],requests:Number(r[4]),toolCalls:Number(r[5]),httpErrors:Number(r[6]),lastSeen:Number(r[7])})),days:days.map(r=>({day:r[0],requests:Number(r[1]),toolCalls:Number(r[2])}))};
}

export async function publicUsageSummary():Promise<Record<string,unknown>>{
 const now=Date.now(),since=new Date(now-29*86400000).toISOString().slice(0,10),cutoff=now-300000;
 const [totals,providers,days,active]=await auxiliarySql(SCHEMA,[
 {sql:"SELECT COALESCE(SUM(requests),0),COALESCE(SUM(tool_calls),0),COALESCE(SUM(http_errors),0),COUNT(DISTINCT connection),COUNT(DISTINCT session),COALESCE(SUM(elapsed)/NULLIF(SUM(requests),0),0) FROM gateway_usage_daily WHERE day>=?",args:[since]},
 {sql:"WITH history AS (SELECT client,SUM(requests) AS requests,SUM(tool_calls) AS calls,SUM(http_errors) AS errors FROM gateway_usage_daily WHERE day>=? GROUP BY client), recent AS (SELECT client,ROW_NUMBER() OVER(PARTITION BY connection,session ORDER BY last_seen DESC) AS rn FROM gateway_usage_daily WHERE last_seen>=?) SELECT h.client,h.requests,h.calls,h.errors,(SELECT COUNT(*) FROM recent r WHERE r.rn=1 AND r.client=h.client) FROM history h",args:[since,cutoff]},
 {sql:"SELECT day,SUM(requests),SUM(tool_calls) FROM gateway_usage_daily WHERE day>=? GROUP BY day ORDER BY day",args:[since]},
 {sql:"SELECT COUNT(*) FROM (SELECT connection,session FROM gateway_usage_daily WHERE last_seen>=? GROUP BY connection,session)",args:[cutoff]}
 ]);
 return publicMonitor(totals[0]??[],providers,days,active[0]??[]);
}
