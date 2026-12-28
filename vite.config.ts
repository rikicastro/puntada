import { defineConfig } from 'vite';
// La web vive en https://<usuario>.github.io/puntada/
export default defineConfig(({ command }) => ({ base: command === 'build' ? '/puntada/' : '/', server: { port: 5199, strictPort: true, fs: { allow: ['..'] } }, build: { target: 'es2022', assetsInlineLimit: 0 } }));
