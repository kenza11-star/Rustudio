import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GATEWAY_VERSION } from "../lib/gateway";
import {
  checkStorageHealth,
  getStorageBackend,
  isUsingTurso,
  isUsingUpstash,
  setCorsHeaders,
} from "../lib/store";

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  setCorsHeaders(res);
  res.setHeader("Cache-Control","no-store");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.status(405).json({ ok: false, error: "Method not allowed. Use GET." });
    return;
  }

  const probe = req.query.probe === "1" || req.query.probe === "true";
  const storage = getStorageBackend();

  if (!probe) {
    res.status(storage === "unconfigured" ? 503 : 200).json({
      ok: storage !== "unconfigured",
      storage,
      version: GATEWAY_VERSION,
      smartTools: process.env.RELAY_SMART_TOOLS !== "false",
    projectMemory: isUsingTurso() && process.env.RELAY_PROJECT_MEMORY !== "false",
    usageEnabled: process.env.RELAY_USAGE_ENABLED === "true",
      tursoConfigured: isUsingTurso(),
      upstashConfigured: isUsingUpstash(),
    });
    return;
  }

  const health = await checkStorageHealth();
  res.status(health.ok ? 200 : 503).json({
    ok: health.ok,
    storage: health.backend,
    version: GATEWAY_VERSION,
    smartTools: process.env.RELAY_SMART_TOOLS !== "false",
    projectMemory: isUsingTurso() && process.env.RELAY_PROJECT_MEMORY !== "false",
    usageEnabled: process.env.RELAY_USAGE_ENABLED === "true",
    tursoConfigured: isUsingTurso(),
    upstashConfigured: isUsingUpstash(),
    ...(health.error ? { error: "Storage probe failed; check deployment logs and database availability." } : {}),
  });
}
