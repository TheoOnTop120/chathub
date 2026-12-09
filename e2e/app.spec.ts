import { expect, test, type Locator, type Page } from "@playwright/test";

/** Identifiant unique par test : évite les collisions entre projets et relances. */
function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function visit(page: Page, path: string): Promise<void> {
  await page.goto(path === "/" ? "/discussions" : path);
  await expect(page.locator("main")).toBeVisible();
}

function conversationList(page: Page): Locator {
  return page.getByRole("complementary", { name: "Liste des conversations" });
}

/** Sur mobile, la liste est masquée quand le chat est ouvert. */
async function ensureListVisible(page: Page): Promise<void> {
  const back = page.getByRole("button", { name: "Retour à la liste" });
  if (await back.isVisible()) {
    await back.click();
    await expect(conversationList(page)).toBeVisible();
  }
}

async function selectConversation(page: Page, name: string): Promise<void> {
  await ensureListVisible(page);
  await conversationList(page)
    .getByRole("button", { name: new RegExp(`^${escapeRegExp(name)}`) })
    .click();
  await expect(page.getByRole("region", { name: `Conversation avec ${name}` })).toBeVisible();
}

function bubble(page: Page, text: string): Locator {
  // Cibler le paragraphe exact évite de confondre un message avec une citation qui le reprend.
  return page.locator(".chat-bubble").filter({
    has: page.locator("p", { hasText: new RegExp(`^${escapeRegExp(text)}$`) }),
  });
}

async function sendMessage(page: Page, text: string): Promise<void> {
  await page.getByRole("textbox", { name: "Message" }).fill(text);
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(bubble(page, text)).toBeVisible();
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
}

async function openMessageActions(page: Page, text: string): Promise<Locator> {
  const target = bubble(page, text);
  await target.getByRole("button", { name: "Actions du message" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  return target;
}

async function openConversationActions(page: Page, name: string): Promise<Locator> {
  await ensureListVisible(page);
  const item = page.locator(".conv-item-wrap").filter({ hasText: name });
  await item.getByRole("button", { name: `Actions pour ${name}` }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  return item;
}

test.describe("navigation et structure accessible", () => {
  const routes = [
    { path: "/", heading: "Les conversations", title: "Accueil" },
    { path: "/inscription", heading: "Créer votre compte", title: "Créer un compte" },
    { path: "/connexion", heading: "Content de vous revoir", title: "Connexion" },
    { path: "/discussions", heading: "Discussions", title: "Discussions" },
    { path: "/contacts", heading: "Contacts", title: "Contacts" },
    { path: "/groupes", heading: "Groupes", title: "Groupes" },
    { path: "/notifications", heading: "Notifications", title: "Notifications" },
    { path: "/profil", heading: "Profil", title: "Profil" },
    { path: "/parametres", heading: "Paramètres", title: "Paramètres" },
    { path: "/route-inexistante", heading: "Page introuvable", title: "Page introuvable" },
  ];

  for (const { path, heading, title } of routes) {
    test(`${path} possède un h1 et un titre de page`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("main h1")).toHaveCount(1);
      const actualHeading = (await page.locator("main h1").innerText()).trim();
      expect(actualHeading.toLowerCase()).toContain(heading.toLowerCase());
      await expect.poll(() => page.title()).toContain(title);
      await expect.poll(() => page.title()).toContain("ChatHub");
    });
  }

  test("la route /discussions ouvre la messagerie", async ({ page }) => {
    await page.goto("/discussions");
    await expect(page).toHaveURL(/\/discussions$/);
    await expect(conversationList(page)).toBeVisible();
  });

  test("la page d'accueil mène aux discussions", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Les conversations");
    await page.getByRole("link", { name: "Créer mon compte" }).click();
    await expect(page).toHaveURL(/\/inscription$/);
  });

  test("le dashboard protège les comptes non connectés", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/connexion$/);
    await expect(page.getByRole("heading", { name: "Content de vous revoir" })).toBeVisible();
  });

  test("un lien d'évitement vers le contenu est présent et focusable", async ({ page }) => {
    await visit(page, "/");
    const skipLink = page.getByRole("link", { name: /all(?:er|ons) (?:au|à) contenu/i });
    await expect(skipLink).toHaveCount(1);
    await expect(skipLink).toHaveAttribute("href", /^#/);
    await page.keyboard.press("Tab");
    await expect(skipLink).toBeFocused();
  });

  test("la page discussions affiche la liste et le panneau de conversation", async ({ page }) => {
    await visit(page, "/");
    await expect(conversationList(page)).toBeVisible();
    // Sur mobile le panneau de chat n'apparaît qu'après sélection d'une conversation.
    if (test.info().project.name === "mobile") {
      await selectConversation(page, "Alice Martin");
    }
    await expect(page.getByRole("region", { name: /Conversation avec/ })).toBeVisible();
  });
});

