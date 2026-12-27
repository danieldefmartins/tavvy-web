/** @type {import('next').NextConfig} */
const { i18n } = require('./next-i18next.config');
const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  // Large template originals load through optimized images when needed.
  publicExcludes: ['!noprecache/**/*', '!images/ecard-examples/**/*', '!images/ecard-designs/**/*'],
  disable: process.env.NODE_ENV === 'development',
});

const nextConfig = withPWA({
  reactStrictMode: true,

  // i18n configuration
  i18n,

  // Enable standalone output for smaller, optimized production builds
  output: 'standalone',

  // Disable source maps in production to speed up build
  productionBrowserSourceMaps: false,

  // Optimize images
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'scasgwrikoqdwlwlwcff.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'tavvy.com',
      },
    ],
  },

  // Skip ESLint during builds for faster builds
  eslint: {
    ignoreDuringBuilds: true,
  },

  // Release builds must pass TypeScript validation.
  typescript: {
    ignoreBuildErrors: false,
  },

  // Experimental features for faster builds
  experimental: {
    // The PNG fallback reads this font at runtime in the standalone image.
    outputFileTracingIncludes: {
      '/api/og/cruise/*': ['./node_modules/next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf'],
      '/*': ['./next-i18next.config.js'],
      '/api/og/place/*': ['./node_modules/next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf'],
    },
    // Optimize package imports to reduce bundle size
    optimizePackageImports: ['react-icons', 'lucide-react', '@supabase/supabase-js'],
  },

  // Redirect old /card/ URLs to new format
  async redirects() {
    return [
      // There is no Realtor matching service, so nobody is asked for a phone number.
      { source: '/app/realtors/match/:step*', destination: '/app/realtors', permanent: false },
      // One sign-in for everybody; one Settings page for everything.
      { source: '/app/pros/login', destination: '/app/login?returnUrl=/app/pros/dashboard', permanent: false },
      { source: '/app/pros/forgot-password', destination: '/app/forgot-password', permanent: false },
      { source: '/app/account', destination: '/app/settings', permanent: false },
      { source: '/app/account/payments', destination: '/app/settings', permanent: false },
      { source: '/app/settings/:old(notifications|map-layer|distance-unit)', destination: '/app/settings', permanent: false },
      { source: '/app/personal-signal-preferences', destination: '/app/settings', permanent: false },
      { source: '/app/explore', destination: '/app/universes', permanent: false },
      { source: '/app/quick-finds', destination: '/app', permanent: false },
      // Collections live inside Saved; the old address only showed made-up lists.
      { source: '/app/collections', destination: '/app/saved', permanent: false },
      {
        source: '/',
        destination: '/app',
        permanent: false,
      },
      {
        source: '/privacy-policy',
        destination: '/privacy',
        permanent: true,
      },
      {
        source: '/card/:slug',
        destination: '/:slug',
        permanent: true,
      },
      {
        source: '/c/:slug',
        destination: '/:slug',
        permanent: true,
      },
    ];
  },

  // Environment variables with NEXT_PUBLIC_ prefix are automatically available
  // in the browser and are inlined at build time by Next.js
});

module.exports = nextConfig
