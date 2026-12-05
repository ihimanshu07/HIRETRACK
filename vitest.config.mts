import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * Unit tests for the scoring engine.
 *
 * Node environment, no DOM: everything under `lib/matching` is pure
 * TypeScript with no React and no database, which is the property that makes
 * the engine worth testing this way in the first place.
 *
 * The alias mirrors `tsconfig.json`'s `@/*` so the modules under test can
 * import the taxonomy exactly as the application does.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
  },
});
