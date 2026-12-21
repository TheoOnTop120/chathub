import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const SESSION_COOKIE = "chathub_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30;
const PASSWORD_HASH_BYTES = 64;
const BODY_LIMIT_BYTES = 64 * 1024;
const DEFAULT_ORIGINS = ["http://localhost:5173"];
const DUMMY_SALT = "2e7fb9ceea4b07adf6ed46f87f52e201";
const DUMMY_HASH = "e".repeat(PASSWORD_HASH_BYTES * 2);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isoNow() {
  return new Date().toISOString();
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function getCookie(request, name) {
  const cookies = request.headers.cookie?.split(";") ?? [];
  for (const cookie of cookies) {
    const separator = cookie.indexOf("=");
    if (separator < 0) continue;
    if (cookie.slice(0, separator).trim() === name) return cookie.slice(separator + 1).trim();
  }
  return null;
}

function setSessionCookie(response, token, secure) {
  const attributes = [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_DURATION_SECONDS}`,
  ];
  if (secure) attributes.push("Secure");
  response.setHeader("Set-Cookie", attributes.join("; "));
}

function clearSessionCookie(response, secure) {
  const common = ["Path=/", "SameSite=Lax", "Max-Age=0"];
  if (secure) common.push("Secure");
  response.setHeader("Set-Cookie", [
    `${SESSION_COOKIE}=; ${common.join("; ")}`,
    `csrf_token=; ${common.join("; ")}`,
  ]);
}

function setCsrfCookie(response, token, secure) {
  const attrs = ["Path=/", "SameSite=Lax", `Max-Age=${SESSION_DURATION_SECONDS}`];
  if (secure) attrs.push("Secure");
  response.setHeader("Set-Cookie", [`csrf_token=${token}; ${attrs.join("; ")}`]);
}

function send(response, status, payload) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    let size = 0;
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      size += Buffer.byteLength(chunk);
      if (size > BODY_LIMIT_BYTES) {
        reject(new HttpError(413, "Corps de requête trop volumineux."));
        request.destroy();
        return;
      }
      body += chunk;
    });
    request.on("end", () => {
      if (!body) return resolve({});
      try {
        const parsed = JSON.parse(body);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          return reject(new HttpError(400, "Objet JSON attendu."));
        }
        resolve(parsed);
      } catch {
        reject(new HttpError(400, "JSON invalide."));
      }
    });
    request.on("error", reject);
  });
}

function requireString(value, label, min, max) {
  if (typeof value !== "string") throw new HttpError(400, `${label} invalide.`);
  const text = value.trim();
  if (text.length < min || text.length > max) {
    throw new HttpError(400, `${label} doit contenir entre ${min} et ${max} caractères.`);
  }
  return text;
}

function requirePassword(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 128) {
    throw new HttpError(400, "Mot de passe invalide.");
  }
  return value;
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.display_name,
    role: user.role,
    isActive: Boolean(user.is_active),
    mustChangePassword: Boolean(user.must_change_password),
    createdAt: user.created_at,
  };
}

function generateTemporaryPassword() {
  return randomBytes(18).toString("base64url");
}

function validateNewAccount(body) {
  const email = requireString(body.email, "Adresse e-mail", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, "Adresse e-mail invalide.");
  }
  const username = requireString(body.username, "Identifiant", 3, 20);
  if (!/^[a-z\d_]+$/i.test(username)) {
    throw new HttpError(400, "L'identifiant accepte uniquement lettres, chiffres et underscore.");
  }
  return {
    email,
    username,
    displayName: requireString(body.displayName, "Nom affiché", 1, 60),
  };
}

function adminPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.display_name,
    role: user.role,
    isActive: Boolean(user.is_active),
    mustChangePassword: Boolean(user.must_change_password),
    createdAt: user.created_at,
  };
}

/**
 * Fonctions de réinitialisation des compteurs de rate limiting.
 * Remplies par createRateLimiter à chaque création de limiteur.
 * Utilisé par resetRateLimiters() (uniquement en mode test).
 */
const rateLimitResets = [];

export function createRateLimiter(maximum = 10, windowMs = 15 * 60 * 1000, trustedProxies = []) {
  const attempts = new Map();

  const cleanup = () => {
    const now = Date.now();
    for (const [key, entry] of attempts) {
      if (now - entry.startedAt >= windowMs) {
        attempts.delete(key);
      }
    }
  };

  // Nettoyage périodique des entrées expirées.
  // unref() permet au processus Node de se terminer même si le timer est encore actif.
  const cleanupTimer = setInterval(cleanup, windowMs);
  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  const reset = () => {
    attempts.clear();
  };
  rateLimitResets.push(reset);

  return (request, identity) => {
    const ip = getClientIp(request, trustedProxies);
    const key = `${ip ?? "unknown"}:${identity}`;
    const now = Date.now();

    const current = attempts.get(key);
    if (current && now - current.startedAt >= windowMs) {
      attempts.delete(key);
    }

    const entry = attempts.get(key);
    if (!entry) {
      attempts.set(key, { startedAt: now, count: 1 });
      return;
    }

    entry.count += 1;
    if (entry.count > maximum) throw new HttpError(429, "Trop de tentatives. Réessayez plus tard.");
  };
}

/**
 * Réinitialise tous les compteurs de rate limiting créés par createRateLimiter.
 * Uniquement destiné à l'environnement de test (TEST_MODE).
 */
export function resetRateLimiters() {
  for (const reset of rateLimitResets) {
    reset();
  }
}

/**
 * Normalise une adresse IP : supprime le préfixe ::ffff: des adresses IPv4-mapped IPv6.
 */
function normalizeIp(ip) {
  if (typeof ip !== "string" || ip.length === 0) return ip;
  const mapped = /^::ffff:([\d.]+)$/i.exec(ip);
  if (mapped) return mapped[1];
  return ip;
}

/**
 * Transforme une adresse IPv4 en entier 32 bits. Retourne null pour toute adresse non IPv4.
 */
function ipToInteger(ip) {
  const parts = ip.split(".");
  if (
    parts.length !== 4 ||
    !parts.every((part) => /^\d+$/.test(part) && Number(part) >= 0 && Number(part) <= 255)
  ) {
    return null;
  }
  return (
    (Number(parts[0]) << 24) | (Number(parts[1]) << 16) | (Number(parts[2]) << 8) | Number(parts[3])
  );
}

/**
 * Vérifie qu'une adresse IPv4 appartient à un réseau CIDR.
 * Retourne false pour les adresses IPv6 (pas de prise en charge CIDR IPv6).
 */
function isIpInCidr(ip, cidr) {
  const normalizedIp = normalizeIp(ip);
  const ipInt = ipToInteger(normalizedIp);
  if (ipInt === null) return false;

  const slash = cidr.indexOf("/");
  if (slash === -1) return normalizedIp === cidr;

  const network = cidr.slice(0, slash);
  const prefix = Number.parseInt(cidr.slice(slash + 1), 10);
  const networkInt = ipToInteger(network);
  if (networkInt === null || Number.isNaN(prefix) || prefix < 0 || prefix > 32) {
    return false;
  }

  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  return (ipInt & mask) === (networkInt & mask);
}

/**
 * Sépare un en-tête X-Forwarded-For en liste d'adresses IP, de gauche à droite.
 */
function parseIpList(header) {
  if (typeof header !== "string") return [];
  return header
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

/**
 * Vérifie qu'une adresse IP figure dans la liste des proxies de confiance
 * (correspondance exacte ou inclusion CIDR).
 */
export function isTrustedProxy(ip, trustedProxies) {
  const normalized = normalizeIp(ip);
  return trustedProxies.some((proxy) => {
    const normalizedProxy = normalizeIp(proxy);
    return normalized === normalizedProxy || isIpInCidr(normalized, normalizedProxy);
  });
}

/**
 * Récupère l'adresse IP réelle du client derrière un ou plusieurs proxies de confiance.
 *
 * Stratégie :
 * 1. La connexion TCP immédiate (request.socket.remoteAddress) est toujours la
 *    source de vérité pour savoir si l'on fait confiance au dernier intermédiaire.
 * 2. Si cette IP n'est pas un proxy de confiance, elle est retournée telle quelle
 *    (aucun en-tête HTTP n'est consulté).
 * 3. Si c'est un proxy de confiance, on remonte X-Forwarded-For de droite à gauche
 *    (le plus proche du serveur vers le plus lointain), en sautant les adresses
 *    qui sont elles-mêmes des proxies de confiance. La première adresse qui n'est
 *    pas un proxy de confiance est l'IP client.
 *
 * Cette approche ne fait jamais confiance à une valeur contrôlée par le client
 * sans avoir d'abord validé que la connexion TCP provient d'un proxy autorisé.
 */
export function getClientIp(request, trustedProxies) {
  const remote = request.socket.remoteAddress ?? "";
  const normalizedRemote = normalizeIp(remote);

  if (!isTrustedProxy(normalizedRemote, trustedProxies)) {
    return normalizedRemote;
  }

  const forwarded = parseIpList(request.headers["x-forwarded-for"]);
  let clientIp = normalizedRemote;

  for (let i = forwarded.length - 1; i >= 0; i--) {
    const ip = normalizeIp(forwarded[i]);
    if (isTrustedProxy(ip, trustedProxies)) {
      clientIp = ip;
    } else {
      clientIp = ip;
      break;
    }
  }

  return clientIp;
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, PASSWORD_HASH_BYTES);
  return `${salt}:${Buffer.from(derived).toString("hex")}`;
}

async function verifyPassword(password, encodedHash) {
  const [salt, storedHex] = encodedHash?.split(":") ?? [];
  const validFormat = /^[\da-f]{32}$/i.test(salt ?? "") && /^[\da-f]{128}$/i.test(storedHex ?? "");
  const selectedSalt = validFormat ? salt : DUMMY_SALT;
  const selectedHash = validFormat ? storedHex : DUMMY_HASH;
  const derived = Buffer.from(await scryptAsync(password, selectedSalt, PASSWORD_HASH_BYTES));
  const expected = Buffer.from(selectedHash, "hex");
  return validFormat && timingSafeEqual(derived, expected);
}

function createSession(database, userId, response, secureCookie) {
  const token = randomBytes(32).toString("hex");
  const csrfToken = randomBytes(32).toString("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_SECONDS * 1000).toISOString();
  database
    .prepare(
      "INSERT INTO sessions (token_hash, user_id, expires_at, created_at, csrf_token) VALUES (?, ?, ?, ?, ?)",
    )
    .run(sha256(token), userId, expiresAt, now.toISOString(), csrfToken);

  const sessionAttrs = ["Path=/", "SameSite=Lax", `Max-Age=${SESSION_DURATION_SECONDS}`];
  const csrfAttrs = ["Path=/", "SameSite=Lax", `Max-Age=${SESSION_DURATION_SECONDS}`];
  if (secureCookie) {
    sessionAttrs.push("Secure");
    csrfAttrs.push("Secure");
  }
  sessionAttrs.push("HttpOnly");

  response.setHeader("Set-Cookie", [
    `${SESSION_COOKIE}=${token}; ${sessionAttrs.join("; ")}`,
    `csrf_token=${csrfToken}; ${csrfAttrs.join("; ")}`,
  ]);
  return csrfToken;
}

function currentUser(database, request) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token || !/^[\da-f]{64}$/i.test(token)) return null;
  const tokenHash = sha256(token);
  const session = database
    .prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?")
    .get(tokenHash);
  if (!session) return null;
  if (session.expires_at <= isoNow()) {
    database.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }
  const user = database.prepare("SELECT * FROM users WHERE id = ?").get(session.user_id);
  return user && user.is_active ? user : null;
}

function requireUser(database, request) {
  const user = currentUser(database, request);
  if (!user) throw new HttpError(401, "Authentification requise.");
  return user;
}

function getCsrfTokenFromSession(database, request) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token || !/^[\da-f]{64}$/i.test(token)) return null;
  const tokenHash = sha256(token);
  const session = database
    .prepare("SELECT csrf_token FROM sessions WHERE token_hash = ? AND expires_at > ?")
    .get(tokenHash, isoNow());
  if (!session) return null;
  return session.csrf_token ?? null;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(a ?? "");
  const bufB = Buffer.from(b ?? "");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function requireCsrf(database, request) {
  const expected = getCsrfTokenFromSession(database, request);
  if (!expected) throw new HttpError(401, "Session invalide.");
  const provided = request.headers["x-csrf-token"];
  if (!provided || !safeEqual(provided, expected)) {
    throw new HttpError(403, "Jeton CSRF invalide.");
  }
}

function requireMembership(database, conversationId, userId) {
  const member = database
    .prepare(
      "SELECT 1 AS allowed FROM conversation_members WHERE conversation_id = ? AND user_id = ?",
    )
    .get(conversationId, userId);
  if (!member) throw new HttpError(404, "Conversation introuvable.");
}

function listConversations(database, userId) {
  const conversations = database
    .prepare(
      `
      SELECT c.id, c.name, c.is_group, c.created_at, c.updated_at,
        (SELECT m.body FROM messages m WHERE m.conversation_id = c.id
          ORDER BY m.created_at DESC LIMIT 1) AS last_message,
        (SELECT m.created_at FROM messages m WHERE m.conversation_id = c.id
          ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
        (SELECT COUNT(*) FROM messages m
          JOIN conversation_members mine ON mine.conversation_id = m.conversation_id
            AND mine.user_id = ?
          WHERE m.conversation_id = c.id AND m.sender_id != ?
            AND m.created_at > mine.last_read_at) AS unread_count
      FROM conversations c
      JOIN conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = ?
      ORDER BY c.updated_at DESC
    `,
    )
    .all(userId, userId, userId);
  const membersQuery = database.prepare(`
    SELECT u.id, u.username, u.display_name AS displayName
    FROM conversation_members cm JOIN users u ON u.id = cm.user_id
    WHERE cm.conversation_id = ? ORDER BY u.display_name COLLATE NOCASE
  `);

  return conversations.map((conversation) => {
    const members = membersQuery.all(conversation.id);
    const peer = members.find((member) => member.id !== userId);
    return {
      id: conversation.id,
      name: conversation.is_group ? conversation.name : (peer?.displayName ?? "Conversation"),
      isGroup: Boolean(conversation.is_group),
      members,
      lastMessage: conversation.last_message ?? "",
      lastMessageAt: conversation.last_message_at,
      unreadCount: conversation.unread_count,
      createdAt: conversation.created_at,
      updatedAt: conversation.updated_at,
    };
  });
}

function publicMessage(message) {
  return {
    id: message.id,
    conversationId: message.conversation_id,
    senderId: message.sender_id,
    text: message.body,
    replyTo: message.reply_to,
    sentAt: message.created_at,
    editedAt: message.edited_at,
  };
}

function createDirectConversation(database, userId, peerId) {
  if (userId === peerId)
    throw new HttpError(400, "Impossible de démarrer une conversation avec soi-même.");
  const peer = database.prepare("SELECT is_active FROM users WHERE id = ?").get(peerId);
  if (!peer || !peer.is_active) {
    throw new HttpError(404, "Utilisateur introuvable.");
  }

  const existing = database
    .prepare(
      `
    SELECT c.id FROM conversations c
    JOIN conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = ?
    JOIN conversation_members peer ON peer.conversation_id = c.id AND peer.user_id = ?
    WHERE c.is_group = 0
      AND (SELECT COUNT(*) FROM conversation_members all_members
        WHERE all_members.conversation_id = c.id) = 2
    LIMIT 1
  `,
    )
    .get(userId, peerId);
  if (existing) return existing.id;

  const id = randomUUID();
  const now = isoNow();
  database.exec("BEGIN IMMEDIATE");
  try {
    database
      .prepare(
        "INSERT INTO conversations (id, name, is_group, created_at, updated_at) VALUES (?, NULL, 0, ?, ?)",
      )
      .run(id, now, now);
    const insertMember = database.prepare(
      "INSERT INTO conversation_members (conversation_id, user_id, last_read_at) VALUES (?, ?, ?)",
    );
    insertMember.run(id, userId, now);
    insertMember.run(id, peerId, now);
    database.exec("COMMIT");
    return id;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function createApiServer({
  database,
  allowedOrigins,
  secureCookie = false,
  adminEmail = "",
  trustedProxies = [],
}) {
  if (!database) throw new TypeError("database is required");
  const origins = new Set(allowedOrigins ?? DEFAULT_ORIGINS);
  const configuredLimit = Number(process.env.AUTH_RATE_LIMIT_MAX ?? 10);
  const limitAuthAttempts = createRateLimiter(
    Number.isInteger(configuredLimit) && configuredLimit > 0 ? configuredLimit : 10,
    15 * 60 * 1000,
    trustedProxies,
  );
  const limitPasswordChange = createRateLimiter(3, 15 * 60 * 1000, trustedProxies);
  const limitAccountCreation = createRateLimiter(10, 15 * 60 * 1000, trustedProxies);
  const limitPasswordReset = createRateLimiter(3, 15 * 60 * 1000, trustedProxies);
  const limitMessageSend = createRateLimiter(30, 60 * 1000, trustedProxies);
  const limitUserSearch = createRateLimiter(50, 60 * 1000, trustedProxies);
  const adminIdentity = adminEmail.trim().toLowerCase();

  function requireAdmin(request) {
    const user = requireUser(database, request);
    if (user.role !== "admin") {
      throw new HttpError(403, "Accès réservé à l'administrateur.");
    }
    return user;
  }

  return async function handleRequest(request, response) {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=(), ambient-light-sensor=()",
    );

    try {
      const origin = request.headers.origin;
      if (origin && !origins.has(origin)) throw new HttpError(403, "Origine non autorisée.");
      if (origin) {
        response.setHeader("Access-Control-Allow-Origin", origin);
        response.setHeader("Access-Control-Allow-Credentials", "true");
        response.setHeader("Vary", "Origin");
      }
      if (request.method === "OPTIONS") {
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
        response.setHeader("Access-Control-Allow-Headers", "Content-Type");
        response.writeHead(204);
        response.end();
        return;
      }

      const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
      const method = request.method ?? "GET";
      const path = url.pathname;

      if (method === "GET" && path === "/api/health") {
        send(response, 200, { status: "ok", timestamp: isoNow() });
        return;
      }

      if (method === "POST" && path === "/api/auth/login") {
        const body = await readJson(request);
        const email = requireString(body.email, "Adresse e-mail", 3, 254).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          throw new HttpError(400, "Adresse e-mail invalide.");
        }
        const password = requirePassword(body.password);
        limitAuthAttempts(request, email);

        const user = database.prepare("SELECT * FROM users WHERE email = ?").get(email);
        const valid = await verifyPassword(password, user?.password_hash);
        if (!valid || !user) throw new HttpError(401, "Adresse e-mail ou mot de passe incorrect.");
        if (!user.is_active) throw new HttpError(403, "Ce compte est désactivé.");
        const csrfToken = createSession(database, user.id, response, secureCookie);
        send(response, 200, { user: publicUser(user), csrfToken });
        return;
      }

      if (method === "POST" && path === "/api/auth/logout") {
        const token = getCookie(request, SESSION_COOKIE);
        if (token && /^[\da-f]{64}$/i.test(token)) {
          const expectedCsrf = getCsrfTokenFromSession(database, request);
          const providedCsrf = request.headers["x-csrf-token"];
          if (!expectedCsrf || !providedCsrf || !safeEqual(providedCsrf, expectedCsrf)) {
            throw new HttpError(403, "Jeton CSRF invalide.");
          }
          database.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
        }
        clearSessionCookie(response, secureCookie);
        send(response, 200, { ok: true });
        return;
      }

      if (path === "/api/auth/register") {
        throw new HttpError(404, "Route introuvable.");
      }

      const user = requireUser(database, request);

      // Protection CSRF pour toutes les requêtes mutatives authentifiées.
      // Les requêtes de lecture (GET, HEAD, OPTIONS) sont exemptées.
      if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
        requireCsrf(database, request);
      }

      // Protection Origin pour les requêtes mutatives authentifiées.
      // Une origine présente mais non autorisée est rejetée.
      // L'absence d'en-tête Origin est tolérée (requêtes de même origine
      // ou outils légitimes) ; la protection CSRF couvre les navigateurs.
      if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
        if (origin && !origins.has(origin)) {
          throw new HttpError(403, "Origine non autorisée.");
        }
      }

      if (method === "POST" && path === "/api/auth/change-password") {
        const body = await readJson(request);
        const currentPassword = requirePassword(body.currentPassword);
        const newPassword = requirePassword(body.newPassword);
        limitPasswordChange(request, user.id);
        if (newPassword.length < 12)
          throw new HttpError(400, "Le nouveau mot de passe doit contenir au moins 12 caractères.");
        if (!(await verifyPassword(currentPassword, user.password_hash)))
          throw new HttpError(401, "Mot de passe actuel incorrect.");
        database
          .prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?")
          .run(await hashPassword(newPassword), user.id);
        database.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
        clearSessionCookie(response, secureCookie);
        send(response, 200, { ok: true });
        return;
      }

      if (method === "GET" && path === "/api/auth/me") {
        send(response, 200, { user: publicUser(user) });
        return;
      }

      if (method === "PATCH" && path === "/api/auth/me") {
        const body = await readJson(request);
        const allowedFields = new Set(["displayName", "username"]);
        if (
          Object.keys(body).length === 0 ||
          Object.keys(body).some((field) => !allowedFields.has(field))
        ) {
          throw new HttpError(400, "Seuls le nom affiché et l'identifiant peuvent être modifiés.");
        }
        const displayName =
          body.displayName === undefined
            ? user.display_name
            : requireString(body.displayName, "Nom affiché", 1, 60);
        const username =
          body.username === undefined
            ? user.username
            : requireString(body.username, "Identifiant", 3, 20);
        if (!/^[a-z\d_]+$/i.test(username)) {
          throw new HttpError(
            400,
            "L'identifiant accepte uniquement lettres, chiffres et underscore.",
          );
        }
        try {
          database
            .prepare("UPDATE users SET display_name = ?, username = ? WHERE id = ?")
            .run(displayName, username, user.id);
        } catch (error) {
          if (error.errcode === 2067 || /UNIQUE constraint failed/.test(error.message)) {
            throw new HttpError(409, "Cet identifiant est déjà utilisé.");
          }
          throw error;
        }
        send(response, 200, {
          user: publicUser(database.prepare("SELECT * FROM users WHERE id = ?").get(user.id)),
        });
        return;
      }

      if (path.startsWith("/api/admin/")) {
        requireAdmin(request);
        const isEnvAdmin = (target) => target.email.toLowerCase() === adminIdentity;

        if (method === "GET" && path === "/api/admin/summary") {
          const count = (sql) => database.prepare(sql).get().value;
          send(response, 200, {
            users: count("SELECT COUNT(*) AS value FROM users"),
            activeUsers: count("SELECT COUNT(*) AS value FROM users WHERE is_active = 1"),
            conversations: count("SELECT COUNT(*) AS value FROM conversations"),
            messages: count("SELECT COUNT(*) AS value FROM messages"),
          });
          return;
        }

        if (method === "GET" && path === "/api/admin/users") {
          const query = (url.searchParams.get("q") ?? "").trim();
          const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
          const users = database
            .prepare(
              `
            SELECT id, email, username, display_name, role, is_active,
              must_change_password, created_at
            FROM users
            WHERE ? = '' OR email LIKE ? ESCAPE '\\' OR username LIKE ? ESCAPE '\\'
              OR display_name LIKE ? ESCAPE '\\'
            ORDER BY created_at DESC LIMIT 200
          `,
            )
            .all(query, pattern, pattern, pattern);
          send(response, 200, { users: users.map(adminPublicUser) });
          return;
        }

        if (method === "POST" && path === "/api/admin/users") {
          limitAccountCreation(request);
          const { email, username, displayName } = validateNewAccount(await readJson(request));
          const temporaryPassword = generateTemporaryPassword();
          const id = randomUUID();
          const passwordHash = await hashPassword(temporaryPassword);
          try {
            database
              .prepare(
                `
              INSERT INTO users (id, email, username, display_name, password_hash,
                role, is_active, must_change_password, created_at)
              VALUES (?, ?, ?, ?, ?, 'user', 1, 1, ?)
            `,
              )
              .run(id, email, username, displayName, passwordHash, isoNow());
          } catch (error) {
            if (error.errcode === 2067 || /UNIQUE constraint failed/.test(error.message)) {
              throw new HttpError(409, "Cette adresse e-mail ou cet identifiant est déjà utilisé.");
            }
            throw error;
          }
          send(response, 201, {
            user: adminPublicUser(database.prepare("SELECT * FROM users WHERE id = ?").get(id)),
            temporaryPassword,
          });
          return;
        }

        const userMatch = path.match(/^\/api\/admin\/users\/([^/]+)(?:\/(reset-password))?$/);
        if (userMatch) {
          const targetId = decodeURIComponent(userMatch[1]);
          const target = database.prepare("SELECT * FROM users WHERE id = ?").get(targetId);
          if (!target) throw new HttpError(404, "Utilisateur introuvable.");

          if (method === "POST" && userMatch[2] === "reset-password") {
            limitPasswordReset(request, targetId);
            const temporaryPassword = generateTemporaryPassword();
            database
              .prepare("UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?")
              .run(await hashPassword(temporaryPassword), targetId);
            database.prepare("DELETE FROM sessions WHERE user_id = ?").run(targetId);
            send(response, 200, { temporaryPassword });
            return;
          }

          if (method === "PATCH" && !userMatch[2]) {
            const body = await readJson(request);
            const role =
              body.role === undefined ? target.role : requireString(body.role, "Rôle", 1, 10);
            if (!["user", "admin"].includes(role)) throw new HttpError(400, "Rôle invalide.");
            if (body.isActive !== undefined && typeof body.isActive !== "boolean") {
              throw new HttpError(400, "Statut actif invalide.");
            }
            const isActive =
              body.isActive === undefined ? Boolean(target.is_active) : body.isActive;
            if (isEnvAdmin(target) && (role !== "admin" || !isActive)) {
              throw new HttpError(400, "Le compte administrateur ne peut pas être modifié.");
            }
            database
              .prepare("UPDATE users SET role = ?, is_active = ? WHERE id = ?")
              .run(role, isActive ? 1 : 0, targetId);
            if (!isActive) database.prepare("DELETE FROM sessions WHERE user_id = ?").run(targetId);
            send(response, 200, {
              user: adminPublicUser(
                database.prepare("SELECT * FROM users WHERE id = ?").get(targetId),
              ),
            });
            return;
          }

          if (method === "DELETE" && !userMatch[2]) {
            if (isEnvAdmin(target)) {
              throw new HttpError(400, "Le compte administrateur ne peut pas être supprimé.");
            }
            database.prepare("DELETE FROM users WHERE id = ?").run(targetId);
            send(response, 200, { ok: true });
            return;
          }
        }

        if (method === "GET" && path === "/api/admin/conversations") {
          const conversations = database
            .prepare(
              `
            SELECT c.id, c.name, c.is_group, c.created_at, c.updated_at,
              (SELECT COUNT(*) FROM conversation_members cm WHERE cm.conversation_id = c.id)
                AS member_count,
              (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id)
                AS message_count,
              (SELECT m.body FROM messages m WHERE m.conversation_id = c.id
                ORDER BY m.created_at DESC LIMIT 1) AS last_message,
              (SELECT m.created_at FROM messages m WHERE m.conversation_id = c.id
                ORDER BY m.created_at DESC LIMIT 1) AS last_message_at
            FROM conversations c ORDER BY c.updated_at DESC LIMIT 200
          `,
            )
            .all();
          const membersQuery = database.prepare(`
            SELECT u.display_name AS displayName FROM conversation_members cm
            JOIN users u ON u.id = cm.user_id WHERE cm.conversation_id = ?
            ORDER BY u.display_name COLLATE NOCASE
          `);
          send(response, 200, {
            conversations: conversations.map((conversation) => ({
              id: conversation.id,
              name: conversation.is_group
                ? (conversation.name ?? "Groupe")
                : membersQuery
                    .all(conversation.id)
                    .map((member) => member.displayName)
                    .join(" · "),
              isGroup: Boolean(conversation.is_group),
              memberCount: conversation.member_count,
              messageCount: conversation.message_count,
              lastMessage: conversation.last_message ?? "",
              lastMessageAt: conversation.last_message_at,
              createdAt: conversation.created_at,
              updatedAt: conversation.updated_at,
            })),
          });
          return;
        }

        const adminMessagesMatch = path.match(/^\/api\/admin\/conversations\/([^/]+)\/messages$/);
        if (method === "GET" && adminMessagesMatch) {
          const conversationId = decodeURIComponent(adminMessagesMatch[1]);
          if (!database.prepare("SELECT 1 FROM conversations WHERE id = ?").get(conversationId)) {
            throw new HttpError(404, "Conversation introuvable.");
          }
          const messages = database
            .prepare(
              `
            SELECT m.*, u.display_name AS sender_name FROM messages m
            JOIN users u ON u.id = m.sender_id
            WHERE m.conversation_id = ? ORDER BY m.created_at ASC LIMIT 500
          `,
            )
            .all(conversationId);
          send(response, 200, {
            messages: messages.map((message) => ({
              ...publicMessage(message),
              senderName: message.sender_name,
            })),
          });
          return;
        }

        const adminConversationMatch = path.match(/^\/api\/admin\/conversations\/([^/]+)$/);
        if (method === "DELETE" && adminConversationMatch) {
          const conversationId = decodeURIComponent(adminConversationMatch[1]);
          const result = database
            .prepare("DELETE FROM conversations WHERE id = ?")
            .run(conversationId);
          if (!result.changes) throw new HttpError(404, "Conversation introuvable.");
          send(response, 200, { ok: true });
          return;
        }

        const adminMessageMatch = path.match(/^\/api\/admin\/messages\/([^/]+)$/);
        if (method === "DELETE" && adminMessageMatch) {
          const messageId = decodeURIComponent(adminMessageMatch[1]);
          const result = database.prepare("DELETE FROM messages WHERE id = ?").run(messageId);
          if (!result.changes) throw new HttpError(404, "Message introuvable.");
          send(response, 200, { ok: true });
          return;
        }

        throw new HttpError(404, "Route administrateur introuvable.");
      }

      if (method === "GET" && path === "/api/users") {
        limitUserSearch(request, user.id);
        const query = (url.searchParams.get("q") ?? "").trim();
        if (query.length < 2) {
          send(response, 200, { users: [] });
          return;
        }
        const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
        const users = database
          .prepare(
            `
          SELECT id, username, display_name AS displayName
          FROM users WHERE id != ? AND is_active = 1
            AND (username LIKE ? ESCAPE '\\' OR display_name LIKE ? ESCAPE '\\')
          ORDER BY display_name COLLATE NOCASE LIMIT 25
        `,
          )
          .all(user.id, pattern, pattern);
        send(response, 200, { users });
        return;
      }

      if (method === "GET" && path === "/api/conversations") {
        send(response, 200, { conversations: listConversations(database, user.id) });
        return;
      }

      if (method === "POST" && path === "/api/conversations/direct") {
        const body = await readJson(request);
        const peerId = requireString(body.userId, "Utilisateur", 1, 64);
        const id = createDirectConversation(database, user.id, peerId);
        send(response, 201, {
          conversation: listConversations(database, user.id).find((item) => item.id === id),
        });
        return;
      }

      const readMatch = path.match(/^\/api\/conversations\/([^/]+)\/read$/);
      if (method === "POST" && readMatch) {
        const conversationId = decodeURIComponent(readMatch[1]);
        requireMembership(database, conversationId, user.id);
        database
          .prepare(
            `
          UPDATE conversation_members SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?
        `,
          )
          .run(isoNow(), conversationId, user.id);
        send(response, 200, { ok: true });
        return;
      }

      const messagesMatch = path.match(/^\/api\/conversations\/([^/]+)\/messages$/);
      if (messagesMatch) {
        const conversationId = decodeURIComponent(messagesMatch[1]);
        requireMembership(database, conversationId, user.id);
        if (method === "GET") {
          const requestedLimit = Number(url.searchParams.get("limit") ?? 50);
          const limit = Number.isInteger(requestedLimit)
            ? Math.min(Math.max(requestedLimit, 1), 100)
            : 50;
          const before = url.searchParams.get("before");
          const rows = before
            ? database
                .prepare(
                  `
                SELECT * FROM messages WHERE conversation_id = ? AND created_at < ?
                ORDER BY created_at DESC LIMIT ?
              `,
                )
                .all(conversationId, before, limit)
            : database
                .prepare(
                  `
                SELECT * FROM messages WHERE conversation_id = ?
                ORDER BY created_at DESC LIMIT ?
              `,
                )
                .all(conversationId, limit);
          send(response, 200, { messages: rows.reverse().map(publicMessage) });
          return;
        }
        if (method === "POST") {
          limitMessageSend(request, user.id);
          const body = await readJson(request);
          const text = requireString(body.text, "Message", 1, 5000);
          const replyTo =
            body.replyTo == null ? null : requireString(body.replyTo, "Réponse", 1, 64);
          if (replyTo) {
            const parent = database
              .prepare("SELECT 1 FROM messages WHERE id = ? AND conversation_id = ?")
              .get(replyTo, conversationId);
            if (!parent)
              throw new HttpError(400, "Message cité introuvable dans cette conversation.");
          }
          const id = randomUUID();
          const createdAt = isoNow();
          database
            .prepare(
              `
            INSERT INTO messages (id, conversation_id, sender_id, body, reply_to, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `,
            )
            .run(id, conversationId, user.id, text, replyTo, createdAt);
          database
            .prepare("UPDATE conversations SET updated_at = ? WHERE id = ?")
            .run(createdAt, conversationId);
          send(response, 201, {
            message: publicMessage(database.prepare("SELECT * FROM messages WHERE id = ?").get(id)),
          });
          return;
        }
      }

      const messageMatch = path.match(/^\/api\/messages\/([^/]+)$/);
      if (messageMatch) {
        const messageId = decodeURIComponent(messageMatch[1]);
        const message = database.prepare("SELECT * FROM messages WHERE id = ?").get(messageId);
        if (!message) throw new HttpError(404, "Message introuvable.");
        requireMembership(database, message.conversation_id, user.id);
        if (message.sender_id !== user.id)
          throw new HttpError(403, "Action réservée à l'auteur du message.");

        if (method === "PATCH") {
          const body = await readJson(request);
          const text = requireString(body.text, "Message", 1, 5000);
          database
            .prepare("UPDATE messages SET body = ?, edited_at = ? WHERE id = ?")
            .run(text, isoNow(), messageId);
          send(response, 200, {
            message: publicMessage(
              database.prepare("SELECT * FROM messages WHERE id = ?").get(messageId),
            ),
          });
          return;
        }
        if (method === "DELETE") {
          database.prepare("DELETE FROM messages WHERE id = ?").run(messageId);
          const latest = database
            .prepare(
              `
            SELECT created_at FROM messages WHERE conversation_id = ?
            ORDER BY created_at DESC LIMIT 1
          `,
            )
            .get(message.conversation_id);
          database
            .prepare("UPDATE conversations SET updated_at = ? WHERE id = ?")
            .run(latest?.created_at ?? isoNow(), message.conversation_id);
          send(response, 200, { ok: true });
          return;
        }
      }

      throw new HttpError(404, "Route introuvable.");
    } catch (error) {
      if (response.headersSent || response.destroyed) return;
      if (error instanceof HttpError) {
        send(response, error.status, { error: error.message });
        return;
      }
      send(response, 500, { error: "Erreur interne du serveur." });
    }
  };
}

/**
 * Crée (ou resynchronise) le compte administrateur défini par l'environnement.
 * Le mot de passe de l'env reste la source de vérité : il est réappliqué à chaque démarrage.
 */
export async function bootstrapAdminUser({ database, email, password }) {
  const adminEmail = requireString(email, "ADMIN_EMAIL", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    throw new Error("ADMIN_EMAIL invalide.");
  }
  const adminPassword = requirePassword(password);
  if (adminPassword.length < 12) {
    throw new Error("ADMIN_PASSWORD doit contenir au moins 12 caractères.");
  }

  const passwordHash = await hashPassword(adminPassword);
  const existing = database.prepare("SELECT * FROM users WHERE email = ?").get(adminEmail);
  if (existing) {
    database
      .prepare(
        "UPDATE users SET password_hash = ?, role = 'admin', is_active = 1, must_change_password = 0 WHERE id = ?",
      )
      .run(passwordHash, existing.id);
    return publicUser(database.prepare("SELECT * FROM users WHERE id = ?").get(existing.id));
  }

  let username = (adminEmail.split("@")[0] ?? "admin")
    .toLowerCase()
    .replace(/[^a-z\d_]/g, "_")
    .slice(0, 20);
  if (username.length < 3) username = "admin";
  if (database.prepare("SELECT 1 FROM users WHERE username = ?").get(username)) {
    username = `${username.slice(0, 14)}_${randomBytes(2).toString("hex")}`;
  }

  const id = randomUUID();
  database
    .prepare(
      `
    INSERT INTO users (id, email, username, display_name, password_hash,
      role, is_active, must_change_password, created_at)
    VALUES (?, ?, ?, 'Administrateur', ?, 'admin', 1, 0, ?)
  `,
    )
    .run(id, adminEmail, username, passwordHash, isoNow());
  return publicUser(database.prepare("SELECT * FROM users WHERE id = ?").get(id));
}
