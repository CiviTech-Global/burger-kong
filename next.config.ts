import type { NextConfig } from 'next';

// Two builds from one source:
//   full   a Node server with the database, accounts, ordering and administration.
//   pages  a browse-only static copy for GitHub Pages, built from the sample menu.
// Files ending in .server.ts(x) are routes that exist only in the full build, and .static.tsx only in the copy.
const pages = process.env.TARGET === 'pages', basePath = process.env.BASE_PATH ?? '';

export default {
  output: pages ? 'export' : 'standalone',
  distDir: pages ? '.next-pages' : '.next',
  trailingSlash: true,
  skipTrailingSlashRedirect: !pages,
  basePath,
  pageExtensions: pages ? ['static.tsx', 'tsx', 'ts'] : ['server.tsx', 'server.ts', 'tsx', 'ts'],
  images: { unoptimized: true },               // renditions are made ahead of time (studio/photos.mjs) or on upload
  serverExternalPackages: ['@electric-sql/pglite', 'pg', 'sharp', 'nodemailer'],
  outputFileTracingIncludes: { '/*': ['./migrations/**/*'] },
  reactStrictMode: true,
  poweredByHeader: false,
  env: { NEXT_PUBLIC_BASE: basePath, NEXT_PUBLIC_LIVE: pages ? '' : '1', NEXT_PUBLIC_SITE: process.env.SITE_URL ?? 'http://localhost:3000' },
  headers: pages ? undefined : async () => [
    ...['media', 'brand'].map((d) => ({ source: `/${d}/:path*`, headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] })),
  ],
} satisfies NextConfig;
