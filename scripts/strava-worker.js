/**
 * Fit Me — Free Cloudflare Worker Proxy for 2-Way Strava OAuth & Auto-Sync
 *
 * Keeps STRAVA_CLIENT_SECRET 100% server-side and enables:
 *   1. POST /token       — 1-time OAuth code exchange & silent refresh_token renewals
 *   2. POST /activities  — Push finished Fit Me workouts (Gym / Calis / Hybrid / Run) to Strava
 *   3. GET  /activities  — Pull recent Runs/Walks from Strava (Samsung Health / Garmin / Watch) into Fit Me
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

      // 2. Push Fit Me Workout -> Strava Activity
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

      // 3. Pull Recent Athlete Activities (Strava -> Fit Me for Samsung Health / Watch runs)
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
