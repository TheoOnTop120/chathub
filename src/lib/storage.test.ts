import { describe, it, expect } from "vitest";
import { loadStoredState, saveStoredState } from "./storage";

describe("storage", () => {
  it("returns null when empty", () => {
    expect(loadStoredState()).toBeNull();
  });

  it("round-trips valid state", () => {
    saveStoredState({
      version: 1,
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
    });
    const loaded = loadStoredState();
    expect(loaded?.profile.displayName).toBe("Test");
  });

  it("falls back on invalid data", () => {
    localStorage.setItem("chathub-state", "{not json");
    expect(loadStoredState()).toBeNull();
  });
});
