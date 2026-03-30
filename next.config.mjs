/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  experimental: {
    serverComponentsExternalPackages: ['bcryptjs', '@prisma/client', 'pg'],
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Don't bundle server-only packages on the client
      config.resolve.fallback = {
        ...config.resolve.fallback,
        'pg-native': false,
        crypto: false,
        fs: false,
        net: false,
        tls: false,
      }
    }
    // Suppress pg-native optional dependency warning
    config.plugins = config.plugins || []
    return config
  },
}

export default nextConfig