test.describe("comptes et dashboard API", () => {
  function makeAccount() {
    const token = `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
    const username = `u${token}`.slice(0, 20);
    return {
      username,
      displayName: `Compte ${token.slice(-6)}`,
      email: `${token}@example.test`,
      password: "Une phrase secrète assez longue 2026",
    };
  }

  async function register(page: Page, account: ReturnType<typeof makeAccount>) {
    await page.goto("/inscription");
    await page.getByLabel("Nom affiché").fill(account.displayName);
    await page.getByLabel("Identifiant").fill(account.username);
    await page.getByLabel("Adresse e-mail").fill(account.email);
    await page.getByLabel("Mot de passe").fill(account.password);
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: `Bonjour, ${account.displayName}` }),
    ).toBeVisible();
  }

  async function login(page: Page, account: ReturnType<typeof makeAccount>) {
    await page.goto("/connexion");
    await page.getByLabel("Adresse e-mail").fill(account.email);
    await page.getByLabel("Mot de passe").fill(account.password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(
      page.getByRole("heading", { name: `Bonjour, ${account.displayName}` }),
    ).toBeVisible();
  }

  test("un compte peut être créé, déconnecté puis reconnecté", async ({ page }) => {
    const account = makeAccount();
    await register(page, account);
    await expect(page.getByText(`@${account.username} · ${account.email}`)).toBeVisible();

    await page.getByRole("button", { name: "Déconnexion" }).click();
    await expect(page).toHaveURL(/\/$/);
    await login(page, account);
  });

  test("deux comptes peuvent échanger un message privé persistant", async ({ page }) => {
    const alice = makeAccount();
    const bob = makeAccount();
    const message = `Message privé ${Date.now()}`;

    await register(page, alice);
    await page.getByRole("button", { name: "Déconnexion" }).click();
    await register(page, bob);
    await page.getByLabel("Rechercher un pseudo ou un nom").fill(alice.username);
    await page.getByRole("button", { name: "Chercher" }).click();
    const results = page.getByRole("list", { name: "Résultats de recherche" });
    await expect(results.getByText(alice.displayName)).toBeVisible();
    await results.getByRole("button", { name: "Écrire" }).click();
    await page.getByLabel("Votre message").fill(message);
    await page.getByRole("button", { name: "Envoyer" }).click();
    await expect(page.locator(".dashboard-message").getByText(message)).toBeVisible();

    await page.getByRole("button", { name: "Déconnexion" }).click();
    await login(page, alice);
    await expect(page.locator(".dashboard-message").getByText(message)).toBeVisible();
  });
});

test.describe("discussions", () => {
  test("la recherche filtre par nom et par dernier message", async ({ page }) => {
    await visit(page, "/");
    const search = page.getByRole("searchbox", { name: "Rechercher une conversation" });
    await search.fill("Marc");
    await expect(page.locator(".conv-item", { hasText: "Marc Dubois" })).toBeVisible();
    await expect(page.locator(".conv-item", { hasText: "Alice Martin" })).toHaveCount(0);

    const token = uid("recherche");
    await search.fill("");
    await selectConversation(page, "Alice Martin");
    await sendMessage(page, `Message ${token}`);
    await ensureListVisible(page);
    await search.fill(token);
    await expect(page.locator(".conv-item", { hasText: "Alice Martin" })).toBeVisible();
    await expect(page.locator(".conv-item", { hasText: "Marc Dubois" })).toHaveCount(0);
  });

  test("un message envoyé est visible et conservé après rechargement", async ({ page }) => {
    const text = `Message E2E ${uid("envoi")}`;
    await visit(page, "/");
    await selectConversation(page, "Alice Martin");
    await sendMessage(page, text);
    await expect(bubble(page, text)).toContainText(text);

    await page.reload();
    await selectConversation(page, "Alice Martin");
    await expect(bubble(page, text)).toBeVisible();
  });

  test("les séparateurs de jour reflètent des horodatages relatifs", async ({ page }) => {
    await visit(page, "/");
    await selectConversation(page, "Alice Martin");
    await expect(page.getByRole("separator").filter({ hasText: "Aujourd'hui" })).toBeVisible();
    await selectConversation(page, "Support ChatHub");
    await expect(page.getByRole("separator").filter({ hasText: "Hier" })).toBeVisible();
  });

  test("réaction, réponse, édition et suppression avec confirmation", async ({ page }) => {
    const token = uid("cycle");
    const original = `Cycle ${token}`;
    const edited = `Modifié ${token}`;
    const reply = `Réponse ${token}`;

    await visit(page, "/");
    await selectConversation(page, "Alice Martin");
    await sendMessage(page, original);

    await openMessageActions(page, original);
    const emojiButton = page.locator(".msg-menu__emoji").first();
    expect((await emojiButton.getAttribute("aria-label"))?.trim()).toBeTruthy();
    await emojiButton.click();
    await expect(bubble(page, original).locator(".reaction-chip")).toHaveCount(1);

    await openMessageActions(page, original);
    await page.getByRole("menuitem", { name: "Répondre" }).click();
    await expect(page.getByText("Réponse à")).toBeVisible();
    await sendMessage(page, reply);
    await expect(
      bubble(page, reply).locator('[aria-label="Message cité"]').filter({ hasText: original }),
    ).toBeVisible();

    await openMessageActions(page, original);
    await page.getByRole("menuitem", { name: "Modifier" }).click();
    const editInput = page.getByRole("textbox", { name: "Modifier le message" });
    await editInput.fill(edited);
    await editInput.press("Enter");
    await expect(bubble(page, edited)).toBeVisible();

    await openMessageActions(page, edited);
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Supprimer" }).click();
    await expect(bubble(page, edited)).toHaveCount(0);

    await page.reload();
    await selectConversation(page, "Alice Martin");
    await expect(bubble(page, edited)).toHaveCount(0);
  });

  test("le dialogue de suppression de message se ferme avec Échap et rend le focus", async ({
    page,
  }) => {
    const text = `Focus message ${uid("focus")}`;
    await visit(page, "/");
    await selectConversation(page, "Alice Martin");
    await sendMessage(page, text);

    const trigger = bubble(page, text).getByRole("button", { name: "Actions du message" });
    await trigger.click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(bubble(page, text)).toBeVisible();
    await expect(trigger).toBeFocused();
  });

  test("la suppression de conversation demande confirmation et Echap annule", async ({ page }) => {
    const name = "Marc Dubois";
    await visit(page, "/");
    const item = page.locator(".conv-item-wrap").filter({ hasText: name });
    const trigger = item.getByRole("button", { name: `Actions pour ${name}` });

    await trigger.click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(item).toBeVisible();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await page.getByRole("menuitem", { name: "Supprimer" }).click();
    await dialog.getByRole("button", { name: "Supprimer" }).click();
    await expect(item).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".conv-item-wrap").filter({ hasText: name })).toHaveCount(0);
  });

  test("épingler et archiver une conversation persistent après rechargement", async ({ page }) => {
    const name = "Marc Dubois";
    await visit(page, "/");
    await openConversationActions(page, name);
    await page.getByRole("menuitem", { name: "Épingler" }).click();
    await expect(page.locator(".conv-item-wrap").filter({ hasText: name })).toHaveClass(/pinned/);

    await page.reload();
    await expect(page.locator(".conv-item-wrap").filter({ hasText: name })).toHaveClass(/pinned/);

    await openConversationActions(page, name);
    await page.getByRole("menuitem", { name: "Archiver" }).click();
    await expect(
      page.locator(".conv-list__items > .conv-item-wrap").filter({ hasText: name }),
    ).toHaveCount(0);

    const archivedToggle = page.getByRole("button", { name: /Archivées/ });
    await expect(archivedToggle).toBeVisible();
    await archivedToggle.click();
    await expect(
      page.locator(".conv-list__archived-items .conv-item-wrap").filter({ hasText: name }),
    ).toBeVisible();

    await page.reload();
    await expect(page.getByRole("button", { name: /Archivées/ })).toBeVisible();
  });

  test("les boutons avec emoji exposent un libellé accessible", async ({ page }) => {
    const text = `Accessibilité ${uid("a11y")}`;
    await visit(page, "/");
    await selectConversation(page, "Alice Martin");
    await sendMessage(page, text);
    await openMessageActions(page, text);

    const emojiButtons = page.locator(".msg-menu__emoji");
    const count = await emojiButtons.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) {
      const label = (await emojiButtons.nth(index).getAttribute("aria-label"))?.trim();
      expect(label, `bouton de réaction n°${index + 1}`).toBeTruthy();
    }
  });
});

test.describe("apparence", () => {
  test("le thème sombre est permanent et sans sélecteur", async ({ page }) => {
    await visit(page, "/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Changer de thème" })).toHaveCount(0);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });
});

test.describe("paramètres et réinitialisation", () => {
  test("les préférences d'interface sont conservées après rechargement", async ({ page }) => {
    await visit(page, "/parametres");
    const compact = page.getByRole("switch", { name: "Mode compact" });
    await expect(compact).toHaveAttribute("aria-checked", "false");
    await compact.click();
    await expect(compact).toHaveAttribute("aria-checked", "true");

    const sounds = page.getByRole("switch", { name: "Sons" });
    await sounds.click();
    await expect(sounds).toHaveAttribute("aria-checked", "true");

    await page.reload();
    await expect(page.getByRole("switch", { name: "Mode compact" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(page.getByRole("switch", { name: "Sons" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  test("la réinitialisation demande confirmation, Echap annule, puis on confirme", async ({
    page,
  }) => {
    const text = `Avant reset ${uid("reset")}`;
    await visit(page, "/");
    await selectConversation(page, "Alice Martin");
    await sendMessage(page, text);

    await visit(page, "/parametres");
    const resetButton = page.getByRole("button", {
      name: /Réinitialiser les données de démonstration/,
    });
    await resetButton.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(resetButton).toBeFocused();
    await visit(page, "/");
    await selectConversation(page, "Alice Martin");
    await expect(bubble(page, text)).toBeVisible();

    await visit(page, "/parametres");
    await resetButton.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /Confirmer|Réinitialiser/ }).click();
    await expect(dialog).toBeHidden();

    await visit(page, "/");
    await selectConversation(page, "Alice Martin");
    await expect(bubble(page, text)).toHaveCount(0);
  });
});

test.describe("profil", () => {
  test("le profil est modifiable et persisté après rechargement", async ({ page }) => {
    const name = `E2E ${uid("profil")}`;
    const username = `e2e_${Date.now().toString(36)}`;

    await visit(page, "/profil");
    await page.getByRole("button", { name: "Modifier le profil" }).click();
    const dialog = page.getByRole("dialog", { name: "Modifier le profil" });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel("Nom d'affichage").fill(name);
    await dialog.getByLabel("Nom d'utilisateur").fill(username);
    await dialog.getByLabel("Biographie").fill("Biographie de test E2E");
    await dialog.getByLabel("Statut de disponibilité").selectOption("away");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(name)).toBeVisible();
    await page.reload();
    await expect(page.getByText(name)).toBeVisible();
    await expect(page.getByText(`@${username}`)).toBeVisible();
  });

  test("un nom d'utilisateur invalide est refusé", async ({ page }) => {
    await visit(page, "/profil");
    await page.getByRole("button", { name: "Modifier le profil" }).click();
    const dialog = page.getByRole("dialog", { name: "Modifier le profil" });
    await dialog.getByLabel("Nom d'utilisateur").fill("a!");
    await dialog.getByRole("button", { name: "Enregistrer" }).click();

    await expect(dialog.getByText(/3 à 20 caractères/)).toBeVisible();
    await expect(dialog).toBeVisible();
  });
});

test.describe("contacts, groupes et notifications", () => {
  test("la recherche de contacts démarre une conversation persistée", async ({ page }) => {
    const text = `Salut Nina ${uid("contact")}`;
    await visit(page, "/contacts");
    const search = page.getByRole("searchbox", { name: "Rechercher un contact" });
    await search.fill("nina");
    await expect(page.locator(".contact-item", { hasText: "Nina" })).toBeVisible();
    await expect(page.locator(".contact-item", { hasText: "Alice Martin" })).toHaveCount(0);

    await page.locator(".contact-item", { hasText: "Nina" }).click();
    await page.getByRole("button", { name: "Démarrer une conversation" }).click();
    await expect(page).toHaveURL(/\/discussions$/);
    await expect(page.getByRole("region", { name: "Conversation avec Nina" })).toBeVisible();
    await sendMessage(page, text);

    await page.reload();
    await selectConversation(page, "Nina");
    await expect(bubble(page, text)).toBeVisible();
  });

  test("un groupe créé est conservé après rechargement", async ({ page }) => {
    const name = `Groupe E2E ${uid("groupe")}`;
    await visit(page, "/groupes");
    await page.getByRole("button", { name: "Nouveau groupe" }).click();
    await page.getByRole("textbox", { name: "Nom du groupe" }).fill(name);
    await page.getByRole("textbox", { name: "Description" }).fill("Groupe de test E2E");
    await page.getByRole("button", { name: "Créer" }).click();
    await expect(page.locator(".group-item", { hasText: name })).toBeVisible();

    await page.reload();
    await expect(page.locator(".group-item", { hasText: name })).toBeVisible();
  });

  test("les notifications marquées comme lues et effacées persistent", async ({ page }) => {
    await visit(page, "/notifications");
    await page.getByRole("button", { name: "Tout marquer comme lu" }).click();
    await expect(page.getByText("Aucune notification non lue")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Aucune notification non lue")).toBeVisible();

    await page.getByRole("button", { name: "Tout effacer" }).click();
    await expect(
      page.locator(".conv-list__empty-title", { hasText: "Aucune notification" }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.locator(".conv-list__empty-title", { hasText: "Aucune notification" }),
    ).toBeVisible();
  });

  test("le badge du header reflète les notifications non lues", async ({ page }) => {
    await visit(page, "/");
    const badge = page.getByText(/\d+ notifications? non lues?/);
    await expect(badge).toBeVisible();

    await visit(page, "/notifications");
    await page.getByRole("button", { name: "Tout marquer comme lu" }).click();
    await visit(page, "/");
    await expect(badge).toHaveCount(0);
  });
});

test.describe("parcours mobile critique", () => {
  test("sélectionner une conversation ouvre le chat et permet d'envoyer sans débordement", async ({
    page,
  }) => {
    const isMobile = test.info().project.name === "mobile";
    const widths = isMobile ? [320, 375] : [320, 375, 768];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 812 });
      await visit(page, "/");
      await expect(conversationList(page)).toBeVisible();
      await expectNoHorizontalOverflow(page);

      if (isMobile) {
        await expect(page.locator(".app")).not.toHaveClass(/has-conversation/);
      }

      await selectConversation(page, "Alice Martin");
      if (isMobile) {
        await expect(page.locator(".app")).toHaveClass(/has-conversation/);
      }
      await expect(
        page.getByRole("region", { name: "Conversation avec Alice Martin" }),
      ).toBeVisible();
      await sendMessage(page, `Mobile ${width} ${uid("mobile")}`);
      await expectNoHorizontalOverflow(page);

      if (isMobile) {
        await page.getByRole("button", { name: "Retour à la liste" }).click();
        await expect(conversationList(page)).toBeVisible();
        await expectNoHorizontalOverflow(page);
      }
    }
  });
});

test.describe("informations légales", () => {
  test("les mentions légales affichent l'éditeur et l'hébergeur", async ({ page }) => {
    await visit(page, "/mentions-legales");
    await expect(page.getByRole("heading", { level: 1, name: "Mentions légales" })).toBeVisible();
    const editor = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Éditeur du site" }) });
    await expect(editor).toContainText("Théo Liégeois");
    await expect(page.getByRole("link", { name: "theo78303@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:theo78303@gmail.com",
    );
    await expect(page.getByText(/province du Luxembourg/)).toBeVisible();
  });

  test("la confidentialité décrit le stockage local et le contact", async ({ page }) => {
    await visit(page, "/confidentialite");
    await expect(page.getByRole("heading", { level: 1, name: "Confidentialité" })).toBeVisible();
    await expect(page.getByText(/stockage local/i)).toBeVisible();
    await expect(page.getByRole("link", { name: "theo78303@gmail.com" })).toBeVisible();
  });
});
