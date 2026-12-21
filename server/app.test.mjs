import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  bootstrapAdminUser,
  createApiServer,
  createRateLimiter,
  resetRateLimiters,
  getClientIp,
  isTrustedProxy,
} from "./app.mjs";
import { openDatabase } from "./db.mjs";

const ADMIN_EMAIL = "admin@chathub.test";
const ADMIN_PASSWORD = "mot-de-passe-admin-suffisamment-long";
const ORIGIN = "http://localhost:5173";

async function setup(trustedProxies = []) {
  const directory = mkdtempSync(join(tmpdir(), "chathub-api-"));
  const database = openDatabase(join(directory, "test.sqlite"));
  await bootstrapAdminUser({ database, email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  const server = createServer(
    createApiServer({
      database,
      allowedOrigins: [ORIGIN],
      secureCookie: true,
      adminEmail: ADMIN_EMAIL,
      trustedProxies,
    }),
  );
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const csrfTokensBySession = new Map();

  const call = (
    path,
    { method = "GET", cookie, body, origin = ORIGIN, extraHeaders = {} } = {},
  ) => {
    const headers = {
      ...(origin ? { Origin: origin } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    };
    // Ajout automatique du jeton CSRF pour les requêtes mutatives.
    // Le jeton est recherché par cookie de session pour gérer plusieurs sessions simultanées.
    if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS" && cookie) {
      const sessionCookie = cookie.split("=")[1];
      const token = csrfTokensBySession.get(sessionCookie);
      if (token) headers["X-CSRF-Token"] = token;
    }
    // Placé avant extraHeaders pour permettre aux tests de le surcharger.
    return fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...headers,
        ...extraHeaders,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  };

  async function login(email, password) {
    const response = await call("/api/auth/login", { method: "POST", body: { email, password } });
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    const data = await response.json();
    if (data.csrfToken && cookie) {
      const sessionCookie = cookie.split("=")[1];
      csrfTokensBySession.set(sessionCookie, data.csrfToken);
    }
    return { response, data, cookie };
  }

  async function createAccount(adminCookie, overrides = {}) {
    const suffix = Math.random().toString(36).slice(2, 9);
    const response = await call("/api/admin/users", {
      method: "POST",
      cookie: adminCookie,
      body: {
        email: `user-${suffix}@example.org`,
        username: `user_${suffix}`,
        displayName: `Utilisateur ${suffix}`,
        ...overrides,
      },
    });
    return { response, data: await response.json() };
  }

  return {
    call,
    login,
    createAccount,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      database.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

test("the admin creates accounts and users choose their final password", async () => {
  const api = await setup();
  try {
    const anonymous = await api.call("/api/conversations");
    assert.equal(anonymous.status, 401);

    const publicRegistration = await api.call("/api/auth/register", {
      method: "POST",
      body: { email: "free@example.org", password: "a sufficiently long password" },
    });
    assert.equal(publicRegistration.status, 404);

    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    assert.equal(admin.response.status, 200);
    assert.equal(admin.data.user.role, "admin");
    assert.equal(admin.data.user.mustChangePassword, false);
    assert.match(admin.response.headers.get("set-cookie"), /HttpOnly/);
    assert.match(admin.response.headers.get("set-cookie"), /Secure/);

    const created = await api.createAccount(admin.cookie);
    assert.equal(created.response.status, 201);
    assert.ok(created.data.temporaryPassword.length >= 12);
    assert.equal(created.data.user.mustChangePassword, true);
    assert.equal(created.data.user.role, "user");

    const duplicate = await api.createAccount(admin.cookie, {
      email: created.data.user.email,
      username: "another_name",
    });
    assert.equal(duplicate.response.status, 409);

    const firstLogin = await api.login(created.data.user.email, created.data.temporaryPassword);
    assert.equal(firstLogin.response.status, 200);

    const me = await api.call("/api/auth/me", { cookie: firstLogin.cookie });
    assert.equal((await me.json()).user.mustChangePassword, true);

    const wrongCurrent = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: firstLogin.cookie,
      body: { currentPassword: "pas-le-bon", newPassword: "a brand new long password" },
    });
    assert.equal(wrongCurrent.status, 401);

    const short = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: firstLogin.cookie,
      body: {
        currentPassword: created.data.temporaryPassword,
        newPassword: "trop-court",
      },
    });
    assert.equal(short.status, 400);

    const changed = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: firstLogin.cookie,
      body: {
        currentPassword: created.data.temporaryPassword,
        newPassword: "mon-nouveau-mot-de-passe-2026",
      },
    });
    assert.equal(changed.status, 200);

    // L'ancien cookie ne doit plus permettre d'accéder aux routes protégées.
    const afterChange = await api.call("/api/auth/me", { cookie: firstLogin.cookie });
    assert.equal(afterChange.status, 401);

    // L'ancien mot de passe ne fonctionne plus.
    assert.equal(
      (await api.login(created.data.user.email, created.data.temporaryPassword)).response.status,
      401,
    );
    // Le nouveau mot de passe permet de se reconnecter.
    assert.equal(
      (await api.login(created.data.user.email, "mon-nouveau-mot-de-passe-2026")).response.status,
      200,
    );
  } finally {
    await api.close();
  }
});

