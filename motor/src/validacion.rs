//! Chequeos estructurales del esquema, antes de simular.
//!
//! En el bloque 0 solo verifica coherencia del archivo. Los bloques siguientes
//! suman bornes válidos por tipo, bornes sueltos y fallas eléctricas.

use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use tsify::Tsify;

use crate::esquema::{Esquema, VERSION_FORMATO};

/// Resultado de revisar un esquema.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct Resumen {
    pub cantidad_componentes: usize,
    pub cantidad_cables: usize,
    pub problemas: Vec<Problema>,
    /// Mensaje en castellano de cada problema, en el mismo orden.
    pub mensajes: Vec<String>,
}

/// Un problema encontrado, con un mensaje para mostrar al usuario.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(tag = "tipo", rename_all = "snake_case")]
pub enum Problema {
    VersionNoSoportada { version: u32 },
    IdRepetido { id: String },
    CableAComponenteInexistente { cable: String, componente: String },
    CableSobreSiMismo { cable: String },
}

impl Problema {
    /// Mensaje en castellano para el panel de fallas.
    pub fn mensaje(&self) -> String {
        match self {
            Problema::VersionNoSoportada { version } => {
                format!("El archivo usa la versión {version} del formato, que esta app no conoce.")
            }
            Problema::IdRepetido { id } => {
                format!("Hay dos componentes con el mismo identificador interno «{id}».")
            }
            Problema::CableAComponenteInexistente { cable, componente } => {
                format!("El cable «{cable}» va a un componente que no existe («{componente}»).")
            }
            Problema::CableSobreSiMismo { cable } => {
                format!("El cable «{cable}» empieza y termina en el mismo borne.")
            }
        }
    }
}

/// Revisa la coherencia del esquema y devuelve un resumen.
pub fn revisar(esquema: &Esquema) -> Resumen {
    let mut problemas = Vec::new();

    if esquema.version > VERSION_FORMATO {
        problemas.push(Problema::VersionNoSoportada {
            version: esquema.version,
        });
    }

    let mut ids = HashSet::new();
    for c in &esquema.componentes {
        if !ids.insert(c.id.as_str()) {
            problemas.push(Problema::IdRepetido { id: c.id.clone() });
        }
    }

    for cable in &esquema.cables {
        for punta in [&cable.desde, &cable.hasta] {
            if !ids.contains(punta.componente.as_str()) {
                problemas.push(Problema::CableAComponenteInexistente {
                    cable: cable.id.clone(),
                    componente: punta.componente.clone(),
                });
            }
        }
        if cable.desde == cable.hasta {
            problemas.push(Problema::CableSobreSiMismo {
                cable: cable.id.clone(),
            });
        }
    }

    Resumen {
        cantidad_componentes: esquema.componentes.len(),
        cantidad_cables: esquema.cables.len(),
        mensajes: problemas.iter().map(Problema::mensaje).collect(),
        problemas,
    }
}
