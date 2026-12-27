import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import deployment from './vercel.json' with { type: 'json' }
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'thru-lab-fixtures',
      resolveId(id) {
        if (id === 'virtual:trace-sources') return '\0' + id
      },
      load(id) {
        if (id !== '\0virtual:trace-sources') return
        const files: Record<string, string> = {}
        for (const name of ['engine.c', 'engine.h', 'bytes.h', 'stddef.h', 'stdint.h']) {
          const path =
            (name.startsWith('std') ? 'experiments/browser-c/vendor/' : 'program/trace/') + name
          this.addWatchFile(resolve(path))
          files[name] = readFileSync(path, 'utf8')
        }
        return 'export default ' + JSON.stringify(files)
      },
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'LICENSE.txt', source: readFileSync('LICENSE') })
      },
      transformIndexHtml(html) {
        const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL
        const origin = domain && /^[a-z0-9.-]+$/i.test(domain) ? 'https://' + domain : ''
        return html.replaceAll('__PUBLIC_ORIGIN__', origin)
      },
    },
  ],
  preview: {
    headers: Object.fromEntries(deployment.headers[0].headers.map(({ key, value }) => [key, value])),
  },
  worker: { format: 'es' },
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.qa/**', '**/program/**'] } },
  build: {
    assetsInlineLimit: 0,
    license: { fileName: 'dependency-licenses.md' },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-webgl', test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
