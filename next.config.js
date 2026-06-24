/** @type {import('next').NextConfig} */
const nextConfig = {
    output: 'export',
    basePath: '/close-report',
    assetPrefix: '/close-report',
    trailingSlash: true,
    images: { unoptimized: true },
    eslint: { ignoreDuringBuilds: true },
    typescript: { ignoreBuildErrors: true },
}

module.exports = nextConfig
