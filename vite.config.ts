import { readdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Lista los archivos de la web en sw.js para que abra sin conexión. El recortador se guarda la primera vez que se usa. */
const sinConexion = (): Plugin => ({
  name: 'sin-conexion', apply: 'build',
  closeBundle() {
    const archivos = (readdirSync('dist', { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => join(f.parentPath, f.name).slice(5))).filter(f => f !== 'sw.js' && !f.startsWith('recorte/') && !f.includes('ort-wasm'));
    const version = createHash('sha256').update(archivos.map(f => readFileSync(join('dist', f)).toString('base64')).join()).digest('hex').slice(0, 12);
    writeFileSync('dist/sw.js', readFileSync('sw.plantilla.js', 'utf8').replace('__VERSION__', version).replace('__ARCHIVOS__', JSON.stringify(archivos.sort())));
  },
});
/** El motor del recortador se sirve desde la propia web, no desde un CDN. */
const recortador = (): Plugin => { const copia = () => { for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) copyFileSync('node_modules/onnxruntime-web/dist/' + f, 'public/recorte/' + f); }; return { name: 'recortador', buildStart: copia }; };
/** En desarrollo Vite necesita su propio canal: ahí no se aplica la política de seguridad. */
const sinPolitica = (): Plugin => ({ name: 'sin-politica', apply: 'serve', transformIndexHtml: t => t.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '') });

// La web vive en https://<usuario>.github.io/puntada/
export default defineConfig(({ command }) => ({ base: command === 'build' ? '/puntada/' : '/', plugins: [recortador(), sinPolitica(), sinConexion()], server: { port: 5199, strictPort: true, fs: { allow: ['..'] } }, preview: { port: 5198, strictPort: true }, build: { target: 'es2022', assetsInlineLimit: 0 } }));
