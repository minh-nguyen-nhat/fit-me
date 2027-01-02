/**
 * Fit Me — Free Cloudflare Worker Proxy for 2-Way Strava OAuth & Structured Exercise Sync
 *
 * Keeps STRAVA_CLIENT_SECRET 100% server-side and enables:
 *   1. POST /token        — 1-time OAuth code exchange & silent refresh_token renewals
 *   2. POST /uploads      — Upload structured Strength Training JSON (sets, reps, weight, exercise_type)
 *   3. GET  /uploads/:id  — Poll Strava upload processing status to retrieve activity_id
 *   4. POST /activities   — Push Runs/Walks or fallback log-only activities to Strava
 *   5. GET  /activities   — Pull recent Runs/Walks from Strava into Fit Me
 *   6. GET  /activities/:id — Check whether a specific Strava activity still exists (prevents duplicates on Re-sync)
 *
 * Quick 2-minute deploy (Cloudflare Workers Free Tier: 100,000 req/day, no credit card):
 *   1. Create Worker "fit-me-strava-proxy" in Cloudflare Dashboard -> Edit code -> paste this file -> Deploy
 *   2. Settings -> Variables and Secrets:
 *        STRAVA_CLIENT_ID     (Text)   = your Strava Client ID
 *        STRAVA_CLIENT_SECRET (Secret) = your Strava Client Secret
 *        ALLOWED_ORIGINS      (Text)   = https://minh-nguyen-nhat.github.io,https://fit-1e3c8.web.app,http://127.0.0.1:8777,http://localhost:8777
 *   3. Add GitHub Variables/Secrets: STRAVA_CLIENT_ID + STRAVA_PROXY_URL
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
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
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

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    try {
      // 1. OAuth Code Exchange & Silent Refresh Token Renewal
      if (request.method === "POST" && path === "/token") {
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

      // 2. Upload Structured Strength Training JSON (sets, reps, weight, exercise_type) -> Strava
      if (request.method === "POST" && path === "/uploads") {
        const auth = request.headers.get("Authorization") || "";
        if (!auth.startsWith("Bearer ")) {
          return jsonResp({ error: "Missing Bearer access token" }, 401, cors);
        }
        const contentType = request.headers.get("Content-Type") || "";
        const bodyBuf = await request.arrayBuffer();
        const upstreamHeaders = { Authorization: auth };
        if (contentType) upstreamHeaders["Content-Type"] = contentType;
        const upstream = await fetch("https://www.strava.com/api/v3/uploads", {
          method: "POST",
          headers: upstreamHeaders,
          body: bodyBuf,
        });
        const rawText = await upstream.text();
        try {
          return jsonResp(JSON.parse(rawText), upstream.status, cors);
        } catch {
          return jsonResp({ error: rawText || `Strava upload error (${upstream.status})` }, upstream.status, cors);
        }
      }

      // 3. Poll Upload Processing Status -> Retrieve Created activity_id
      const uploadStatusMatch = request.method === "GET" ? path.match(/^\/uploads\/(\d+)$/) : null;
      if (uploadStatusMatch) {
        const auth = request.headers.get("Authorization") || "";
        if (!auth.startsWith("Bearer ")) {
          return jsonResp({ error: "Missing Bearer access token" }, 401, cors);
        }
        const upstream = await fetch(`https://www.strava.com/api/v3/uploads/${uploadStatusMatch[1]}`, {
          method: "GET",
          headers: { Authorization: auth },
        });
        const rawText = await upstream.text();
        try {
          return jsonResp(JSON.parse(rawText), upstream.status, cors);
        } catch {
          return jsonResp({ error: rawText || `Strava upload poll error (${upstream.status})` }, upstream.status, cors);
        }
      }

      // 4. Push Fit Me Workout (Run / Walk / Fallback) -> Strava Activity
      if (request.method === "POST" && path === "/activities") {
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

      // 5. Check Single Activity Existence (GET /activities/:id — anti-duplicate verification before Re-sync)
      const activityByIdMatch = request.method === "GET" ? path.match(/^\/activities\/(\d+)$/) : null;
      if (activityByIdMatch) {
        const auth = request.headers.get("Authorization") || "";
        if (!auth.startsWith("Bearer ")) {
          return jsonResp({ error: "Missing Bearer access token" }, 401, cors);
        }
        const upstream = await fetch(`https://www.strava.com/api/v3/activities/${activityByIdMatch[1]}`, {
          method: "GET",
          headers: { Authorization: auth },
        });
        const rawText = await upstream.text();
        try {
          return jsonResp(JSON.parse(rawText), upstream.status, cors);
        } catch {
          return jsonResp({ error: rawText || `Strava activity fetch error (${upstream.status})` }, upstream.status, cors);
        }
      }

      // 6. Pull Recent Athlete Activities (Strava -> Fit Me)
      if (request.method === "GET" && path === "/activities") {
        const auth = request.headers.get("Authorization") || "";
        if (!auth.startsWith("Bearer ")) {
          return jsonResp({ error: "Missing Bearer access token" }, 401, cors);
        }
        const allowedParams = ["after", "before", "page", "per_page"];
        const qs = new URLSearchParams();
        for (const key of allowedParams) {
          const val = url.searchParams.get(key);
          if (val != null && val !== "") qs.set(key, val);
        }
        if (!qs.has("per_page")) qs.set("per_page", "30");
        const upstream = await fetch(`https://www.strava.com/api/v3/athlete/activities?${qs.toString()}`, {
          method: "GET",
          headers: { Authorization: auth },
        });
        const data = await upstream.json();
        return jsonResp(data, upstream.status, cors);
      }

      if (request.method !== "POST" && request.method !== "GET") {
        return jsonResp({ error: "Method not allowed" }, 405, cors);
      }
      return jsonResp({ error: "Unknown endpoint" }, 404, cors);
    } catch (err) {
      return jsonResp({ error: err && err.message ? err.message : "Proxy error" }, 500, cors);
    }
  },
};