test("le changement de mot de passe révoque toutes les sessions de l'utilisateur", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const created = await api.createAccount(admin.cookie);
    const firstLogin = await api.login(created.data.user.email, created.data.temporaryPassword);

    // Ouvre une deuxième session pour le même utilisateur.
    const secondLogin = await api.login(created.data.user.email, created.data.temporaryPassword);
    assert.equal(secondLogin.response.status, 200);

    // Change le mot de passe avec la première session.
    const changed = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: firstLogin.cookie,
      body: {
        currentPassword: created.data.temporaryPassword,
        newPassword: "mon-nouveau-mot-de-passe-2026",
      },
    });
    assert.equal(changed.status, 200);

    // La première session est révoquée.
    assert.equal((await api.call("/api/auth/me", { cookie: firstLogin.cookie })).status, 401);
    // La deuxième session est aussi révoquée.
    assert.equal((await api.call("/api/auth/me", { cookie: secondLogin.cookie })).status, 401);

    // Seule une nouvelle connexion avec le nouveau mot de passe fonctionne.
    assert.equal(
      (await api.login(created.data.user.email, "mon-nouveau-mot-de-passe-2026")).response.status,
      200,
    );
  } finally {
    await api.close();
  }
});

test("un changement de mot de passe échoué ne révoque aucune session", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const created = await api.createAccount(admin.cookie);
    const login = await api.login(created.data.user.email, created.data.temporaryPassword);

    // Mot de passe actuel incorrect.
    const wrong = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
    });
    assert.equal(wrong.status, 401);

    // Nouveau mot de passe trop court.
    const short = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: created.data.temporaryPassword, newPassword: "trop-court" },
    });
    assert.equal(short.status, 400);

    // La session est toujours valide après les échecs.
    const stillValid = await api.call("/api/auth/me", { cookie: login.cookie });
    assert.equal(stillValid.status, 200);
  } finally {
    await api.close();
  }
});

test("le changement de mot de passe est limité à 3 tentatives par 15 minutes", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const created = await api.createAccount(admin.cookie);
    const login = await api.login(created.data.user.email, created.data.temporaryPassword);

    // 3 tentatives échouées avec un mauvais mot de passe actuel.
    for (let i = 0; i < 3; i++) {
      const failed = await api.call("/api/auth/change-password", {
        method: "POST",
        cookie: login.cookie,
        body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
      });
      assert.equal(failed.status, 401);
    }

    // 4ème tentative : 429 (seuil de 3 atteint).
    const blocked = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
    });
    assert.equal(blocked.status, 429);
  } finally {
    await api.close();
  }
});

