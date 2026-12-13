import { afterEach, describe, it, expect, vi } from "vitest";
import {
  type StoredState,
  STORAGE_KEY,
  STORAGE_VERSION,
  clearStoredState,
  loadStoredState,
  saveStoredState,
} from "./storage";
import { dataService } from "../services/dataService";
import { defaultPreferences } from "../data/preferences";
import { defaultProfile } from "../data/profile";

function makeState(): StoredState {
  return {
    version: STORAGE_VERSION,
    conversations: [],
    messages: {},
    profile: defaultProfile,
    preferences: defaultPreferences,
    notifications: [],
  };
}

describe("storage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns null when empty", () => {
    expect(loadStoredState()).toBeNull();
  });

  it("round-trips valid state", () => {
    saveStoredState({
      version: STORAGE_VERSION,
      conversations: [],
      messages: {},
      profile: {
        displayName: "Test",
        username: "test",
        bio: "bio",
        status: "online",
        avatarDataUrl: null,
      },
      preferences: {
        notifications: { messages: true, groups: true, sounds: false, previews: true },
        ui: { compact: false, animations: true, showPreviews: true },
      },
      notifications: [],
    });
    const loaded = loadStoredState();
    expect(loaded?.profile.displayName).toBe("Test");
    expect(loaded?.version).toBe(STORAGE_VERSION);
  });

  it("falls back on invalid JSON", () => {
    localStorage.setItem(STORAGE_KEY, "{not json");
    expect(loadStoredState()).toBeNull();
  });

  it("ignores state written by a newer version", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION + 1 }));
    expect(loadStoredState()).toBeNull();
  });

  it("migrates legacy (unversioned) state and applies defaults", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        conversations: [{ id: "c1" }],
        messages: { c1: [{ id: "m1", conversationId: "c1", text: "Salut" }] },
      }),
    );
    const loaded = loadStoredState();
    expect(loaded?.version).toBe(STORAGE_VERSION);
    expect(loaded?.conversations[0]).toMatchObject({
      id: "c1",
      name: "Conversation",
      unreadCount: 0,
      pinned: false,
      archived: false,
    });
    expect(loaded?.messages.c1[0]).toMatchObject({
      id: "m1",
      conversationId: "c1",
      text: "Salut",
      direction: "in",
    });
    expect(loaded?.profile).toEqual(defaultProfile);
    expect(loaded?.preferences).toEqual(defaultPreferences);
  });

  it("filters out malformed conversations and messages", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION,
        conversations: [{ id: "ok" }, null, { id: "" }, "invalid", 42],
        messages: {
          ok: [
            { id: "m1", conversationId: "ok", text: "valide" },
            { id: "", conversationId: "ok" },
            null,
          ],
          wrong: "not an array",
        },
      }),
    );
    const loaded = loadStoredState();
    expect(loaded?.conversations).toHaveLength(1);
    expect(loaded?.messages.ok).toHaveLength(1);
    expect(loaded?.messages).not.toHaveProperty("wrong");
  });

  it("clears stored state", () => {
    saveStoredState({
      version: STORAGE_VERSION,
      conversations: [],
      messages: {},
      profile: defaultProfile,
      preferences: defaultPreferences,
      notifications: [],
    });
    clearStoredState();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(loadStoredState()).toBeNull();
  });

  it("keeps valid reactions and drops invalid ones", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION,
        messages: {
          c1: [
            {
              id: "m1",
              conversationId: "c1",
              text: "👋",
              reactions: ["👍", 5, null, "❤️"],
              direction: "out",
              replyTo: "m0",
            },
          ],
        },
      }),
    );
    expect(loadStoredState()?.messages.c1[0]).toMatchObject({
      reactions: ["👍", "❤️"],
      direction: "out",
      replyTo: "m0",
    });
  });

  it("supporte une exception levée par localStorage.getItem", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("stockage indisponible");
    });
    expect(loadStoredState()).toBeNull();
  });

  it("ignore les erreurs d'écriture de localStorage", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota dépassé");
    });
    expect(() => saveStoredState(makeState())).not.toThrow();
  });

  it("applique les valeurs par défaut à un profil partiellement valide", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION,
        profile: { displayName: "Camille", status: "inconnu", avatarDataUrl: 42 },
      }),
    );
    expect(loadStoredState()?.profile).toEqual({ ...defaultProfile, displayName: "Camille" });
  });

  it("valide partiellement les préférences", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: STORAGE_VERSION,
        preferences: {
          notifications: { messages: false, groups: "oui" },
          ui: { compact: true, animations: 0 },
        },
      }),
    );
    expect(loadStoredState()?.preferences).toEqual({
      notifications: { ...defaultPreferences.notifications, messages: false },
      ui: { ...defaultPreferences.ui, compact: true },
    });
  });
});

describe("dataService", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sauvegarde puis recharge l'état via dataService", async () => {
    const state = makeState();
    await dataService.saveState(state);
    const loaded = await dataService.loadState();
    expect(loaded?.version).toBe(STORAGE_VERSION);
    expect(loaded?.profile).toEqual(defaultProfile);
    expect(loaded?.preferences).toEqual(defaultPreferences);
    expect(Array.isArray(loaded?.notifications)).toBe(true);
  });

  it("réinitialise l'état via dataService", async () => {
    await dataService.saveState(makeState());
    expect(await dataService.loadState()).not.toBeNull();
    await dataService.reset();
    expect(await dataService.loadState()).toBeNull();
  });
});
