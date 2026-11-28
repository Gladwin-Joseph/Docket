import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // The SQLite driver ships a native binary; keep it out of the bundle.
  serverExternalPackages: ["@libsql/client", "libsql", "exceljs"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
