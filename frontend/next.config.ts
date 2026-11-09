import type { NextConfig } from "next";

// O proxy /api/* para o backend é feito em src/app/api/[...caminho]/route.ts
// (anexa o token do Clerk), não mais por rewrites.
const nextConfig: NextConfig = {};

export default nextConfig;
