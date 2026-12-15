import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['unpdf', 'jspdf', 'jspdf-autotable'],
  outputFileTracingIncludes: {
    '/api/**': ['./data/washfit_seed.json'],
    '/**': ['./data/washfit_seed.json'],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push('node:sqlite');
      }
    }
    return config;
  },
};

export default nextConfig;
