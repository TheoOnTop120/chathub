/// <reference types="node" />
import process from "node:process";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:5173";
const API_BASE_URL = "http://127.0.0.1:3099";
const ADMIN = {
  email: "admin@chathub.test",
  password: "mot-de-passe-admin-de-test-2026",
};

// Réinitialise les compteurs de rate limiting avant chaque test pour garantir
// l'isolation entre les tests desktop et mobile qui partagent le même serveur.
test.beforeEach(async ({ request }) => {
  await request.post(`${API_BASE_URL}/__test__/reset-rate-limiter`);
});

// Jeton CSRF stocké par contexte de navigateur, extrait des réponses de login.
// Les tests E2E utilisent des appels API directs (context.request) qui contournent
// le navigateur ; ils doivent donc envoyer manuellement le header X-CSRF-Token.
const csrfTokens = new Map<BrowserContext, string>();

async function apiPost(context: BrowserContext, path: string, data: unknown) {
  const headers: Record<string, string> = { Origin: BASE_URL };
  const token = csrfTokens.get(context);
  if (token) headers["X-CSRF-Token"] = token;

  const response = await context.request.post(path, { data, headers });

  // Extraire le jeton CSRF des réponses de login pour les requêtes mutatives suivantes.
  if (path === "/api/auth/login" && response.ok()) {
    try {
      const body = await response.json();
      if (body && typeof body === "object" && "csrfToken" in body) {
        csrfTokens.set(context, (body as { csrfToken: string }).csrfToken);
      }
    } catch {
      // Ignorer les erreurs de parsing JSON.
    }
  }

  return response;
}

function makeAccount() {
  const token = `${Math.random().toString(36).slice(2, 10)}${Date.now()}`;
  return {
    username: `u${token}`.slice(0, 20),
    displayName: `Camille ${token.slice(-6)}`,
    email: `${token}@example.test`,
    password: `Mot-de-passe-${token}-2026`,
  };
}

async function adminContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL: BASE_URL });
  await apiPost(context, "/api/auth/login", ADMIN);
  return context;
}

async function createUser(browser: Browser, context: BrowserContext) {
  const account = makeAccount();
  const response = await apiPost(context, "/api/admin/users", {
    email: account.email,
    username: account.username,
    displayName: account.displayName,
  });
  expect(response.status()).toBe(201);
  const data = (await response.json()) as { user: { id: string }; temporaryPassword: string };

  // Activer le compte dans un contexte séparé pour ne pas écraser le cookie admin.
  const activation = await browser.newContext({ baseURL: BASE_URL });
  const login = await apiPost(activation, "/api/auth/login", {
    email: account.email,
    password: data.temporaryPassword,
  });
  expect(login.ok()).toBeTruthy();
  const change = await apiPost(activation, "/api/auth/change-password", {
    currentPassword: data.temporaryPassword,
    newPassword: account.password,
  });
  expect(change.ok()).toBeTruthy();
  await activation.close();
  return { ...account, id: data.user.id };
}

async function loginViaUi(page: Page, email: string, password: string) {
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/discussions$/);
}

test.describe("accueil", () => {
  test("affiche le titre, le h1 et le lien de connexion", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Accueil — ChatHub");
    await expect(page.locator("h1")).toContainText("ChatHub, vos conversations");
    await expect(page.getByRole("link", { name: "Se connecter" }).first()).toBeVisible();
    await expect(page.getByText("Alice Martin")).toHaveCount(0);
  });

  test("propose un lien d'évitement accessible", async ({ page }) => {
    await page.goto("/");
    const skip = page.getByRole("link", { name: "Aller au contenu" });
    await expect(skip).toBeAttached();
    await skip.focus();
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
  });
});

