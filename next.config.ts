import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  output: 'export',
  images: { unoptimized: true },

  experimental: {
    // ในเวอร์ชันใหม่ต้องอยู่ภายใต้ serverActions
    serverActions: {
      allowedOrigins: ["192.168.1.78:3000", "localhost:3000"]
    }
  }
};

export default nextConfig;