test("une requête mutative sans jeton CSRF est rejetée (403)", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Requête mutative avec le cookie de session mais sans header X-CSRF-Token valide.
    // extraHeaders écrase le header CSRF automatique avec une chaîne vide.
    const noCsrf = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: ADMIN_PASSWORD, newPassword: "un-nouveau-mdp-2026-valide" },
      extraHeaders: { "X-CSRF-Token": "" },
    });
    assert.equal(noCsrf.status, 403);
  } finally {
    await api.close();
  }
});

test("une requête mutative avec un jeton CSRF invalide est rejetée (403)", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    const invalidCsrf = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: ADMIN_PASSWORD, newPassword: "un-nouveau-mdp-2026-valide" },
      extraHeaders: { "X-CSRF-Token": "jeton-invalide" },
    });
    assert.equal(invalidCsrf.status, 403);
  } finally {
    await api.close();
  }
});

test("une requête mutative avec un jeton CSRF valide est acceptée (200)", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Le helper `call` ajoute automatiquement le jeton CSRF extrait du login.
    const validCsrf = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: ADMIN_PASSWORD, newPassword: "un-nouveau-mdp-2026-valide" },
    });
    assert.equal(validCsrf.status, 200);
  } finally {
    await api.close();
  }
});

test("une requête de lecture sans jeton CSRF est acceptée (200)", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // GET est exempté de CSRF, pas besoin de header X-CSRF-Token.
    const me = await api.call("/api/auth/me", { cookie: login.cookie });
    assert.equal(me.status, 200);
  } finally {
    await api.close();
  }
});

test("la déconnexion requiert un jeton CSRF valide", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Déconnexion sans CSRF : 403.
    const noCsrf = await api.call("/api/auth/logout", {
      method: "POST",
      cookie: login.cookie,
      extraHeaders: { "X-CSRF-Token": "" },
    });
    assert.equal(noCsrf.status, 403);

    // Déconnexion avec CSRF invalide : 403.
    const invalidCsrf = await api.call("/api/auth/logout", {
      method: "POST",
      cookie: login.cookie,
      extraHeaders: { "X-CSRF-Token": "invalide" },
    });
    assert.equal(invalidCsrf.status, 403);

    // Déconnexion avec CSRF valide : 200.
    const ok = await api.call("/api/auth/logout", {
      method: "POST",
      cookie: login.cookie,
    });
    assert.equal(ok.status, 200);
  } finally {
    await api.close();
  }
});

test("une session révoquée rejette le jeton CSRF (401)", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const created = await api.createAccount(admin.cookie);
    const login = await api.login(created.data.user.email, created.data.temporaryPassword);

    // Révoquer la session via un changement de mot de passe.
    const changed = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: {
        currentPassword: created.data.temporaryPassword,
        newPassword: "un-nouveau-mdp-2026-apres-revocation",
      },
    });
    assert.equal(changed.status, 200);

    // L'ancien cookie de session et l'ancien jeton CSRF ne fonctionnent plus.
    const rejected = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: "n-importe-quoi", newPassword: "encore-un-mdp" },
      extraHeaders: { "X-CSRF-Token": "ancien-jeton" },
    });
    assert.equal(rejected.status, 401);
  } finally {
    await api.close();
  }
});

test("une requête mutative authentifiée sans Origin est acceptée (200 - même origine)", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // Requête mutative authentifiée sans en-tête Origin : autorisée
    // (requête de même origine, protégée par CSRF).
    const noOrigin = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      origin: null,
      body: { currentPassword: ADMIN_PASSWORD, newPassword: "un-nouveau-mdp-2026-valide" },
    });
    assert.equal(noOrigin.status, 200);
  } finally {
    await api.close();
  }
});

test("une requête mutative authentifiée avec Origin non autorisé est rejetée (403)", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    const badOrigin = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      origin: "https://evil.example.org",
      body: { currentPassword: ADMIN_PASSWORD, newPassword: "un-nouveau-mdp-2026-valide" },
    });
    assert.equal(badOrigin.status, 403);
  } finally {
    await api.close();
  }
});

