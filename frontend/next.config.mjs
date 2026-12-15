// Stamp the build time once. Next.js loads this file in several processes during a build;
// setting it on process.env lets child processes reuse the same value, so server HTML and
// browser code agree.
process.env.NEXT_PUBLIC_BUILD_DATE ||= new Date().toISOString();

// Browser security headers sent with every page.
// The Content-Security-Policy is deliberately narrow (framing, plugins, <base>,
// form targets) so it can't break scripts, styles, fonts, images or API calls.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self), payment=()' },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: {
    // Shown as "Site last updated" in the footer and FAQ; changes on every build/deploy.
    NEXT_PUBLIC_BUILD_DATE: process.env.NEXT_PUBLIC_BUILD_DATE,
  },
  images: {
    unoptimized: true,
  },
  async redirects() {
    // The old internal "Database & Storage" page was removed before launch.
    return [{ source: '/database', destination: '/', permanent: true }];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
