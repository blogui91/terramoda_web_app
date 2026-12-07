import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=()",
  },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  /* config options here */
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // El navegador llama a /api/core/*; Next lo reenvía al backend (sin CORS).
  // Solo se reenvían los endpoints que usa el onboarding, no toda la API.
  async rewrites() {
    const core = process.env.TERRAMODA_CORE_URL?.replace(/\/$/, "");

    if (!core) return [];

    return [
      "onboarding/session/:token",
      "biometrics/start-session",
      "biometrics/finish",
      "onboarding/complete",
    ].map((path) => ({
      source: `/api/core/${path}`,
      destination: `${core}/api/v1/${path}`,
    }));
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
