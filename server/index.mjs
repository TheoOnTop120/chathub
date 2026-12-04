import { createServer } from "node:http";
import { createApiServer } from "./app.mjs";
import { openDatabase } from "./db.mjs";

const database = openDatabase();
const allowedOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const secureCookie = process.env.COOKIE_SECURE === "true";
const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";

const server = createServer(
  createApiServer({ database, allowedOrigins, secureCookie }),
);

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