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

  // Transpile packages
  transpilePackages: ["yup", "react-icons"],

  // Exclude native modules and WASM-based packages from webpack bundling
  serverExternalPackages: ["onnxruntime-web", "@imgly/background-removal", "@resvg/resvg-js", "satori"],

  // Turbopack configuration (empty to silence warning, Prisma plugin will be added when needed)
  turbopack: {},
};

// Wrap Next.js config with next-intl, then BotID (its proxy rewrites, block 3)
export default withBotId(withNextIntl(nextConfig));
