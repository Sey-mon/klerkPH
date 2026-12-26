import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@klerkph/contracts'],
  serverExternalPackages: ['@supabase/supabase-js', '@supabase/ssr'],
  images: {
    unoptimized: true
  }
};

export default nextConfig;
