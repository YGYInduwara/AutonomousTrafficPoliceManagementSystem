import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n.ts');

const nextConfig: NextConfig = {
  webpack: (config, { isServer }) => {
    // Suppress specific Leaflet warnings
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }

    return config;
  },
  reactStrictMode: false, // Disable strict mode to prevent double renders
};

export default withNextIntl(nextConfig);
