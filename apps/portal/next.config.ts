import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@klerkph/contracts'],
  images: {
    unoptimized: true
  }
};

export default nextConfig;
