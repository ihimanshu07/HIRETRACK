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
