import type { NextConfig } from "next";
import path from "node:path";

const idriveEndpoint = process.env.IDRIVE_S3_ENDPOINT;
let idriveUrl: URL | undefined;
if (idriveEndpoint) {
  try {
    idriveUrl = new URL(idriveEndpoint);
  } catch {
    throw new Error("IDRIVE_S3_ENDPOINT must be a valid HTTPS URL");
  }
  if (
    idriveUrl.protocol !== "https:" ||
    idriveUrl.username ||
    idriveUrl.password ||
    idriveUrl.search ||
    idriveUrl.hash
  ) {
    throw new Error("IDRIVE_S3_ENDPOINT must be an HTTPS URL without credentials, query, or fragment");
  }
}

const idriveRemotePattern = idriveUrl
  ? {
      protocol: "https" as const,
      hostname: idriveUrl.hostname,
      ...(idriveUrl.port ? { port: idriveUrl.port } : {}),
      pathname: `${idriveUrl.pathname.replace(/\/$/, "")}/**`,
    }
  : undefined;

const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com;
  worker-src 'self' blob:;
  style-src 'self' 'unsafe-inline' https://unpkg.com;
  img-src 'self' blob: data: https://*.supabase.co ${idriveUrl?.origin ?? ""} http://127.0.0.1:54321 http://localhost:54321 https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://tiles.openfreemap.org https://unpkg.com;
  font-src 'self' data: https://tiles.openfreemap.org;
  connect-src 'self' https://*.supabase.co wss://*.supabase.co http://127.0.0.1:54321 http://localhost:54321 ws://127.0.0.1:54321 ws://localhost:54321 https://challenges.cloudflare.com https://*.tile.openstreetmap.org https://tiles.openfreemap.org;
  frame-src 'self' https://challenges.cloudflare.com;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
`.replace(/\s{2,}/g, " ").trim();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  allowedDevOrigins: ["*.trycloudflare.com", "*.devtunnels.ms"],
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb", // selaras batas unggah foto 5 MB (Bab 4.3.2a)
      allowedOrigins: [
        "localhost:3002",
        "127.0.0.1:3002",
        "*.vercel.app",
        "*.trycloudflare.com",
        "*.devtunnels.ms",
        "*.asse.devtunnels.ms",
      ],
    },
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
      ...(idriveRemotePattern ? [idriveRemotePattern] : []),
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
