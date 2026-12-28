// Package the static Vite build as one offline file with a hash-based CSP.
// Only built files are inlined. No server or external assets are needed.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const read = path => readFileSync('dist' + path, 'utf8').replace(/\r\n?/g, '\n')
const uri = (path, type) => 'data:' + type + ';base64,' + readFileSync('dist' + path).toString('base64')
const hash = value => "'sha256-" + createHash('sha256').update(value).digest('base64') + "'"

let html = read('/index.html').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/gi, '')
const jsPath = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
const cssPath = html.match(/href="(\/assets\/[^"]+\.css)"/)?.[1]
if (!jsPath || !cssPath) throw new Error('Missing Vite entry assets')
const mark = uri('/mark.svg', 'image/svg+xml')
const bundle = ['recognizer.bin','eng.model','hin.model','tel.model']
const script = bundle.reduce((js, name) => js.replaceAll('/ocr/'+name,
  uri('/ocr/'+name,'application/octet-stream')), read(jsPath))
  .replaceAll('/welcome.webp', uri('/welcome.webp', 'image/webp'))
  .replaceAll('/today.webp', uri('/today.webp', 'image/webp'))
  .replaceAll('/scan.webp', uri('/scan.webp', 'image/webp'))
  .replaceAll('/mark.svg', mark)
  .replace(/<\/script/gi, '<\\/script')
const css = read(cssPath).replace(/\/assets\/[\w.-]+\.woff2/g, path => uri(path, 'font/woff2'))
const policy = [
  "default-src 'none'", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
  "img-src data: blob:", "media-src blob:", "font-src data:", "worker-src blob:",
  "script-src 'wasm-unsafe-eval' " + hash(script), "style-src " + hash(css),
].join('; ')
html = html.replaceAll('/mark.svg', mark)
  .replace('</body>', () => '<!--\n' + (read('/THIRD-PARTY-NOTICES.txt') + '\n' + read('/ocr/NOTICES.txt')).replaceAll('--', '- -') + '\n-->\n</body>')
  .replace('<head>', '<head>\n    <meta http-equiv="Content-Security-Policy" content="' + policy + '">')
  .replace(/<script [^>]*src="[^"]+"[^>]*><\/script>/, () => '<script type="module">' + script + '</script>')
  .replace(/<link [^>]*href="[^"]+\.css"[^>]*>/, () => '<style>' + css + '</style>')
writeFileSync('MediMate.html', html)
