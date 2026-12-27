export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  // Manus Forge remains only for existing platform services such as storage; never for text LLM requests.
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  gapgptApiBaseUrl: process.env.GAPGPT_API_BASE_URL ?? "https://api.gapgpt.ir/v1",
  gapgptApiKey: process.env.GAPGPT_API_KEY ?? "",
  gapgptModel: process.env.GAPGPT_MODEL ?? "gpt-6-luna",
  gapgptFallbackModel: process.env.GAPGPT_FALLBACK_MODEL ?? "gapgpt/deepseek-v4.1-flash",
};
