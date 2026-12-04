import type { NextConfig } from "next";

// Statik export: hem GitHub Pages demosu hem lokal "prod" (nginx/serve) aynı çıktıyı kullanır.
// Bütün veri istemcide çekildiği için SSR'a ihtiyaç yok.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const config: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};

export default config;
