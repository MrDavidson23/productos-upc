import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Evita que `next dev` regenere AGENTS.md en cada arranque: ya documentamos
  // el proyecto en /CLAUDE.md e ia/, no necesitamos otro archivo de guía para agentes.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
