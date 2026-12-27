import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { registerZarinpalRoutes } from "../zarinpal";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  // The legacy Manus storage proxy is not registered on this external preview host.
  app.get("/healthz", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });
  // Exposes configuration presence only; never returns secret values.
  app.get("/api/health/auth-config", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      appIdConfigured: Boolean((process.env.MANUS_PROJECT_ID || process.env.VITE_APP_ID)?.trim()),
      oauthPortalConfigured: Boolean((process.env.MANUS_OAUTH_PORTAL_URL || process.env.VITE_OAUTH_PORTAL_URL)?.trim()),
      oauthServerConfigured: Boolean((process.env.MANUS_OAUTH_API_URL || process.env.OAUTH_SERVER_URL)?.trim()),
      sessionSecretConfigured: Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32),
      databaseUrlConfigured: Boolean(process.env.DATABASE_URL?.trim()),
    });
  });
  registerOAuthRoutes(app);
  registerZarinpalRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
