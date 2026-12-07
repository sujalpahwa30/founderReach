import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the tracing root to this project so an unrelated lockfile higher in the
  // home directory cannot change Next.js workspace detection.
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["pdf-parse", "mammoth"],
};

export default nextConfig;
