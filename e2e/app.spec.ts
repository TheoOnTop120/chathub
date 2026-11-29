import { test, expect } from "@playwright/test";

test("home loads chat", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "ChatHub" })).toBeVisible();
});

test("navigation to settings", async ({ page }) => {
  await page.goto("/parametres");
  await expect(page.getByRole("heading", { name: "Paramètres" })).toBeVisible();
});
