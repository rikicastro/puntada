# Formato de los datos

Todo vive en el repo privado `puntada-datos`. Son archivos normales: se pueden leer sin la web y sin Cloudflare.

```
telas/2026.json     una tela por año
motivos.json        los motivos que has dibujado tú
fotos/<24 letras y números>.jpg | .png | .webp
```

La copia de seguridad en ZIP lleva exactamente los mismos archivos.

## `telas/AAAA.json`

`{ "formato": 1, "anio": 2026, "cosas": [...], "bordados": [...] }`

Cada **cosa**:

| Campo | Qué es |
|---|---|
| `id` | Único. No cambia nunca |
| `nombre`, `tienda`, `link`, `nota` | Texto; vacío si no hay |
| `foto` | `{ id, w, h }`. `id` es el nombre del archivo en `fotos/`. Siempre el original en color |
| `recorte` | Igual, con el objeto recortado sin fondo |
| `precio`, `moneda` | Número y código: `EUR`, `USD`, `GBP` o `JPY` |
| `categoria`, `etiquetas` | Una categoría y una lista de palabras |
| `estado` | `quiero`, `comprado` o `descosido` (ya no me interesa) |
| `creada`, `comprada`, `descosida`, `mod` | Fechas ISO. `mod` es el último cambio |
| `lugar` | `x`, `y`: centro en agujeros de la tela; `ancho`; `giro` en radianes; `z`: orden de capa |
| `hilos` | De uno a cuatro nombres de madeja (`src/bordado/hilos.ts`) |
| `tratamiento` | `bn`, `bn-color`, `color` o `recorte` |
| `labor`, `materiales` | Cómo está cosida y qué lleva alrededor |
| `revisar` | Campos que rellenó la IA y no has tocado |
| `otra` | La otra versión, si se cambió a la vez en dos sitios |
| `de` | De qué año viene, si se pasó de otra tela |
| `borrada` | `true` si se borró del todo. Se conserva la fila para que otro dispositivo no la resucite |

Cada **bordado** grande: `id` (empieza por `b-`), `forma` (`letras` o `linea`), `texto` o `simbolo`, `x`, `y`, `escala`, `hilos` y `une`, con los `id` de las cosas que cruza.

## `motivos.json`

`{ "formato": 1, "motivos": [{ "id", "nombre", "filas", "temas", "mod" }] }`. En `filas`, cada letra es una cruz (`a` a `d`, el hilo) y el punto es un hueco.

El nombre de cada foto son los primeros 24 caracteres de su SHA-256: la misma foto nunca se guarda dos veces. Las fotos que ya no usa nadie no se borran solas.