test("une requête mutative authentifiée avec Origin autorisé est acceptée (200)", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    const goodOrigin = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      origin: ORIGIN,
      body: { currentPassword: ADMIN_PASSWORD, newPassword: "un-nouveau-mdp-2026-valide" },
    });
    assert.equal(goodOrigin.status, 200);
  } finally {
    await api.close();
  }
});

test("une requête de lecture authentifiée sans Origin est acceptée (200)", async () => {
  const api = await setup();
  try {
    const login = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    // GET est exempté de la vérification stricte Origin.
    const me = await api.call("/api/auth/me", { cookie: login.cookie, origin: null });
    assert.equal(me.status, 200);
  } finally {
    await api.close();
  }
});

test("une requête publique (login) sans Origin est acceptée (200)", async () => {
  const api = await setup();
  try {
    const login = await api.call("/api/auth/login", {
      method: "POST",
      origin: null,
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    assert.equal(login.status, 200);
  } finally {
    await api.close();
  }
});

test("une requête mutative admin avec Origin non autorisé est rejetée (403)", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);

    const badOrigin = await api.call("/api/admin/users", {
      method: "POST",
      cookie: admin.cookie,
      origin: "https://evil.example.org",
      body: {
        email: `user-${Math.random().toString(36).slice(2, 9)}@example.org`,
        username: `user_${Math.random().toString(36).slice(2, 9)}`,
        displayName: "Utilisateur test",
      },
    });
    assert.equal(badOrigin.status, 403);
  } finally {
    await api.close();
  }
});

test("l'en-tête Permissions-Policy est présent dans les réponses de l'API", async () => {
  const api = await setup();
  try {
    const health = await api.call("/api/health", { origin: null });
    const pp = health.headers.get("permissions-policy");
    assert.ok(pp, "Permissions-Policy doit être présent");
    assert.ok(pp.includes("camera=()"), "camera doit être désactivé");
    assert.ok(pp.includes("microphone=()"), "microphone doit être désactivé");
    assert.ok(pp.includes("geolocation=()"), "geolocation doit être désactivé");
    assert.ok(pp.includes("payment=()"), "payment doit être désactivé");
    assert.ok(pp.includes("usb=()"), "usb doit être désactivé");
    assert.ok(pp.includes("bluetooth=()"), "bluetooth doit être désactivé");
    assert.ok(pp.includes("magnetometer=()"), "magnetometer doit être désactivé");
    assert.ok(pp.includes("gyroscope=()"), "gyroscope doit être désactivé");
    assert.ok(pp.includes("accelerometer=()"), "accelerometer doit être désactivé");
    assert.ok(pp.includes("ambient-light-sensor=()"), "ambient-light-sensor doit être désactivé");
  } finally {
    await api.close();
  }
});

test("les en-têtes de sécurité existants restent présents", async () => {
  const api = await setup();
  try {
    const health = await api.call("/api/health", { origin: null });
    assert.equal(health.headers.get("cache-control"), "no-store");
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");
    assert.equal(health.headers.get("x-frame-options"), "DENY");
    assert.equal(health.headers.get("referrer-policy"), "no-referrer");
  } finally {
    await api.close();
  }
});

test("le rate limiting isole les utilisateurs par adresse IP", async () => {
  const api = await setup(["127.0.0.1"]);
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const created = await api.createAccount(admin.cookie);
    const login = await api.login(created.data.user.email, created.data.temporaryPassword);

    // Client 1 : 3 échecs derrière l'IP 10.0.0.1.
    for (let i = 0; i < 3; i++) {
      const failed = await api.call("/api/auth/change-password", {
        method: "POST",
        cookie: login.cookie,
        body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
        extraHeaders: { "X-Forwarded-For": "10.0.0.1" },
      });
      assert.equal(failed.status, 401);
    }

    // Client 1 bloqué (429).
    const blocked = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
      extraHeaders: { "X-Forwarded-For": "10.0.0.1" },
    });
    assert.equal(blocked.status, 429);

    // Client 2 (IP différente) n'est pas bloqué : ses tentatives échouent avec 401, pas 429.
    const notBlocked = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
      extraHeaders: { "X-Forwarded-For": "10.0.0.2" },
    });
    assert.equal(notBlocked.status, 401);
  } finally {
    await api.close();
  }
});

