import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'

const base = 'public/ocr/'
mkdirSync(base, { recursive: true })
const source = file => readFileSync('node_modules/' + file,'utf8')
// A single classic web worker contains both the LSTM core and Tesseract.js.
// This also lets file:// run without importScripts, CDN access or HTTP.
// In 6.0.1 loadLanguage consumes {code,data}, but initialize reads .data
// as if it were the language code. Pass only the codes for that second job.
// Keep all model bytes in memory, including in the standalone file.
const normalizeInitialization = `
self.addEventListener('message', event => {
  const { action, payload } = event.data;
  if (action === 'initialize' && Array.isArray(payload?.langs)) {
    payload.langs = payload.langs.map(value => typeof value === 'string' ? value : value.code).join('+');
  }
});
`
const worker = [
  normalizeInitialization,
  source('tesseract.js-core/tesseract-core-lstm.wasm.js'),
  source('tesseract.js/dist/worker.min.js'),
].join('\n;\n').replace(/^\/\/# sourceMappingURL=.*$/gm, '')
writeFileSync(base + 'recognizer.bin', worker)
for (const code of ['eng','hin','tel']) {
  copyFileSync('node_modules/@tesseract.js-data/'+code+'/4.0.0_best_int/'+code+'.traineddata.gz',base+code+'.model')
}
writeFileSync(base+'NOTICES.txt', [
  'Tesseract.js, Tesseract.js Core and Tesseract trained data (eng, hin, tel)',
  'https://github.com/naptha/tesseract.js',
  'https://github.com/tesseract-ocr/tessdata',
  source('tesseract.js-core/LICENSE'),
  source('tesseract.js/dist/worker.min.js.LICENSE.txt'),
  source('tesseract.js/dist/tesseract.min.js.LICENSE.txt'),
].join('\n'))
