import { createServer } from "node:http";
import { bootstrapAdminUser, createApiServer, resetRateLimiters } from "./app.mjs";
import { openDatabase } from "./db.mjs";

const database = openDatabase();
const allowedOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const secureCookie = process.env.COOKIE_SECURE === "true";
const port = Number(process.env.PORT ?? 3002);
const host = process.env.HOST ?? "127.0.0.1";
const adminEmail = process.env.ADMIN_EMAIL ?? "";
const trustedProxies = (process.env.TRUSTED_PROXY_IPS ?? "")
  .split(",")
  .map((ip) => ip.trim())
  .filter(Boolean);

if (adminEmail && process.env.ADMIN_PASSWORD) {
  const admin = await bootstrapAdminUser({
    database,
    email: adminEmail,
    password: process.env.ADMIN_PASSWORD,
  });
  console.log(`Compte administrateur prêt : ${admin.email}`);
} else {
  console.warn("ADMIN_EMAIL et ADMIN_PASSWORD absents : l'administration est désactivée.");
}

const apiHandler = createApiServer({
  database,
  allowedOrigins,
  secureCookie,
  adminEmail,
  trustedProxies,
});

// Endpoint de réinitialisation des compteurs de rate limiting, uniquement en mode test.
// Jamais exposé en production (TEST_MODE non défini).
let appHandler = apiHandler;
if (process.env.TEST_MODE === "true") {
  const originalHandler = appHandler;
  appHandler = async (request, response) => {
    const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
    if (request.method === "POST" && url.pathname === "/__test__/reset-rate-limiter") {
      resetRateLimiters();
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ ok: true }));
      return;
    }
    return originalHandler(request, response);
  };
}

const server = createServer(appHandler);

server.listen(port, host, () => {
  console.log(`ChatHub API listening on http://${host}:${port}`);
});

function shutdown() {
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
