import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

function createDefaultMatchMedia() {
  return vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

if (typeof window !== "undefined" && !window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: createDefaultMatchMedia(),
  });
}

afterEach(() => {
  cleanup();
  if (typeof window !== "undefined") {
    const current = window.matchMedia;
    if (
      typeof current !== "function" ||
      current("all") === undefined
    ) {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        value: createDefaultMatchMedia(),
      });
    }
  }
});

if (typeof window !== "undefined" && !window.ResizeObserver) {
  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
