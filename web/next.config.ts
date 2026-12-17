import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Desactivados: con ambos activos, navegar entre /products/new y
  // /products/[id]/edit (o entre dos productos distintos) a veces dejaba el
  // formulario anterior oculto en el DOM en vez de reemplazarlo — el shell
  // prerenderizado de una ruta parcialmente estática se reutilizaba en vez
  // de montar de nuevo. Esta app es enteramente cliente (todo detrás de un
  // token en localStorage), así que no hay nada que este cacheo de Next
  // esté optimizando realmente.
  cacheComponents: false,
  partialPrefetching: false,
  // Evita que `next dev` regenere AGENTS.md en cada arranque: ya documentamos
  // el proyecto en /CLAUDE.md e ia/, no necesitamos otro archivo de guía para agentes.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
