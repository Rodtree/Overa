//! Motor de simulación de circuitos de mando y potencia.
//!
//! La lógica vive en módulos de Rust puro, que se prueban con `cargo test`.
//! Este archivo solo expone al navegador las funciones que usa la interfaz.

pub mod esquema;
pub mod validacion;

use tsify::{Ts, Tsify};
use wasm_bindgen::prelude::*;

pub use esquema::Esquema;
pub use validacion::Resumen;

/// Versión del motor, para mostrar en la interfaz.
#[wasm_bindgen(js_name = versionMotor)]
pub fn version_motor() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

/// Revisa un esquema y devuelve cantidad de componentes, cables y problemas.
///
/// Si lo que llega desde JavaScript no es un esquema válido, lanza un error
/// legible en vez de colgar el motor.
#[wasm_bindgen(js_name = revisarEsquema)]
pub fn revisar_esquema(esquema: Ts<Esquema>) -> Result<Ts<Resumen>, JsError> {
    let esquema = esquema.to_rust()?;
    Ok(validacion::revisar(&esquema).into_ts()?)
}
