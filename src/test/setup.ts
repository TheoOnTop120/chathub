import "@testing-library/jest-dom";
import { beforeEach, vi } from "vitest";

const UUID_MOCK = "00000000-0000-4000-8000-000000000000";

beforeEach(() => {
  localStorage.clear();

  // jsdom ne fournit pas matchMedia : stub déterministe avec les deux API
  // d'abonnement utilisées par le hook de thème.
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }),
  });

  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: vi.fn().mockResolvedValue(undefined),
      readText: vi.fn().mockResolvedValue(""),
    },
  });

  if (typeof globalThis.crypto?.randomUUID !== "function") {
    if (globalThis.crypto) {
      Object.defineProperty(globalThis.crypto, "randomUUID", {
        configurable: true,
        value: vi.fn(() => UUID_MOCK),
      });
    } else {
      Object.defineProperty(globalThis, "crypto", {
        configurable: true,
        value: { randomUUID: vi.fn(() => UUID_MOCK) },
      });
    }
  }
});
