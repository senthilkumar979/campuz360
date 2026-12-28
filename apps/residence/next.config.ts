import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  webpack: (config) => {
    config.output.uniqueName = 'campuz360-residence';
    return config;
  },
  basePath: '/residence',
  transpilePackages: ['@campuz360/ui', '@campuz360/auth', '@campuz360/contracts', 'goey-toast', 'motion'],
};

export default nextConfig;
