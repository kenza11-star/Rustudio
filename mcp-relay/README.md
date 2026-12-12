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