test("les tentatives échouées de changement de mot de passe sont comptabilisées", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const created = await api.createAccount(admin.cookie);
    const login = await api.login(created.data.user.email, created.data.temporaryPassword);

    // 2 échecs : comptabilisés mais pas encore bloqués (seuil = 3).
    for (let i = 0; i < 2; i++) {
      const failed = await api.call("/api/auth/change-password", {
        method: "POST",
        cookie: login.cookie,
        body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
      });
      assert.equal(failed.status, 401);
    }

    // 3ème échec : encore autorisé (count = 3, pas encore > 3).
    const third = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
    });
    assert.equal(third.status, 401);

    // 4ème tentative : 429 (seuil de 3 atteint).
    const blocked = await api.call("/api/auth/change-password", {
      method: "POST",
      cookie: login.cookie,
      body: { currentPassword: "mauvais-mot-de-passe", newPassword: "un-nouveau-mdp-2026" },
    });
    assert.equal(blocked.status, 429);
  } finally {
    await api.close();
  }
});

test("createRateLimiter nettoie les entrées expirées", () => {
  const limiter = createRateLimiter(1, 50, []);

  const request = { socket: { remoteAddress: "1.2.3.4" }, headers: {} };

  // 1ère appel : autorisé.
  limiter(request, "identity");
  // 2ème appel immédiat : 429 (count = 2 > 1).
  assert.throws(() => limiter(request, "identity"), { status: 429 });

  // Attendre l'expiration de la fenêtre (50 ms).
  return new Promise((resolve) => {
    setTimeout(() => {
      // 3ème appel après expiration : doit être autorisé (entrée nettoyée).
      limiter(request, "identity");
      // 4ème appel immédiat : 429 à nouveau.
      assert.throws(() => limiter(request, "identity"), { status: 429 });
      resolve();
    }, 100);
  });
});

test("users can update only supported profile fields", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const member = await api.createAccount(admin.cookie);
    const anotherMember = await api.createAccount(admin.cookie);
    const user = await api.login(member.data.user.email, member.data.temporaryPassword);

    const updated = await api.call("/api/auth/me", {
      method: "PATCH",
      cookie: user.cookie,
      body: { displayName: "Camille Martin", username: "camille_martin" },
    });
    const updatedUser = (await updated.json()).user;
    assert.equal(updated.status, 200);
    assert.equal(updatedUser.displayName, "Camille Martin");
    assert.equal(updatedUser.username, "camille_martin");

    const unsupportedField = await api.call("/api/auth/me", {
      method: "PATCH",
      cookie: user.cookie,
      body: { bio: "Non pris en charge" },
    });
    assert.equal(unsupportedField.status, 400);

    const duplicateUsername = await api.call("/api/auth/me", {
      method: "PATCH",
      cookie: user.cookie,
      body: { username: anotherMember.data.user.username },
    });
    assert.equal(duplicateUsername.status, 409);

    const unauthenticated = await api.call("/api/auth/me", {
      method: "PATCH",
      body: { displayName: "Anonyme" },
    });
    assert.equal(unauthenticated.status, 401);
  } finally {
    await api.close();
  }
});

