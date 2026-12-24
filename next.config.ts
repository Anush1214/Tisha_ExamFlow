import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "handlebars",
    "nodemailer",
    "googleapis",
    "pdf-lib",
    "qrcode",
    "sharp",
  ],
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
      {
        protocol: "https",
        hostname: "trishaedu.com",
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
