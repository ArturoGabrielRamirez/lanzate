import { withBotId } from "botid/next/config";
import createNextIntlPlugin from "next-intl/plugin";

import type { NextConfig } from "next";

// Configure next-intl plugin to load translations
const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // React compiler is disabled for now due to compatibility issues with Turbopack
  // reactCompiler: true,

  // Allow Cloudflare tunnel dev origin (for local webhook testing)
  allowedDevOrigins: ["*.trycloudflare.com"],

  // Server Actions configuration
  experimental: {
    serverActions: {
      bodySizeLimit: "3mb",
    },
    // Barrel-heavy packages: only the icons/components actually imported get compiled
    // (lucide-react, date-fns, recharts and react-icons are already optimized by default).
    optimizePackageImports: [
      "@hugeicons/core-free-icons",
      "@hugeicons/react",
      "framer-motion",
      "radix-ui",
      "@ui-sdk/react",
      "react-aria-components",
    ],
  },

  // Image configuration for Supabase storage
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/a/**",
      },
      {
        protocol: "https",
        hostname: "api.dicebear.com",
        pathname: "/9.x/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "platform-lookaside.fbsbx.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "images.openfoodfacts.org",
      },
    ],
  },

  // Old public paths of the logo. Emails already sent still point at them, so they keep
  // working by redirecting to the current file (public/brand/logo.png).
  async redirects() {
    return [
      { source: "/logo.png", destination: "/brand/logo.png", permanent: true },
      { source: "/logo-mark.png", destination: "/brand/logo.png", permanent: true },
    ];
  },

  // The service worker must always be revalidated so a new deploy reaches the devices.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },

  // Transpile packages
  transpilePackages: ["yup", "react-icons"],

  // Exclude native modules and WASM-based packages from webpack bundling
  serverExternalPackages: ["onnxruntime-web", "@imgly/background-removal", "@resvg/resvg-js", "satori"],

  // Turbopack configuration (empty to silence warning, Prisma plugin will be added when needed)
  turbopack: {},
};

// Wrap Next.js config with next-intl, then BotID (its proxy rewrites, block 3)
export default withBotId(withNextIntl(nextConfig));
