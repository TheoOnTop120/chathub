import { expect, test } from "@playwright/test";

test.describe("accueil", () => {
  test("affiche le titre, le h1 et un aperçu de l'interface", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Accueil — ChatHub");
    await expect(page.locator("h1")).toContainText("Les conversations");
    await expect(page.getByLabel("Aperçu de l'interface ChatHub")).toBeVisible();
  });

  test("propose un lien d'évitement accessible au clavier", async ({ page }) => {
    await page.goto("/");
    const skip = page.getByRole("link", { name: "Aller au contenu" });
    await expect(skip).toBeVisible();
    await skip.focus();
    await expect(skip).toBeFocused();
  });

  test("ouvre l'espace de démonstration", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Ouvrir les discussions/ }).click();
    await expect(page).toHaveURL(/\/discussions$/);
    await expect(page.locator("h1")).toHaveText("Discussions");
  });
});

test.describe("espace de démonstration", () => {
  for (const [path, title] of [
    ["/discussions", "Discussions"],
    ["/contacts", "Contacts"],
    ["/groupes", "Groupes"],
    ["/notifications", "Notifications"],
    ["/profil", "Profil"],
    ["/parametres", "Paramètres"],
  ]) {
    test(`${path} s'affiche sans erreur`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("h1").first()).toHaveText(title);
      await expect(page.getByText("Quelque chose s'est mal passé")).toHaveCount(0);
    });
  }

  test("une route inconnue affiche la page 404", async ({ page }) => {
    await page.goto("/route-inexistante");
    await expect(page.locator("h1")).toHaveText("Page introuvable");
  });
});

test.describe("informations légales", () => {
  test("les mentions légales et la confidentialité sont consultables", async ({ page }) => {
    await page.goto("/mentions-legales");
    await expect(page.locator("h1")).toHaveText("Mentions légales");
    await expect(page.locator("#mentions-legales")).toBeVisible();
    await expect(page.locator("#confidentialite")).toBeVisible();

    await page.goto("/confidentialite");
    await expect(page.locator("h1")).toHaveText("Confidentialité");
  });
});

test.describe("mise en page", () => {
  test("pas de débordement horizontal sur mobile", async ({ page }) => {
    for (const path of ["/", "/discussions", "/mentions-legales"]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `débordement sur ${path}`).toBeFalsy();
    }
  });
});
