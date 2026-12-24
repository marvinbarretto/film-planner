import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The repository root has a lockfile of its own, which Next.js would otherwise take for this app's root.
  turbopack: { root: import.meta.dirname },
  images: {
    // TMDb already serves every picture in several sizes, so ask for the right one instead of resizing here.
    loader: "custom",
    loaderFile: "./src/lib/tmdb-image.ts",
    imageSizes: [92, 154, 185],
    deviceSizes: [342, 500, 780],
  },
};

export default nextConfig;
