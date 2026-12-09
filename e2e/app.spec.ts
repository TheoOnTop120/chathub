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
    displayName: `Compte ${token.slice(-6)}`,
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

async function createUser(context: BrowserContext) {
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
  return { ...account, id: data.user.id, temporaryPassword: data.temporaryPassword };
}

async function loginViaApi(page: Page, email: string, password: string) {
  const response = await page.request.post("/api/auth/login", { data: { email, password } });
  expect(response.ok()).toBeTruthy();
}

async function activateAccount(
  context: BrowserContext,
  email: string,
  temporaryPassword: string,
  finalPassword: string,
) {
  const login = await context.request.post("/api/auth/login", {
    data: { email, password: temporaryPassword },
  });
  expect(login.ok()).toBeTruthy();
  const change = await context.request.post("/api/auth/change-password", {
    data: { currentPassword: temporaryPassword, newPassword: finalPassword },
  });
  expect(change.ok()).toBeTruthy();
}

test.describe("navigation et structure accessible", () => {
  test("l'accueil possède un h1, un titre et un formulaire de connexion", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Les conversations");
    await expect(page).toHaveTitle("Accueil — ChatHub");
    await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
    await expect(page.getByLabel("Mot de passe")).toBeVisible();
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
  });

  test("la page légale regroupe les deux contenus avec des ancres", async ({ page }) => {
    await page.goto("/legal");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Mentions légales");
    await expect(page.locator("#mentions-legales")).toBeVisible();
    await expect(page.locator("#confidentialite")).toBeVisible();
    await expect(page).toHaveTitle("Informations légales — ChatHub");
  });

  test("les anciennes routes redirigent vers l'accueil", async ({ page }) => {
    for (const path of ["/discussions", "/connexion", "/inscription", "/dashboard", "/profil"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/$/);
    }
  });

  test("un lien d'évitement est présent et focusable", async ({ page }) => {
    await page.goto("/");
    const skip = page.getByRole("link", { name: "Aller au contenu" });
    await expect(skip).toBeVisible();
    await skip.focus();
    await expect(skip).toBeFocused();
  });

  test("l'app protège les visiteurs non connectés", async ({ page }) => {
    await page.goto("/app");
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe("comptes créés par l'administrateur", () => {
  test("la connexion mène à l'espace et impose le changement du mot de passe", async ({
    page,
    browser,
  }) => {
    const admin = await adminContext(browser);
    const account = await createUser(admin);
    try {
      await page.goto("/");
      await page.getByLabel("Adresse e-mail").fill(account.email);
      await page.getByLabel("Mot de passe").fill(account.temporaryPassword);
      await page.getByRole("button", { name: "Se connecter" }).click();

      await expect(page).toHaveURL(/\/app$/);
      await expect(
        page.getByRole("heading", { name: `Bonjour, ${account.displayName}` }),
      ).toBeVisible();
      const dialog = page.getByRole("dialog", { name: "Choisissez votre mot de passe" });
      await expect(dialog).toBeVisible();

      await dialog.getByLabel("Mot de passe temporaire").fill(account.temporaryPassword);
      await dialog.getByLabel("Nouveau mot de passe").fill(account.password);
      await dialog.getByRole("button", { name: "Enregistrer mon mot de passe" }).click();
      await expect(dialog).toBeHidden();

      await page.reload();
      await expect(page).toHaveURL(/\/app$/);
      await expect(dialog).toBeHidden();

      await page.getByRole("button", { name: "Déconnexion" }).click();
      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
    } finally {
      await admin.close();
    }
  });

  test("un mot de passe temporaire réinitialisé invalide l'ancien accès", async ({ browser }) => {
    const admin = await adminContext(browser);
    const account = await createUser(admin);
    try {
      const reset = await admin.request.post(`/api/admin/users/${account.id}/reset-password`);
      const { temporaryPassword } = (await reset.json()) as { temporaryPassword: string };
      expect(reset.ok()).toBeTruthy();

      const oldLogin = await admin.request.post("/api/auth/login", {
        data: { email: account.email, password: account.temporaryPassword },
      });
      expect(oldLogin.status()).toBe(401);
      const newLogin = await admin.request.post("/api/auth/login", {
        data: { email: account.email, password: temporaryPassword },
      });
      expect(newLogin.ok()).toBeTruthy();
    } finally {
      await admin.close();
    }
  });
});

test.describe("panneau d'administration", () => {
  test("l'administrateur crée, promeut, désactive puis supprime un compte", async ({
    page,
    browser,
  }) => {
    const admin = await adminContext(browser);
    const account = makeAccount();
    try {
      await page.goto("/");
      await page.getByLabel("Adresse e-mail").fill(ADMIN.email);
      await page.getByLabel("Mot de passe").fill(ADMIN.password);
      await page.getByRole("button", { name: "Se connecter" }).click();
      await expect(page).toHaveURL(/\/app$/);

      await page.getByRole("link", { name: "Administration" }).click();
      await expect(page).toHaveURL(/\/admin$/);
      await expect(page.getByRole("heading", { name: "Administration" })).toBeVisible();
      await expect(page.getByText("COMPTES", { exact: true })).toBeVisible();

      await page.getByRole("button", { name: /Comptes/ }).click();
      await page.getByLabel("Nom affiché").fill(account.displayName);
      await page.getByLabel("Identifiant").fill(account.username);
      await page.getByLabel("Adresse e-mail").fill(account.email);
      await page.getByRole("button", { name: "Créer le compte" }).click();

      const credential = page.getByLabel("Mot de passe temporaire");
      await expect(credential).toBeVisible();
      await expect(credential.locator("code")).not.toBeEmpty();

      const row = page.locator(".admin-list li").filter({ hasText: account.email });
      await expect(row).toBeVisible();
      await row.getByRole("button", { name: "Promouvoir" }).click();
      await expect(row.locator(".admin-tag--admin")).toBeVisible();
      await row.getByRole("button", { name: "Désactiver" }).click();
      await expect(row.getByText("Inactif")).toBeVisible();
      await row.getByRole("button", { name: "Activer" }).click();
      await expect(row.getByText("Inactif")).toBeHidden();

      await row.getByRole("button", { name: "Supprimer" }).click();
      await page
        .getByRole("dialog", { name: "Confirmer la suppression" })
        .getByRole("button", { name: "Supprimer" })
        .click();
      await expect(row).toBeHidden();
    } finally {
      await admin.close();
    }
  });

  test("un utilisateur promu ne peut pas ouvrir le panneau admin", async ({ browser }) => {
    const admin = await adminContext(browser);
    const account = await createUser(admin);
    try {
      await admin.request.patch(`/api/admin/users/${account.id}`, { data: { role: "admin" } });
      const user = await browser.newContext({ baseURL: BASE_URL });
      await activateAccount(user, account.email, account.temporaryPassword, account.password);
      await user.request.post("/api/auth/login", {
        data: { email: account.email, password: account.password },
      });
      const response = await user.request.get("/api/admin/summary");
      expect(response.status()).toBe(403);
      await user.close();
    } finally {
      await admin.close();
    }
  });
});

test.describe("messagerie privée", () => {
  test("deux comptes échangent un message persistant", async ({ browser }) => {
    const admin = await adminContext(browser);
    const alice = await createUser(admin);
    const bob = await createUser(admin);
    try {
      const aliceContext = await browser.newContext({ baseURL: BASE_URL });
      const bobContext = await browser.newContext({ baseURL: BASE_URL });
      await activateAccount(aliceContext, alice.email, alice.temporaryPassword, alice.password);
      await activateAccount(bobContext, bob.email, bob.temporaryPassword, bob.password);

      const alicePage = await aliceContext.newPage();
      await loginViaApi(alicePage, alice.email, alice.password);
      await alicePage.goto("/app");
      await alicePage.getByLabel("Rechercher un pseudo ou un nom").fill(bob.username);
      await alicePage.getByRole("button", { name: "Chercher" }).click();
      const results = alicePage.getByRole("list", { name: "Résultats de recherche" });
      await expect(results.getByText(bob.displayName)).toBeVisible();
      await results.getByRole("button", { name: "Écrire" }).click();

      const message = `Message privé ${Date.now()}`;
      await alicePage.getByLabel("Votre message").fill(message);
      await alicePage.getByRole("button", { name: "Envoyer" }).click();
      await expect(alicePage.locator(".dashboard-message").getByText(message)).toBeVisible();

      const bobPage = await bobContext.newPage();
      await loginViaApi(bobPage, bob.email, bob.password);
      await bobPage.goto("/app");
      await expect(bobPage.locator(".dashboard-message").getByText(message)).toBeVisible();

      await aliceContext.close();
      await bobContext.close();
    } finally {
      await admin.close();
    }
  });

  test("l'administrateur peut lire et supprimer une conversation", async ({ browser }) => {
    const admin = await adminContext(browser);
    const alice = await createUser(admin);
    const bob = await createUser(admin);
    try {
      const aliceContext = await browser.newContext({ baseURL: BASE_URL });
      await activateAccount(aliceContext, alice.email, alice.temporaryPassword, alice.password);
      const alicePage = await aliceContext.newPage();
      await loginViaApi(alicePage, alice.email, alice.password);
      await alicePage.goto("/app");
      await alicePage.getByLabel("Rechercher un pseudo ou un nom").fill(bob.username);
      await alicePage.getByRole("button", { name: "Chercher" }).click();
      const results = alicePage.getByRole("list", { name: "Résultats de recherche" });
      await results.getByRole("button", { name: "Écrire" }).click();
      const message = `À modérer ${Date.now()}`;
      await alicePage.getByLabel("Votre message").fill(message);
      await alicePage.getByRole("button", { name: "Envoyer" }).click();
      await expect(alicePage.locator(".dashboard-message").getByText(message)).toBeVisible();

      const page = await admin.newPage();
      await page.goto("/app");
      await page.getByRole("link", { name: "Administration" }).click();
      await page.getByRole("button", { name: /Conversations/ }).click();
      const row = page.locator(".admin-list li").filter({ hasText: alice.displayName });
      await row.getByRole("button", { name: /messages/i }).click();
      await expect(page.locator(".admin-messages").getByText(message)).toBeVisible();

      await page.locator(".admin-messages").getByRole("button", { name: "Supprimer" }).click();
      await page
        .getByRole("dialog", { name: "Confirmer la suppression" })
        .getByRole("button", { name: "Supprimer" })
        .click();
      await expect(page.locator(".admin-messages").getByText(message)).toBeHidden();

      await aliceContext.close();
    } finally {
      await admin.close();
    }
  });
});

test.describe("mobile", () => {
  test("connexion et espace sans débordement", async ({ page, browser }) => {
    const admin = await adminContext(browser);
    const account = await createUser(admin);
    try {
      await page.goto("/");
      await page.getByLabel("Adresse e-mail").fill(account.email);
      await page.getByLabel("Mot de passe").fill(account.temporaryPassword);
      await page.getByRole("button", { name: "Se connecter" }).click();
      await expect(page).toHaveURL(/\/app$/);
      await page
        .getByRole("dialog", { name: "Choisissez votre mot de passe" })
        .getByLabel("Nouveau mot de passe")
        .fill(account.password);
      await page
        .getByRole("dialog", { name: "Choisissez votre mot de passe" })
        .getByLabel("Mot de passe temporaire")
        .fill(account.temporaryPassword);
      await page.getByRole("button", { name: "Enregistrer mon mot de passe" }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    } finally {
      await admin.close();
    }
  });
});
