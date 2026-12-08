# Probar la app sin compilar WebAssembly

El flujo de GitHub compila el motor con `wasm-pack`. En entornos que no pueden bajar el destino
`wasm32-unknown-unknown` (por ejemplo, la nube de Claude) hay dos caminos.

## Con el compilador completo

```bash
rustup target add wasm32-unknown-unknown
cargo install wasm-pack   # o: taiki-e/install-action
wasm-pack build motor --release --target web --out-dir ../app/src/motor-pkg --out-name motor
cd app && npm ci && npm run build
```

## Sin WebAssembly

1. El motor se prueba entero con `cargo test`: no necesita WebAssembly.
2. La app se revisa con un `app/src/motor-pkg/` escrito a mano que tenga `motor.js` y `motor.d.ts` con
   los mismos nombres y tipos que genera `tsify` (`Simulacion`, `revisarEsquema`, `versionMotor`,
   `Accion`, `Esquema`, `EstadoSimulacion`…). Sirve para `npm run lint`, `npm test` y revisar tipos.
3. Con un reemplazo así **no se puede ver la simulación de punta a punta**: eso se prueba en la página
   publicada.
4. **Borralo antes de hacer commit.** Está en `.gitignore` (`app/src/motor-pkg/`), pero no lo dejes por
   las dudas.
