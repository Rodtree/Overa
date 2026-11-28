# Overá — simulador eléctrico

Simulador web de circuitos de mando y potencia bajo norma IRAM 2010 / IEC 60617.
Corre en el navegador, sin instalar nada.

**Estado:** bloque 3. El motor simula mando y potencia en tiempo real: contactores con retardo, temporizadores, enclavamientos, motores trifásicos (3 y 6 bornes) y monofásicos con sentido de giro, estrella/triángulo y falta de fase, y protecciones que disparan solas ante un cortocircuito o una falta de fase. La página trae tres ejemplos: arranque directo, inversión de giro y estrella-triángulo.

## Cómo está armado

| Carpeta | Qué es |
| --- | --- |
| `motor/` | Motor de simulación en Rust. Se compila a WebAssembly para el navegador. |
| `app/` | Interfaz web en React + TypeScript (Vite). |
| `app/src/ejemplos/` | Esquemas de ejemplo. Los usan la app y las pruebas del motor. |
| `.github/workflows/` | Compilación, pruebas y publicación automáticas en GitHub. |

## Publicarlo con GitHub (sin instalar nada)

1. Creá un repositorio nuevo en GitHub (puede ser público o privado; GitHub Pages gratis requiere público).
2. Subí todo el contenido de esta carpeta. Desde la web: **Add file → Upload files** y arrastrá los archivos y carpetas, incluida `.github`.
   - Si el explorador oculta la carpeta `.github`, activá "mostrar archivos ocultos".
3. En el repo, entrá a **Settings → Pages** y en **Source** elegí **GitHub Actions**.
4. Andá a la pestaña **Actions**. Cada vez que subas cambios a `main`, GitHub:
   - revisa formato y estilo del motor,
   - corre todas las pruebas (motor y app),
   - compila el motor a WebAssembly,
   - compila la app y la publica.
5. Cuando termine en verde, el link queda en **Settings → Pages** (algo como `https://tu-usuario.github.io/nombre-del-repo/`).

Si algo falla, el paso en rojo dentro de **Actions** dice cuál fue. Copiá ese error y pasámelo.

## Trabajar en tu PC (opcional)

Requiere [Rust](https://rustup.rs), `wasm-pack` y Node 22.

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack

cargo test                                  # pruebas del motor
wasm-pack build motor --release --target web --out-dir ../app/src/motor-pkg --out-name motor
cd app
npm install
npm test                                    # pruebas de la app
npm run dev                                 # abre la app en http://localhost:5173
```
