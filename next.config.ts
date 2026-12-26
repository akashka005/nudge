import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  turbopack: { root: process.cwd() },
  outputFileTracingIncludes: {
    "/api/premium/source/[slug]": ["./components/premium/*.tsx"],
  },
};

export default config;
