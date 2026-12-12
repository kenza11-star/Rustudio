# Rustudio MCP Relay

Zero-credit-card **Vercel Serverless** MCP Relay and ChatGPT Connect Code bridge for **Rustudio Android**.

It gives every Rustudio Android user:
- A **permanent HTTPS MCP URL** (`https://<your-app>.vercel.app/api/mcp/<key>`) that works in **Claude** (Mobile / Web / Desktop) and **ChatGPT Connectors** even when the underlying phone tunnel URL changes.
- A **Connect Code bridge** (`/api/gpt/openapi.json` + `/api/gpt/call`) for a **ChatGPT Custom GPT** ("Rustudio Companion").

Built with zero runtime npm dependencies—plain TypeScript + native `fetch` talking directly to **Turso SQLite over HTTP** (recommended, 500M reads + 10M writes/month free), with **Upstash Redis REST** and an in-memory `Map` fallback for local testing only. The private relay reads Turso directly by default.

---

## 3-Step Zero-Credit-Card Deployment

### Step 1: Push to GitHub
Push your repository containing the `mcp-relay/` folder to GitHub (public or private).

### Step 2: Import `mcp-relay` in Vercel Hobby (Free Tier)
1. Sign in to [Vercel](https://vercel.com) on the **Hobby Free Tier** (no credit card required).
2. Click **Add New → Project** and import your GitHub repository.
3. Under **Root Directory**, click **Edit** and select `mcp-relay`.
4. Leave Framework Preset as **Other** and click **Deploy**.

### Step 3: Add Turso (Recommended Free Tier) & Copy Your URL
1. Create a free database at [Turso](https://turso.tech) (no credit card required; 500M row reads/mo & 10M row writes/mo).
2. In your Vercel project → **Settings → Environment Variables**, add:
   - `TURSO_DATABASE_URL` (your `libsql://...turso.io` or `https://...turso.io` URL)
   - `TURSO_AUTH_TOKEN` (your database auth token)
3. Trigger a **Redeploy** so the serverless functions pick up the new environment variables. The `tunnels` table is created automatically on first request.
4. Copy your deployment URL (`https://<your-app>.vercel.app`) and paste it into:
   - **Rustudio Android → MCP Settings → Relay URL**: `https://<your-app>.vercel.app`
   - **Claude / ChatGPT Connectors**: `https://<your-app>.vercel.app/api/mcp/<your-key>`
   - **ChatGPT Custom GPT → Actions → Import from URL**: `https://<your-app>.vercel.app/api/gpt/openapi.json`

> **Fallback backends:** If `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` are not set, the relay automatically falls back to **Upstash Redis** (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`), and finally to an in-memory `Map` for local testing only. Vercel/production without durable storage reports an error.

---

## API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/register` | Register `{ key, tunnelUrl, token? }` (24h TTL). Returns `permanentMcpUrl`, `gptEndpoint`, `gptOpenApiUrl`, and `storage`. |
| `DELETE` | `/api/register` | Remove `{ key }` mapping when Rustudio shuts down MCP. |
| `POST` / `GET` / `DELETE` | `/api/mcp/<key>` | Permanent Streamable HTTP / SSE MCP proxy (forwards `Mcp-Session-Id`, `Authorization`, and injects `bypass-tunnel-reminder: true`). |
| `GET` | `/api/gpt/openapi.json` | Dynamically generates the OpenAPI 3.1.0 schema pointing to your deployed Vercel host for ChatGPT Custom GPT Actions. |
| `POST` | `/api/gpt/call` | ChatGPT Connect Code bridge supporting `{ connectCode, action: "list_tools" }` and `{ connectCode, action: "call_tool", toolName, arguments }`. |
| `POST` | `/api/gpt/tools` | Alias rewritten to `/api/gpt/call` for the OpenAPI `listTools` operation. |

## Security & Validation
- **Key validation:** `key` / `connectCode` must be 32–128 URL-safe characters (`A-Z`, `a-z`, `0-9`, `_`, `-`).
- **SSRF protection:** `tunnelUrl` must be `https://`, contain no embedded credentials, and must use a subdomain of `loca.lt` or `localtunnel.me` on the default HTTPS port. Redirects are rejected.
- **Offline handling:** Unregistered or expired keys return HTTP `503` with a clear message instructing the user to toggle MCP ON in Rustudio.

## Local Typecheck

```bash
cd mcp-relay
npm install
npm run typecheck
```

## Private relay changes — 2026-12-11

Based on [GoyDevv/Rustudio-Android](https://github.com/GoyDevv/Rustudio-Android/tree/main/mcp-relay). Original licenses are retained at repository root. Modified for personal self-hosting: production requires durable storage; Turso reads bypass the warm cache by default; restrict tunnel providers and reject redirects; optional private connect-code restriction.

1. Use Node.js 22.x on Vercel. Set root directory to `mcp-relay` and configure the two Turso environment variables before deployment.
2. Optionally set `RUSTUDIO_CONNECT_CODE` to your existing RuStudio connect code (recommended for a one-user deployment). Treat this as a secret. Do not commit credentials. If you regenerate the code you must update this environment variable and redeploy.
3. Open `/api/health?probe=1`; expect HTTP 200, storage turso, ok true.
4. Set the production deployment origin in RuStudio's Relay URL setting and toggle MCP on. Copy the permanent URL shown in the app, not the direct tunnel URL. Keep this URL private because the connect code grants access.
5. Verify tools/list, toggle MCP off/on, then reconnect the client with the same URL and verify tools/list again. MCP session IDs may change; an AI client may need to reconnect. No claim of offline execution.

Run `npm run typecheck` and `npm test` (Node 22) before deployment. The policy tests cover persistent-storage selection and the tunnel host allowlist; live integration requires Turso and a running RuStudio device.

## Reliability upgrade (1.1.0)

- Direct MCP transport only retries GET and explicitly safe JSON-RPC requests (initialize, ping, tools/list) after a verified tunnel change. Arbitrary tool calls and session deletion are never automatically replayed; after an ambiguous failure, inspect the project before repeating a write.
- GPT bridge stops reading SSE once the matching JSON-RPC response arrives, rejects mismatched IDs and bounds SSE buffering. Upstream calls share a 50-second timeout; storage requests have an 8-second timeout.
- Build runs regression tests and typecheck. No changes to MCP routes, credentials, database schema, or Android app are required. Existing clients may need a fresh MCP session after tunnel rotation.
- This is a relay reliability update, not offline Studio execution or a crash-recovery backup system.

## Smart gateway tools (1.2.0)

Existing direct MCP URL and native tool schemas remain unchanged. On successful native JSON tools/list responses, two additive tools are advertised:

- gateway_find_tools: search the live native catalog and return exact matching schemas, with optional namesOnly, limit and offset. This is opt-in discovery; client initial catalog size is not reduced.
- gateway_read_batch: group up to 12 read-only native calls (tree, properties, sources, output, etc.) sequentially. Native permissions and session are preserved. Stops on first failure and includes remaining count. Full results by default. Pass knownHash from an earlier call with identical arguments to omit only an identical successful result. Hashes are not a persistence or save guarantee. No write, publish, file export or arbitrary Luau through this wrapper; native edit tools and bulk operations remain available separately.

Both features are on by default; optional RELAY_SMART_TOOLS=false disables the extensions without changing the URL. A client that cached the previous catalog may need to refresh tools or reconnect. The custom GPT action bridge and upstream SSE catalog responses are unchanged. Health endpoint reports version and smartTools. No new runtime dependency, DB schema or credentials. The batch still makes one native request per read operation, so token/latency gains vary by workload; the 55s relay time budget still applies.

## 1.3.0: persistent notes and read-only usage dashboard

- Existing routes, credentials and native tools unchanged. `gateway_project_note_get` / `gateway_project_note_set` store the latest explicit memory or checkpoint per stable projectId and kind, isolated by connect code hash in Turso, 30-day retention, 100 latest notes per connection. Notes are not actual place saves; save separately through native tools. No automatic script collection. Do not put secrets or personal data in notes. Available when Turso configured; disable with RELAY_PROJECT_MEMORY=false.
- Exact native schema warm cache: 60 seconds, 24 entries, scoped by connection/tunnel/token/session; explicit Authorization bypasses the cache. Original tools/list still forwards to Studio. Batch guard pauses between reads after 35 seconds or about 1 MB collected, without shortening individual native results. Direct native calls remain unchanged.
- /dashboard.html shows actual daily requests, tool calls, HTTP errors, connection/session identifiers, broad client category and masked network. Does not expose configuration or write APIs. Set a private random RELAY_DASHBOARD_TOKEN of at least 32 characters in Vercel (production only), and RELAY_USAGE_ENABLED=true after informing all users. Redeploy. Usage is off by default. Token entered in browser is not persisted. Counts are best-effort for requests reaching registered tunnels, not unique people, model names, token counts, or tool-level success. AI provider proxy may be visible instead of user IP. Raw IP, client names, keys and request bodies are not logged by this analytics feature. Daily aggregates retained 30 days with cleanup on writes. No additional paid service, but telemetry adds Turso writes and Vercel runtime usage. Existing Vercel account permissions are not changed.

## Public workflow UI v8
Responsive vertical mobile workflow, inspectable nodes, recent-activity animation and expanded allowlisted client detection. Brand SVGs from Lobe Icons (https://github.com/lobehub/lobe-icons, tree c71762f85b4eb965f369de91a1063cd5cebbd623). Marks remain property of their owners. Unknown metadata stays Unknown. No MCP transport, credentials or database schema changes.

## 1.4.0 transport reliability
Total request budget is 53 seconds including storage and retry (native edits never auto-replayed). HTML tunnel responses are rejected as transport failures; streaming honors backpressure and abort, diagnostic logs contain only phase/status/elapsed time and category. Turso response validation fails closed. GET 405 is normal native MCP negotiation and is excluded from new error counts; historical aggregates remain intact. Health check refreshes every 60 seconds while visible. No changes to routes, secrets, database schema, native catalog or V8 topology. Actual latency depends on the tunnel and Studio frame loop.

## 1.5.0 Lazy Skill Engine
One optional read-only gateway_skills tool exposes 24 original, curated guides for Roblox, 3D modeling, and game engineering. Query returns up to three short summaries by default; exact id with detail=full loads only that guide. knownHash deduplicates unchanged responses. No remote skill scripts, external AI APIs or automatic prompt injection. The native MCP catalog and URL remain intact. Custom GPT bridge advertises the same tool. Skills provide guidance, not extra Blender or Roblox capabilities. Clients decide whether to call it; refresh cached tool catalogs if needed. References are official documentation, not imported third-party skill packages.


## 1.6.0 Expanded Skill Engine
54 curated guides (24 original + 30 additional), using the same single gateway_skills tool and bounded lazy loading. New guides cover procedural geometry and worlds, character anatomy, IK, animation, shaders, cinematic direction, reference analysis, economy, trading, inventories, NPC states, spatial optimization, pooling, multiplayer synchronization, quests, accessibility and disciplined engineering workflows. Search deduplicates repeated terms and includes Indonesian keywords. Existing IDs, native tools, routes, registration and database schemas are unchanged. These are original guidance texts, not installed third-party plugins or executable capabilities. No new dependency or external API. Exact IDs and hashes remain the recommended way to retrieve only relevant content.