test.describe("accès à la messagerie", () => {
  test("un visiteur non connecté est redirigé vers la connexion", async ({ page }) => {
    await page.goto("/discussions");
    await expect(page).toHaveURL(/\/connexion$/);
    await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
  });

  test("un identifiant incorrect affiche une erreur", async ({ page }) => {
    await page.goto("/connexion");
    await page.getByLabel("Adresse e-mail").fill("personne@example.test");
    await page.getByLabel("Mot de passe", { exact: true }).fill("mot-de-passe-inexistant-2026");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
  });
});

test.describe("administration", () => {
  test("un administrateur accède au tableau de bord et crée un compte", async ({ browser }) => {
    const context = await adminContext(browser);
    const page = await context.newPage();
    await loginViaUi(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin");

    await expect(page.getByRole("heading", { name: "Administration" })).toBeVisible();
    await expect(page.getByLabel("Résumé de l'instance")).toBeVisible();

    const account = makeAccount();
    await page.getByLabel("Nom affiché").fill(account.displayName);
    await page.getByLabel("Identifiant").fill(account.username);
    await page.getByLabel("Adresse e-mail").fill(account.email);
    await page.getByRole("button", { name: "Créer le compte" }).click();

    await expect(page.getByText("Mot de passe temporaire, affiché une seule fois")).toBeVisible();
    await expect(page.getByText(account.displayName)).toBeVisible();
    await context.close();
  });

  test("un utilisateur standard est renvoyé aux discussions sans données admin", async ({
    browser,
  }) => {
    const admin = await adminContext(browser);
    const account = await createUser(browser, admin);
    const context = await browser.newContext({ baseURL: BASE_URL });
    const page = await context.newPage();
    await loginViaUi(page, account.email, account.password);
    await page.goto("/admin");

    await expect(page).toHaveURL(/\/discussions$/);
    await expect(page.getByRole("heading", { name: "Administration" })).toHaveCount(0);
    await expect(page.getByLabel("Résumé de l'instance")).toHaveCount(0);
    await context.close();
    await admin.close();
  });
});

test.describe("contacts et profil réels", () => {
  test("recherche un utilisateur backend et modifie son profil", async ({ browser }) => {
    const admin = await adminContext(browser);
    const alice = await createUser(browser, admin);
    const bob = await createUser(browser, admin);
    const context = await browser.newContext({ baseURL: BASE_URL });
    const page = await context.newPage();
    await loginViaUi(page, alice.email, alice.password);

    await page.goto("/contacts");
    await page.getByLabel("Rechercher un utilisateur").fill(bob.displayName);
    await page.getByRole("button", { name: "Message" }).click();
    await expect(page).toHaveURL(/\/discussions\?conversation=/);
    await expect(page.locator(".discussions-chat__header")).toContainText(bob.displayName);

    await page.goto("/profil");
    await page.getByRole("button", { name: "Modifier le profil" }).click();
    const updatedUsername = `camille_${Math.random().toString(36).slice(2, 8)}`;
    await page.getByLabel("Nom d'affichage").fill("Camille Connectée");
    await page.getByLabel("Identifiant").fill(updatedUsername);
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByRole("heading", { name: "Camille Connectée" })).toBeVisible();

    const me = await context.request.get("/api/auth/me");
    expect((await me.json()).user.username).toBe(updatedUsername);
    await context.close();
    await admin.close();
  });
});

