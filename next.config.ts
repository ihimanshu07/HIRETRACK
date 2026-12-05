import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  /*
   * Left out of the server bundle and required from node_modules at runtime.
   *
   * pdf-parse wraps pdf.js, which loads its worker with a dynamic import
   * resolved relative to the importing file. Bundled, that path points into
   * .next/ where no worker exists, and every PDF fails with "Setting up fake
   * worker failed". mammoth is listed for the same reason: it reaches for
   * optional native bits that must not be traced into the bundle.
   */
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "mammoth"],

  /*
   * pdf.js loads its worker with `import(`${url}`)` — a computed specifier
   * that output file tracing cannot follow, so only `pdf.mjs` was ever
   * copied into the Lambda and every upload failed with "Setting up fake
   * worker failed". That surfaced to the user as "That file could not be
   * opened", which blamed their resume for a missing file of ours.
   *
   * The key is a route glob, so it is deliberately global: a narrower one
   * would silently stop matching the day another route imports the upload
   * action, and this failure mode is expensive to find.
   *
   * Only the worker is listed. pdf.js reads `standardFontDataUrl`,
   * `cMapUrl` and `wasmUrl` from the caller alone, and pdf-parse leaves all
   * three unset, so pdfjs-dist/standard_fonts, cmaps, wasm and iccs are
   * never opened at runtime — verified by hiding each one locally.
   */
  outputFileTracingIncludes: {
    "/**": [
      "node_modules/pdfjs-dist/package.json",
      "node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
    ],
  },
  experimental: {
    serverActions: {
      /*
       * Resume uploads are capped at 5MB (lib/resumes/constants.ts). Server
       * Actions reject bodies over 1MB by default, which would refuse a
       * normal PDF before any of our own validation ran, so the platform
       * ceiling is lifted just above the app's own limit — multipart framing
       * and the name field need the headroom. Zod still enforces 5MB.
       */
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
