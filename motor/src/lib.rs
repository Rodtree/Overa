//! Motor de simulación de circuitos de mando y potencia.
//!
//! La lógica vive en módulos de Rust puro, que se prueban con `cargo test`.
//! Este archivo solo expone al navegador las funciones que usa la interfaz.

pub mod bornes;
pub mod esquema;
pub mod simulacion;
pub mod validacion;

use tsify::{Ts, Tsify};
use wasm_bindgen::prelude::*;

pub use esquema::Esquema;
pub use simulacion::{Accion, EstadoSimulacion, Simulador};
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

/// Una simulación en curso, vista desde JavaScript.
#[wasm_bindgen]
pub struct Simulacion {
    interno: Simulador,
}

#[wasm_bindgen]
impl Simulacion {
    /// Prepara la simulación de un esquema. Si el esquema tiene errores,
    /// lanza uno solo con todos los mensajes, uno por línea.
    #[wasm_bindgen(constructor)]
    pub fn new(esquema: Ts<Esquema>) -> Result<Simulacion, JsError> {
        let esquema = esquema.to_rust()?;
        let interno = Simulador::nuevo(&esquema).map_err(|errores| {
            let lineas: Vec<String> = errores.iter().map(|e| e.mensaje()).collect();
            JsError::new(&lineas.join("\n"))
        })?;
        Ok(Simulacion { interno })
    }

    /// Aplica una acción (presionar, soltar, alternar, disparar, rearmar)
    /// y devuelve el estado resultante.
    pub fn accionar(&mut self, accion: Ts<Accion>) -> Result<Ts<EstadoSimulacion>, JsError> {
        let accion = accion.to_rust()?;
        self.interno
            .accionar(&accion)
            .map_err(|e| JsError::new(&e.mensaje()))?;
        Ok(self.interno.estado().into_ts()?)
    }

    /// Avanza el tiempo de simulación `ms` milisegundos y devuelve el estado.
    pub fn avanzar(&mut self, ms: u32) -> Result<Ts<EstadoSimulacion>, JsError> {
        self.interno.avanzar(u64::from(ms));
        Ok(self.interno.estado().into_ts()?)
    }

    /// Milisegundos hasta el próximo cambio agendado (para el modo paso a paso),
    /// o `undefined` si no hay ninguno.
    #[wasm_bindgen(js_name = msHastaProximoEvento)]
    pub fn ms_hasta_proximo_evento(&self) -> Option<u32> {
        self.interno
            .proximo_evento()
            .map(|t| u32::try_from(t.saturating_sub(self.interno.tiempo_ms())).unwrap_or(u32::MAX))
    }

    /// Estado actual de la simulación.
    pub fn estado(&self) -> Result<Ts<EstadoSimulacion>, JsError> {
        Ok(self.interno.estado().into_ts()?)
    }
}
