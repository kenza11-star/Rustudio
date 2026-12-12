import { once } from "node:events";
import type { Writable } from "node:stream";

// Includes lookup time, tunnel retries and streaming; leave time for Vercel cleanup.
export const REQUEST_BUDGET_MS = 53_000;
export function remainingBudget(started:number,now=Date.now()):number {
 return Math.max(0,REQUEST_BUDGET_MS-Math.max(0,now-started));
}
export function isTunnelHtml(contentType:string|null):boolean {
 return (contentType??"").split(";")[0].trim().toLowerCase()==="text/html";
}
export function isExpectedTransportStatus(method:string|undefined,status:number):boolean {
 return method==="GET"&&status===405;
}
export function transportHttpError(method:string|undefined,status:number,aborted=false):boolean {
 return aborted||(status>=400&&!isExpectedTransportStatus(method,status));
}
export type Phase="lookup"|"upstream"|"retry_lookup"|"retry"|"stream"|"gateway"|"initialize"|"tool";
export function reportTransport(phase:Phase,started:number,status:number,kind:"http"|"timeout"|"network"|"html"|"storage"|"rpc"):void{
 // Never include URL, keys, arguments, source, IP, token or raw upstream errors.
 console.warn(JSON.stringify({event:"rustudio_transport",phase,status,kind,elapsedMs:Math.max(0,Date.now()-started)}));
}
export async function forwardBody(body:ReadableStream<Uint8Array>,dest:Writable,signal:AbortSignal):Promise<void>{
 const reader=body.getReader();
 const abort=()=>{void reader.cancel().catch(()=>undefined);};
 signal.addEventListener("abort",abort,{once:true});
 try{
  signal.throwIfAborted();
  for(;;){
   const {done,value}=await reader.read();
   signal.throwIfAborted();
   if(done)break;
   if(value?.byteLength&&!dest.write(Buffer.from(value)))await once(dest,"drain",{signal});
  }
 }finally{
  signal.removeEventListener("abort",abort);
  void reader.cancel().catch(()=>undefined);
 }
}
