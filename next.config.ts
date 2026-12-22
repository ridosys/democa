import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: "/admin", destination: "/dashboard", permanent: false }];
  },
  turbopack: { root: process.cwd() },
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist"],
  outputFileTracingIncludes: {
    "/*": [
      "./node_modules/pdfjs-dist/legacy/build/**/*",
      "./node_modules/pdfjs-dist/standard_fonts/**/*",
      // Fonts for the server-rendered (Arabic) thermal receipt image.
      "./assets/fonts/**/*",
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  experimental: {
    // Firefox can report zero transfer size during streaming, triggering
    // repeated reloads in Next's development WebSocket debug channel.
    reactDebugChannel: false,
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
};

export default nextConfig;
