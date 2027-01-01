import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  // Settings became part of the profile.
  redirects: async () => [{ source: "/settings", destination: "/profile", permanent: false }],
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
