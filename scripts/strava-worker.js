/**
 * Fit Me — Free Cloudflare Worker Proxy for Strava OAuth & Activity Auto-Sync
 *
 * Keeps STRAVA_CLIENT_SECRET 100% server-side and enables silent refresh_token
 * renewals so Fit Me auto-syncs workouts to Strava forever without re-prompting.
 *
 * Quick 2-minute deploy (Cloudflare Workers Free Tier: 100,000 req/day):
 *   1. npm i -g wrangler && wrangler login
 *   2. Create wrangler.toml next to this file:
 *        name = "fit-me-strava-proxy"
 *        main = "scripts/strava-worker.js"
 *        compatibility_date = "2026-01-01"
 *        [vars]
 *        STRAVA_CLIENT_ID = "YOUR_STRAVA_CLIENT_ID"
 *        ALLOWED_ORIGINS = "https://<your-user>.github.io,http://127.0.0.1:8777,http://localhost:8777"
 *   3. wrangler secret put STRAVA_CLIENT_SECRET
 *   4. wrangler deploy
 *   5. Add GitHub Repo Secrets: STRAVA_CLIENT_ID + STRAVA_PROXY_URL (the deployed *.workers.dev URL)
 */

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || "*")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin =
    allowed.includes("*") || !origin
      ? origin || "*"
      : allowed.some((o) => origin === o || origin.startsWith(o))
        ? origin
        : allowed[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResp(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "POST") {
      return jsonResp({ error: "Method not allowed" }, 405, cors);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    try {
      // 1. OAuth Code Exchange & Silent Refresh Token Renewal
      if (path === "/token") {
        const body = await request.json();
        const grantType = body.grant_type === "refresh_token" ? "refresh_token" : "authorization_code";
        const clientId = String(env.STRAVA_CLIENT_ID || body.client_id || "").trim();
        const clientSecret = String(env.STRAVA_CLIENT_SECRET || "").trim();
        if (!clientId || !clientSecret) {
          return jsonResp({ error: "Worker missing STRAVA_CLIENT_ID or STRAVA_CLIENT_SECRET" }, 500, cors);
        }

        const payload = {
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: grantType,
        };
        if (grantType === "authorization_code") {
          if (!body.code) return jsonResp({ error: "Missing authorization code" }, 400, cors);
          payload.code = body.code;
        } else {
          if (!body.refresh_token) return jsonResp({ error: "Missing refresh_token" }, 400, cors);
          payload.refresh_token = body.refresh_token;
        }

        const upstream = await fetch("https://www.strava.com/oauth/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await upstream.json();
        return jsonResp(data, upstream.status, cors);
      }

      // 2. Create Strava Activity Proxy
      if (path === "/activities") {
        const auth = request.headers.get("Authorization") || "";
        if (!auth.startsWith("Bearer ")) {
          return jsonResp({ error: "Missing Bearer access token" }, 401, cors);
        }
        const activity = await request.json();
        const upstream = await fetch("https://www.strava.com/api/v3/activities", {
          method: "POST",
          headers: {
            Authorization: auth,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(activity),
        });
        const data = await upstream.json();
        return jsonResp(data, upstream.status, cors);
      }

      return jsonResp({ error: "Unknown endpoint" }, 404, cors);
    } catch (err) {
      return jsonResp({ error: err && err.message ? err.message : "Proxy error" }, 500, cors);
    }
  },
};
