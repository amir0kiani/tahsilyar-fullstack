import { OAUTH_STATE_COOKIE, encodeOAuthState } from "@shared/const";

export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

// Start the Manus OAuth login. Call this from an event handler or effect at the
// moment you want to navigate, e.g. `onClick={() => startLogin()}`.
//
// It has SIDE EFFECTS — it mints a one-time nonce, writes the __Host- state
// cookie, and navigates immediately — so the cookie nonce always matches the
// `state` it sends. Do NOT call it during render (no `href={startLogin()}` /
// `loginUrl={...}`): each call overwrites the cookie, so a stray render-phase
// call would desync it from an in-flight login and the callback would reject it
// with "invalid oauth state". It returns void by design, so there is no URL to
// stash across renders.
export const startLogin = () => {
  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL?.trim();
  const appId = import.meta.env.VITE_APP_ID?.trim();

  if (!oauthPortalUrl || !appId) {
    console.error("[Auth] Missing VITE_OAUTH_PORTAL_URL or VITE_APP_ID build-time configuration.");
    window.alert("ورود فعال نیست؛ تنظیمات VITE_OAUTH_PORTAL_URL و VITE_APP_ID در محیط Build هاست کامل نشده است.");
    return;
  }

  let portalBaseUrl: URL;
  try {
    portalBaseUrl = new URL(oauthPortalUrl);
    if (portalBaseUrl.protocol !== "https:" && portalBaseUrl.hostname !== "localhost") {
      throw new Error("OAuth portal must use HTTPS");
    }
  } catch {
    console.error("[Auth] VITE_OAUTH_PORTAL_URL is not a valid HTTPS URL.");
    window.alert("آدرس درگاه ورود (VITE_OAUTH_PORTAL_URL) معتبر نیست.");
    return;
  }

  const redirectUri = `${window.location.origin}/api/oauth/callback`;

  const nonce = crypto.randomUUID();
  document.cookie = `${OAUTH_STATE_COOKIE}=${nonce}; Path=/; Max-Age=600; SameSite=None; Secure`;
  const state = encodeOAuthState({ redirectUri, nonce });

  const url = new URL("/app-auth", portalBaseUrl);
  url.searchParams.set("appId", appId);
  url.searchParams.set("redirectUri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("type", "signIn");

  window.location.href = url.toString();
};
