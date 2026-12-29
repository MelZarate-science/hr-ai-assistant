import type { NextConfig } from "next";

const config: NextConfig = {
  // El repo no tiene package.json en la raíz: se fija para que Next no la adivine.
  turbopack: { root: import.meta.dirname },
};

export default config;
