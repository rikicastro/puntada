# Puntada

Un tablero de deseos bordado a punto de cruz: una tela por año con las cosas que quieres comprar.

- **Web:** <https://rikicastro.github.io/puntada/>
- **Datos:** repo privado `puntada-datos`, que es la fuente de verdad. Ver [FORMATO.md](FORMATO.md).
- **Worker:** `https://puntada.rikicastro.workers.dev`. Es el intermediario: guarda el token, pide la frase y lee los links de tiendas.

## Cómo funciona

La web guarda primero en el dispositivo (IndexedDB) y luego sincroniza. Sin conexión funciona igual y avisa de lo que falta por subir. La frase de acceso se escribe una vez por dispositivo en *Más → Sincronizar*. El token de GitHub solo existe dentro del Worker.

| Carpeta | Qué hay |
|---|---|
| `src/motor` | Dibujo de la tela, el hilo y los papeles (WebGL2) |
| `src/bordado` | Motivos, letras, símbolos, hilos y composición |
| `src/materiales`, `src/foto` | Papeles, telas, mercería y tratamientos de foto |
| `src/colocar.ts`, `src/tablero.ts`, `src/mesa.ts` | Buscar sitio, montar cada cosa y atender a los dedos |
| `src/datos` | Guardado, sincronización, fusión y ZIP |
| `src/ui` | Paneles |
| `worker` | El Worker de Cloudflare |
| `laboratorio.html` | Banco de pruebas del motor. No se publica |

Las decisiones están en [DECISIONES.md](DECISIONES.md) y [DISENO.md](DISENO.md); las licencias, en [CREDITOS.md](CREDITOS.md).

## Recuperar los datos

1. **Con la web:** *Más → Recuperar una copia* y elige el ZIP. No borra lo que ya haya.
2. **Desde GitHub:** en `puntada-datos`, *Code → Download ZIP*. Dentro están los JSON y las fotos. Para meterlo en la web, comprime `telas`, `fotos` y `motivos.json` juntos, sin la carpeta de fuera, y usa el paso 1.
3. **Una versión anterior:** cada guardado es un commit. En `telas/2026.json`, *History* enseña todas.

## Volver a publicarla

Hace falta [Node](https://nodejs.org) 22 o posterior.

```bash
npm ci
npm run dev      # probar en http://localhost:5199
npm run build    # comprobar que compila
```

**La web** se publica sola al hacer `git push` a `main` (`.github/workflows/publicar.yml`).

**El Worker** solo si cambias algo en `worker/`:

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

En una cuenta nueva hay que poner los dos secretos, y cambiar `REPO` y `WEB` en `wrangler.jsonc` y la dirección del Worker en `src/datos/api.ts` y en `index.html`:

```bash
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put FRASE_ACCESO
```

## Mantenimiento

- **El token de GitHub caduca.** Cuando pase, la web dirá «El token de GitHub ha caducado o no vale» y seguirá guardando en el dispositivo. Crea otro en GitHub (*Settings → Developer settings → Fine-grained tokens*), solo para `puntada-datos` y con *Contents: Read and write*, y repite `npx wrangler secret put GITHUB_TOKEN --name puntada`.
- **Cambiar la frase:** `npx wrangler secret put FRASE_ACCESO --name puntada` y escribirla de nuevo en cada dispositivo.
- **Todo es gratis:** GitHub Pages y el plan gratuito de Workers y Workers AI. Si se agota el cupo diario de IA, los campos se rellenan a mano.