test("private conversations are persisted and moderated by the admin", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const aliceAccount = await api.createAccount(admin.cookie);
    const bobAccount = await api.createAccount(admin.cookie, {
      username: `bob_${Math.random().toString(36).slice(2, 9)}`,
      displayName: "Bob Test",
    });
    const strangerAccount = await api.createAccount(admin.cookie);
    const alice = await api.login(
      aliceAccount.data.user.email,
      aliceAccount.data.temporaryPassword,
    );
    const bob = await api.login(bobAccount.data.user.email, bobAccount.data.temporaryPassword);
    const stranger = await api.login(
      strangerAccount.data.user.email,
      strangerAccount.data.temporaryPassword,
    );

    const search = await api.call("/api/users?q=bob", { cookie: alice.cookie });
    const found = await search.json();
    assert.equal(found.users[0].id, bobAccount.data.user.id);
    assert.equal("email" in found.users[0], false);

    const started = await api.call("/api/conversations/direct", {
      method: "POST",
      cookie: alice.cookie,
      body: { userId: bobAccount.data.user.id },
    });
    assert.equal(started.status, 201);
    const { conversation } = await started.json();
    assert.equal(conversation.members.length, 2);

    const sent = await api.call(`/api/conversations/${conversation.id}/messages`, {
      method: "POST",
      cookie: alice.cookie,
      body: { text: "Bonjour Bob" },
    });
    assert.equal(sent.status, 201);
    const { message } = await sent.json();

    const bobMessages = await api.call(`/api/conversations/${conversation.id}/messages`, {
      cookie: bob.cookie,
    });
    assert.equal((await bobMessages.json()).messages[0].text, "Bonjour Bob");

    const privateMessages = await api.call(`/api/conversations/${conversation.id}/messages`, {
      cookie: stranger.cookie,
    });
    assert.equal(privateMessages.status, 404);

    const edited = await api.call(`/api/messages/${message.id}`, {
      method: "PATCH",
      cookie: alice.cookie,
      body: { text: "Bonjour Bob !" },
    });
    assert.equal((await edited.json()).message.text, "Bonjour Bob !");

    const summary = await api.call("/api/admin/summary", { cookie: admin.cookie });
    assert.equal((await summary.json()).messages, 1);

    const moderation = await api.call("/api/admin/conversations", { cookie: admin.cookie });
    const conversationList = (await moderation.json()).conversations;
    assert.equal(conversationList.length, 1);
    assert.equal(conversationList[0].messageCount, 1);
    assert.match(conversationList[0].name, /Utilisateur/);

    const adminMessages = await api.call(`/api/admin/conversations/${conversation.id}/messages`, {
      cookie: admin.cookie,
    });
    assert.equal(
      (await adminMessages.json()).messages[0].senderName,
      aliceAccount.data.user.displayName,
    );

    const secondSent = await api.call(`/api/conversations/${conversation.id}/messages`, {
      method: "POST",
      cookie: alice.cookie,
      body: { text: "Message supprimé par son auteur" },
    });
    const { message: authorMessage } = await secondSent.json();
    const forbiddenDelete = await api.call(`/api/messages/${authorMessage.id}`, {
      method: "DELETE",
      cookie: bob.cookie,
    });
    assert.equal(forbiddenDelete.status, 403);

    const authorDelete = await api.call(`/api/messages/${authorMessage.id}`, {
      method: "DELETE",
      cookie: alice.cookie,
    });
    assert.equal(authorDelete.status, 200);
    const remainingMessages = await api.call(`/api/conversations/${conversation.id}/messages`, {
      cookie: alice.cookie,
    });
    assert.deepEqual(
      (await remainingMessages.json()).messages.map((item) => item.id),
      [message.id],
    );

    assert.equal(
      (
        await api.call(`/api/admin/messages/${message.id}`, {
          method: "DELETE",
          cookie: admin.cookie,
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await api.call(`/api/admin/conversations/${conversation.id}`, {
          method: "DELETE",
          cookie: admin.cookie,
        })
      ).status,
      200,
    );
    assert.equal((await api.call("/api/admin/summary", { cookie: admin.cookie })).status, 200);
  } finally {
    await api.close();
  }
});

