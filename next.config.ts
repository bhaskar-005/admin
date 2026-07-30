import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app has its own lockfile inside the yarify repo, so point Turbopack at this
  // directory rather than letting it infer the repo root.
  turbopack: { root: __dirname },
};

export default nextConfig;
