import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  // Settings became part of the profile.
  redirects: async () => [{ source: "/settings", destination: "/profile", permanent: false }],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // Other sites cannot show the app inside a frame to trick someone into tapping it.
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
  poweredByHeader: false,
  // The installed app downloads every chunk, so leave out what jsPDF only needs for HTML and SVG.
  turbopack: {
    resolveAlias: {
      html2canvas: "./src/lib/unused-module.ts",
      canvg: "./src/lib/unused-module.ts",
      dompurify: "./src/lib/unused-module.ts",
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "liivdavkqtateyczqqbq.supabase.co",
        pathname: "/storage/v1/object/**",
      },
    ],
  },
};

export default withSerwist(nextConfig);
