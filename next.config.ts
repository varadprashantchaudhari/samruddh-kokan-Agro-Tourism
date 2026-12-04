import type { NextConfig } from "next";

// Auxirem media host (e.g. media.13-233-43-28.sslip.io). MEDIA_URL is injected at
// runtime only, so NEXT_PUBLIC_MEDIA_HOST can name a custom media domain at build time.
const mediaHosts = [process.env.NEXT_PUBLIC_MEDIA_HOST, process.env.MEDIA_URL && new URL(process.env.MEDIA_URL).hostname].filter(
  (h): h is string => Boolean(h),
);

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "15mb" },
  },
  async redirects() {
    return [{ source: "/stay", destination: "/rooms", permanent: true }];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      // Auxirem Cloud media storage while the platform runs on an sslip.io address
      { protocol: "https", hostname: "**.sslip.io" },
      ...mediaHosts.map((hostname) => ({ protocol: "https" as const, hostname })),
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
};

export default nextConfig;
