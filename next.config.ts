import type { NextConfig } from 'next'

// Report-only for now: violations show in the browser console without breaking anything.
// Switch the header name to `Content-Security-Policy` once a full test pass shows no reports.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self'",
  "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.cloudinary.com",
  'frame-src https://www.google.com https://maps.google.com https://*.firebaseapp.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy-Report-Only', value: csp },
]

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  cacheLife: {
    // Public pages: admin saves refresh them instantly via updateTag('site') here and /api/revalidate on
    // the other servers (src/lib/server/peers.ts). The 15-minute background refresh is a safety net.
    // A long expire means a quiet site never makes a visitor wait for a fresh render.
    site: { stale: 300, revalidate: 900, expire: 60 * 60 * 24 * 30 },
  },
  experimental: {
    globalNotFound: true,
  },
  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
  },
  async rewrites() {
    // English lives at "/", Georgian at "/ka".
    return [{ source: '/', destination: '/en' }]
  },
  async redirects() {
    return [
      { source: '/en', destination: '/', permanent: true },
      { source: '/en/:path*', destination: '/:path*', permanent: true },
      // The admin tabs used to be separate pages; they are now one page with ?tab=.
      { source: '/admin/:tab(reviews|info|admins)', destination: '/admin?tab=:tab', permanent: true },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/admin', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ]
  },
}

export default nextConfig
