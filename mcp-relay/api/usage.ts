import type { VercelRequest,VercelResponse } from "@vercel/node";
import { adminAuthorized,adminConfigured } from "../lib/control";
import { usageSummary } from "../lib/telemetry";
export default async function handler(req:VercelRequest,res:VercelResponse):Promise<void>{
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method!=="GET"){res.setHeader("Allow","GET");res.status(405).json({error:"Read-only endpoint."});return;}
  if(!adminConfigured()){res.status(503).json({error:"Dashboard not configured. Set RELAY_DASHBOARD_TOKEN (at least 32 characters)."});return;}
  if(!adminAuthorized(req.headers.authorization)){res.status(401).json({error:"Unauthorized."});return;}
  if(process.env.RELAY_USAGE_ENABLED!=="true"){res.status(503).json({error:"Usage collection disabled. Set RELAY_USAGE_ENABLED=true after informing users."});return;}
  try{res.status(200).json(await usageSummary());}catch{res.status(503).json({error:"Usage storage unavailable."});}
}
