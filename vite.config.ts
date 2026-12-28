import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import vercel from './vercel.json'

const headers = Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key, value]))

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'static-csp',
    apply: 'build',
    transformIndexHtml() {
      return [{
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: headers['Content-Security-Policy'].replace("frame-ancestors 'none'; ", ''),
        },
        injectTo: 'head-prepend',
      }]
    },
  }],
  preview: { headers },
  build: { target: 'es2022', assetsInlineLimit: 0, modulePreload: false },
})
