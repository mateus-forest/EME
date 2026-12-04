import path from "node:path"
import { fileURLToPath } from "node:url"

const projectRoot = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  // PDFKit resolves its bundled AFM font metrics from its package directory at
  // runtime. Bundling it into a Next route rewrites that path and makes real PDF
  // requests fail with ENOENT even though in-process tests pass.
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/assistant/eme": ["./knowledge/eme/**/*.md"],
  },
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: projectRoot,
  },
  // Cabeçalhos de segurança em todas as páginas. Só o próprio EME pode embutir as páginas;
  // câmera, microfone e localização ficam liberados só para o próprio site (ditado e mapas).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=()" },
        ],
      },
    ]
  },
}

export default nextConfig
