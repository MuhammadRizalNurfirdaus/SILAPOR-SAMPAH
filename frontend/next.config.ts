import type { NextConfig } from "next";
import path from "node:path";

const teleUploaderEndpoint = process.env.TELEUPLOADER_S3_ENDPOINT;
let teleUploaderUrl: URL | undefined;
if (teleUploaderEndpoint) {
  try {
    teleUploaderUrl = new URL(teleUploaderEndpoint);
  } catch {
    throw new Error("TELEUPLOADER_S3_ENDPOINT must be a valid HTTPS URL");
  }
  if (
    teleUploaderUrl.protocol !== "https:" ||
    teleUploaderUrl.username ||
    teleUploaderUrl.password ||
    teleUploaderUrl.search ||
    teleUploaderUrl.hash
  ) {
    throw new Error("TELEUPLOADER_S3_ENDPOINT must be an HTTPS URL without credentials, query, or fragment");
  }
}

const teleUploaderRemotePattern = teleUploaderUrl
  ? {
      protocol: "https" as const,
      hostname: teleUploaderUrl.hostname,
      ...(teleUploaderUrl.port ? { port: teleUploaderUrl.port } : {}),
      pathname: `${teleUploaderUrl.pathname.replace(/\/$/, "")}/**`,
    }
  : undefined;

const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com;
  style-src 'self' 'unsafe-inline' https://unpkg.com;
  img-src 'self' blob: data: https://*.supabase.co ${teleUploaderUrl?.origin ?? ""} http://127.0.0.1:54321 http://localhost:54321 https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://unpkg.com;
  font-src 'self' data:;
  connect-src 'self' https://*.supabase.co wss://*.supabase.co http://127.0.0.1:54321 http://localhost:54321 ws://127.0.0.1:54321 ws://localhost:54321 https://challenges.cloudflare.com https://*.tile.openstreetmap.org;
  frame-src 'self' https://challenges.cloudflare.com;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
`.replace(/\s{2,}/g, " ").trim();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  experimental: {
    serverActions: { bodySizeLimit: "5mb" }, // selaras batas unggah foto 5 MB (Bab 4.3.2a)
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "54321",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "54321",
      },
      ...(teleUploaderRemotePattern ? [teleUploaderRemotePattern] : []),
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/_ui",
        destination: "/ui",
      },
    ];
  },
  turbopack: {
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