test("only users with the admin role can access the admin area and manage accounts", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    const member = await api.createAccount(admin.cookie);
    const user = await api.login(member.data.user.email, member.data.temporaryPassword);

    assert.equal((await api.call("/api/admin/users", { cookie: user.cookie })).status, 403);

    const promoted = await api.call(`/api/admin/users/${member.data.user.id}`, {
      method: "PATCH",
      cookie: admin.cookie,
      body: { role: "admin" },
    });
    assert.equal((await promoted.json()).user.role, "admin");
    assert.equal((await api.call("/api/admin/summary", { cookie: user.cookie })).status, 200);

    const demoted = await api.call(`/api/admin/users/${member.data.user.id}`, {
      method: "PATCH",
      cookie: admin.cookie,
      body: { role: "user" },
    });
    assert.equal((await demoted.json()).user.role, "user");
    assert.equal((await api.call("/api/admin/summary", { cookie: user.cookie })).status, 403);

    const disabled = await api.call(`/api/admin/users/${member.data.user.id}`, {
      method: "PATCH",
      cookie: admin.cookie,
      body: { isActive: false },
    });
    assert.equal(disabled.status, 200);
    assert.equal((await api.call("/api/auth/me", { cookie: user.cookie })).status, 401);
    assert.equal(
      (await api.login(member.data.user.email, member.data.temporaryPassword)).response.status,
      403,
    );

    const enabled = await api.call(`/api/admin/users/${member.data.user.id}`, {
      method: "PATCH",
      cookie: admin.cookie,
      body: { isActive: true },
    });
    assert.equal(enabled.status, 200);

    const reset = await api.call(`/api/admin/users/${member.data.user.id}/reset-password`, {
      method: "POST",
      cookie: admin.cookie,
    });
    const resetData = await reset.json();
    assert.equal(reset.status, 200);
    assert.equal(
      (await api.login(member.data.user.email, member.data.temporaryPassword)).response.status,
      401,
    );
    assert.equal(
      (await api.login(member.data.user.email, resetData.temporaryPassword)).response.status,
      200,
    );

    const self = (await api.call("/api/admin/users", { cookie: admin.cookie })).json();
    const adminId = (await self).users.find((item) => item.email === ADMIN_EMAIL).id;
    assert.equal(
      (
        await api.call(`/api/admin/users/${adminId}`, {
          method: "PATCH",
          cookie: admin.cookie,
          body: { isActive: false },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await api.call(`/api/admin/users/${adminId}`, {
          method: "DELETE",
          cookie: admin.cookie,
        })
      ).status,
      400,
    );

    assert.equal(
      (
        await api.call(`/api/admin/users/${member.data.user.id}`, {
          method: "DELETE",
          cookie: admin.cookie,
        })
      ).status,
      200,
    );
    assert.equal(
      (await api.login(member.data.user.email, resetData.temporaryPassword)).response.status,
      401,
    );

    const forbiddenOrigin = await api.call("/api/health", { origin: "https://bad.example" });
    assert.equal(forbiddenOrigin.status, 403);

    const logout = await api.call("/api/auth/logout", { method: "POST", cookie: admin.cookie });
    assert.equal(logout.status, 200);
    assert.equal((await api.call("/api/auth/me", { cookie: admin.cookie })).status, 401);
  } finally {
    await api.close();
  }
});

test("isTrustedProxy reconnaît les adresses et CIDR autorisés", () => {
  const trusted = ["127.0.0.1", "10.0.0.0/8"];

  assert.equal(isTrustedProxy("127.0.0.1", trusted), true);
  assert.equal(isTrustedProxy("10.0.0.1", trusted), true);
  assert.equal(isTrustedProxy("10.0.0.50", trusted), true);
  assert.equal(isTrustedProxy("192.168.1.1", trusted), false);

  assert.equal(isTrustedProxy("::ffff:127.0.0.1", trusted), true);
  assert.equal(isTrustedProxy("::ffff:10.0.0.1", trusted), true);
  assert.equal(isTrustedProxy("::ffff:192.168.1.1", trusted), false);

  assert.equal(isTrustedProxy("127.0.0.1", []), false);
  assert.equal(isTrustedProxy("10.0.0.1", []), false);
});

