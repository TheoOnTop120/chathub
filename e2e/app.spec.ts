import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:5173";
const ADMIN = {
  email: "admin@chathub.test",
  password: "mot-de-passe-admin-de-test-2026",
};

function makeAccount() {
  const token = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  return {
    username: `u${token}`.slice(0, 20),
    displayName: `Camille ${token.slice(-6)}`,
    email: `${token}@example.test`,
    password: `Mot-de-passe-${token}-2026`,
  };
}

async function adminContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ baseURL: BASE_URL });
  const response = await context.request.post("/api/auth/login", { data: ADMIN });
  expect(response.ok()).toBeTruthy();
  return context;
}

async function createUser(browser: Browser, context: BrowserContext) {
  const account = makeAccount();
  const response = await context.request.post("/api/admin/users", {
    data: {
      email: account.email,
      username: account.username,
      displayName: account.displayName,
    },
  });
  expect(response.status()).toBe(201);
  const data = (await response.json()) as { user: { id: string }; temporaryPassword: string };

  // Activer le compte dans un contexte séparé pour ne pas écraser le cookie admin.
  const activation = await browser.newContext({ baseURL: BASE_URL });
  const login = await activation.request.post("/api/auth/login", {
    data: { email: account.email, password: data.temporaryPassword },
  });
  expect(login.ok()).toBeTruthy();
  const change = await activation.request.post("/api/auth/change-password", {
    data: { currentPassword: data.temporaryPassword, newPassword: account.password },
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
  test("affiche le titre, le h1 et un aperçu", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Accueil — ChatHub");
    await expect(page.locator("h1")).toContainText("Les conversations");
    await expect(page.getByLabel("Aperçu de l'interface ChatHub")).toBeVisible();
  });

  test("propose un lien d'évitement accessible", async ({ page }) => {
    await page.goto("/");
    const skip = page.getByRole("link", { name: "Aller au contenu" });
    await expect(skip).toBeVisible();
    await skip.focus();
    await expect(skip).toBeFocused();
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
    await expect(
      pageA.locator(".discussions-bubble", { hasText: "Bonjour Camille, on se retrouve ?" }),
    ).toBeVisible();

    const contextB = await browser.newContext({ baseURL: BASE_URL });
    const pageB = await contextB.newPage();
    await loginViaUi(pageB, bob.email, bob.password);
    await expect(pageB.locator(".discussions-conv")).toHaveCount(1);
    await pageB.locator(".discussions-conv").first().dispatchEvent("click");
    await expect(
      pageB.locator(".discussions-bubble", { hasText: "Bonjour Camille, on se retrouve ?" }),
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
