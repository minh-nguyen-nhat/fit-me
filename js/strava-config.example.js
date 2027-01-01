// Copy to js/strava-config.js for local dev, or set GitHub Secrets:
// STRAVA_CLIENT_ID and STRAVA_PROXY_URL (Cloudflare Worker URL from scripts/strava-worker.js).
// Never put STRAVA_CLIENT_SECRET in client-side code for public deployments!
window.FIT_ME_STRAVA_CONFIG = {
  clientId: "",
  proxyUrl: "",
};
