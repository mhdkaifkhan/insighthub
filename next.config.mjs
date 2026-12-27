const prod = process.env.NODE_ENV === "production";
export default {
  devIndicators: false,
  poweredByHeader: false,
  serverExternalPackages: [
    "@better-auth/passkey",
    "better-auth",
    "@node-rs/argon2",
    "pg",
  ],
  experimental: { cpus: 2 },
  webpack(config, { isServer }) {
    config.resolve.alias["exceljs$"] = "exceljs/dist/exceljs.min.js";
    if (!isServer)
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        crypto: false,
        path: false,
        module: false,
      };
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' " +
              (prod ? "'wasm-unsafe-eval'" : "'unsafe-eval'") +
              "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://raw.githubusercontent.com" +
              (prod ? "" : " ws:") +
              "; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
          },
        ],
      },
    ];
  },
};
