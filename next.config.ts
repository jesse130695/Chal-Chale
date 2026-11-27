import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // always defined so the QA-only hook is removed from normal builds at compile time
  env: { NEXT_PUBLIC_QA_HOOKS: process.env.NEXT_PUBLIC_QA_HOOKS === "1" ? "1" : "0" },
  images: { formats: ["image/avif", "image/webp"] },
};

export default nextConfig;