test("getClientIp ignore X-Forwarded-For sans proxy de confiance", () => {
  const request = {
    socket: { remoteAddress: "203.0.113.5" },
    headers: { "x-forwarded-for": "1.2.3.4" },
  };
  assert.equal(getClientIp(request, []), "203.0.113.5");
});

test("getClientIp utilise l'IP client depuis X-Forwarded-For derrière proxy de confiance", () => {
  const trusted = ["127.0.0.1"];
  const request = {
    socket: { remoteAddress: "127.0.0.1" },
    headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.5" },
  };
  assert.equal(getClientIp(request, trusted), "10.0.0.5");
});

test("getClientIp saute les proxies de confiance dans X-Forwarded-For", () => {
  const trusted = ["127.0.0.1", "10.0.0.1"];
  const request = {
    socket: { remoteAddress: "127.0.0.1" },
    headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" },
  };
  assert.equal(getClientIp(request, trusted), "203.0.113.5");
});

test("rate limiting distingue les clients derrière un proxy de confiance", async () => {
  const api = await setup(["127.0.0.1"]);
  try {
    // Client 1 : 10 échecs de connexion
    for (let i = 0; i < 10; i++) {
      await api.call("/api/auth/login", {
        method: "POST",
        body: { email: "client1@example.org", password: "wrong" },
        extraHeaders: { "X-Forwarded-For": "10.0.0.1" },
      });
    }

    // 11ème tentative : 429 pour client 1
    const blocked = await api.call("/api/auth/login", {
      method: "POST",
      body: { email: "client1@example.org", password: "wrong" },
      extraHeaders: { "X-Forwarded-For": "10.0.0.1" },
    });
    assert.equal(blocked.status, 429);

    // Client 2 : IP différente, pas bloqué
    const client2 = await api.call("/api/auth/login", {
      method: "POST",
      body: { email: "client2@example.org", password: "wrong" },
      extraHeaders: { "X-Forwarded-For": "10.0.0.2" },
    });
    assert.equal(client2.status, 401);
  } finally {
    await api.close();
  }
});

test("rate limiting ignore X-Forwarded-For falsifié sans proxy de confiance", async () => {
  const api = await setup([]);
  try {
    const forged = await api.call("/api/auth/login", {
      method: "POST",
      body: { email: "attacker@example.org", password: "wrong" },
      extraHeaders: { "X-Forwarded-For": "1.2.3.4" },
    });
    assert.equal(forged.status, 401);
  } finally {
    await api.close();
  }
});

test("resetRateLimiters réinitialise tous les compteurs de rate limiting", () => {
  const limiter = createRateLimiter(1, 50, []);

  const request = { socket: { remoteAddress: "1.2.3.4" }, headers: {} };

  // 1ère appel : autorisé.
  limiter(request, "identity");
  // 2ème appel immédiat : 429 (count = 2 > 1).
  assert.throws(() => limiter(request, "identity"), { status: 429 });

  // Réinitialisation des compteurs.
  resetRateLimiters();

  // Après reset, le 1er appel est de nouveau autorisé.
  limiter(request, "identity");
  // 2ème appel immédiat : 429 à nouveau.
  assert.throws(() => limiter(request, "identity"), { status: 429 });
});

test("l'endpoint de reset n'est pas accessible hors mode TEST_MODE", async () => {
  const api = await setup();
  try {
    const admin = await api.login(ADMIN_EMAIL, ADMIN_PASSWORD);
    // TEST_MODE n'est pas défini dans les tests API : l'endpoint n'existe pas.
    // Même authentifié, la route retourne 404 car elle n'est pas enregistrée.
    const response = await api.call("/__test__/reset-rate-limiter", {
      method: "POST",
      cookie: admin.cookie,
    });
    assert.equal(response.status, 404);
  } finally {
    await api.close();
  }
});
