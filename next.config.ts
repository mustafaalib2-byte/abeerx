import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Website control page (owner, 19 Dec 2026): abeerx.com/webadmin opens the same admin.html in
  // "website mode" (web orders + website settings, own login). The address bar keeps /webadmin,
  // which is how the page knows which mode to start in.
  async rewrites() {
    return [{ source: '/webadmin', destination: '/admin.html' }];
  },
  images: {
    // Vercel's image optimizer has a monthly quota; once it is used up every photo returns
    // "402 Payment required" and the whole site shows broken images. Serving the photos
    // straight from Cloudflare R2 avoids that limit entirely.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'pub-209a4e728df44d029c946408e718e9c8.r2.dev',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