test.describe("messagerie réelle", () => {
  test("deux comptes échangent des messages persistés dans une interface plein écran", async ({
    browser,
  }) => {
    const admin = await adminContext(browser);
    const alice = await createUser(browser, admin);
    const bob = await createUser(browser, admin);

    const contextA = await browser.newContext({
      baseURL: BASE_URL,
      viewport: { width: 1280, height: 800 },
    });
    const pageA = await contextA.newPage();
    await loginViaUi(pageA, alice.email, alice.password);

    // Aucune donnée de démonstration : la liste est vide au départ.
    await expect(pageA.getByText("Aucune conversation.")).toBeVisible();

    // La liste des contacts est à gauche, la discussion occupe le reste de la page.
    await pageA.getByLabel("Rechercher une personne").fill(bob.displayName);
    const result = pageA.getByRole("button", { name: new RegExp(bob.displayName) });
    await expect(result).toBeVisible();
    await result.click();
    await expect(pageA.locator(".discussions-conv")).toHaveCount(1);

    const sidebar = await pageA.locator(".discussions-sidebar").boundingBox();
    const chat = await pageA.locator(".discussions-chat").boundingBox();
    expect(sidebar).not.toBeNull();
    expect(chat).not.toBeNull();
    expect(sidebar!.x).toBeLessThan(chat!.x);
    expect(chat!.width).toBeGreaterThan(sidebar!.width);
    expect(chat!.y + chat!.height).toBeLessThanOrEqual(801);

    await pageA.getByLabel("Votre message").fill("Bonjour Camille, on se retrouve ?");
    await pageA.getByRole("button", { name: /Envoyer/ }).click();
    await pageA.getByRole("button", { name: "Modifier" }).click();
    await pageA.getByLabel("Modifier le message").fill("Bonjour Camille, on se retrouve !");
    await pageA.getByRole("button", { name: "Enregistrer" }).click();
    await expect(
      pageA.locator(".discussions-bubble", { hasText: "Bonjour Camille, on se retrouve !" }),
    ).toBeVisible();

    await pageA.getByLabel("Votre message").fill("Message à supprimer");
    await pageA.getByRole("button", { name: /Envoyer/ }).click();
    const conversationId = new URL(pageA.url()).searchParams.get("conversation");
    expect(conversationId).not.toBeNull();
    const messagesBeforeDeleteResponse = await contextA.request.get(
      `/api/conversations/${conversationId}/messages`,
    );
    const messagesBeforeDelete = (await messagesBeforeDeleteResponse.json()) as {
      messages: Array<{ id: string; text: string }>;
    };
    const messageToDelete = messagesBeforeDelete.messages.find(
      (message) => message.text === "Message à supprimer",
    );
    expect(messageToDelete).toBeDefined();

    await pageA.getByRole("button", { name: "Supprimer" }).last().click();
    await pageA.getByRole("dialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(
      pageA.locator(".discussions-bubble", { hasText: "Message à supprimer" }),
    ).toHaveCount(0);
    await expect(
      pageA.locator(".discussions-conv__copy small", { hasText: "Message à supprimer" }),
    ).toHaveCount(0);
    const messagesAfterDeleteResponse = await contextA.request.get(
      `/api/conversations/${conversationId}/messages`,
    );
    const messagesAfterDelete = (await messagesAfterDeleteResponse.json()) as {
      messages: Array<{ id: string; text: string }>;
    };
    expect(messagesAfterDelete.messages.some((message) => message.id === messageToDelete!.id)).toBe(
      false,
    );

    const contextB = await browser.newContext({ baseURL: BASE_URL });
    const pageB = await contextB.newPage();
    await loginViaUi(pageB, bob.email, bob.password);
    await expect(pageB.locator(".discussions-conv")).toHaveCount(1);
    await pageB.locator(".discussions-conv").first().dispatchEvent("click");
    await expect(
      pageB.locator(".discussions-bubble", { hasText: "Bonjour Camille, on se retrouve !" }),
    ).toBeVisible();

    await pageB.getByLabel("Votre message").fill("Oui, à 18h !");
    await pageB.getByRole("button", { name: /Envoyer/ }).click();
    await expect(pageB.locator(".discussions-bubble", { hasText: "Oui, à 18h !" })).toBeVisible();

    await pageA.reload();
    await expect(pageA.locator(".discussions-bubble", { hasText: "Oui, à 18h !" })).toBeVisible();

    await pageA.getByRole("button", { name: /Déconnexion/ }).click();
    await expect(pageA).toHaveURL(/\/connexion$/);
  });
});
