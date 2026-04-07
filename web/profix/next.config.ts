import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Для проксирования API запросов на бэкенд
  async rewrites() {
    // API_URL используется на сервере для проксирования (не NEXT_PUBLIC_)
    const apiUrl = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
