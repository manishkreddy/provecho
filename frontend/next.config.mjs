// Stamp the build time once. Next.js loads this file in several processes during a build;
// setting it on process.env lets child processes reuse the same value, so server HTML and
// browser code agree.
process.env.NEXT_PUBLIC_BUILD_DATE ||= new Date().toISOString();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    // Shown as "Site last updated" in the footer and FAQ; changes on every build/deploy.
    NEXT_PUBLIC_BUILD_DATE: process.env.NEXT_PUBLIC_BUILD_DATE,
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
