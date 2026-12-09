import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiClient } from "./apiClient";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiClient", () => {
  it("envoie les cookies de session et transforme les erreurs en ApiError", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ error: "Accès refusé." }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiClient.login({ email: "user@example.org", password: "secret" }),
    ).rejects.toMatchObject({ name: "ApiError", status: 403, message: "Accès refusé." });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/auth/login");
    expect(init.credentials).toBe("include");
    expect(init.method).toBe("POST");
    expect((init.headers as Headers).get("Content-Type")).toBe("application/json");
  });

  it("expose les endpoints d'administration sous /api/admin", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ users: [] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiClient.adminUsers("alice")).resolves.toEqual({ users: [] });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/users?q=alice");
  });

  it("signale une erreur générique quand le serveur ne renvoie pas de JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => null,
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiClient.currentUser()).rejects.toBeInstanceOf(ApiError);
  });
});
