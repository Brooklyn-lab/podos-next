import type { NextConfig } from 'next'
import { withPayload } from '@payloadcms/next/withPayload'

import { buildCsp } from './src/config/csp'

const isDevelopment = process.env.NODE_ENV === 'development'

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  generateEtags: false,
  experimental: {
    inlineCss: true,
    optimizePackageImports: ['@vercel/analytics', '@vercel/speed-insights'],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [{ key: 'Content-Security-Policy', value: buildCsp({ allowEval: isDevelopment }) }],
      },
      {
        // Must stay after the general rule: the last matching rule sets the header
        source: '/admin/:path*',
        headers: [{ key: 'Content-Security-Policy', value: buildCsp({ allowEval: true }) }],
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*\\.(ico|png|svg|jpg|jpeg|gif|webp)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*\\.(js|css)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ]
  },
}

export default withPayload(nextConfig)
