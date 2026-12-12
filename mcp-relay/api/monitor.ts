import type { VercelRequest,VercelResponse } from "@vercel/node";
import { publicUsageSummary } from "../lib/telemetry";
export default async function handler(req:VercelRequest,res:VercelResponse):Promise<void>{
 res.setHeader("X-Content-Type-Options","nosniff");
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");res.status(405).json({error:"Read-only endpoint."});return;}
 if(process.env.RELAY_USAGE_ENABLED!=="true"){res.status(503).json({error:"Monitoring belum aktif."});return;}
 try{const data=await publicUsageSummary();res.setHeader("Vercel-CDN-Cache-Control","public, s-maxage=10, stale-while-revalidate=5");res.status(200).json(data);}
 catch{res.status(503).json({error:"Statistik sementara tidak tersedia."});}
}
