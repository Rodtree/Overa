//! Rótulos de bornes según IEC 60947 y qué bornes acepta cada tipo de componente.

use crate::esquema::TipoComponente;

/// Clase de un contacto: normal abierto o normal cerrado.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Clase {
    Na,
    Nc,
}

/// Un contacto auxiliar identificado por su número de orden y su clase.
///
/// Regla IEC 60947: el primer dígito es el número de orden y el segundo la
/// función: 1-2 normal cerrado, 3-4 normal abierto. Ej.: 13-14 NA, 21-22 NC.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Contacto {
    pub numero: u8,
    pub clase: Clase,
}

impl Contacto {
    /// Lee un rótulo como "13" o "22". Devuelve `None` si no es un contacto auxiliar.
    pub fn leer(borne: &str) -> Option<Contacto> {
        let b = borne.as_bytes();
        if b.len() != 2 || !(b'1'..=b'9').contains(&b[0]) {
            return None;
        }
        let clase = match b[1] {
            b'1' | b'2' => Clase::Nc,
            b'3' | b'4' => Clase::Na,
            _ => return None,
        };
        Some(Contacto {
            numero: b[0] - b'0',
            clase,
        })
    }

    /// Los dos bornes del contacto, por ejemplo ("13", "14").
    pub fn bornes(self) -> (String, String) {
        let (a, b) = match self.clase {
            Clase::Nc => (1, 2),
            Clase::Na => (3, 4),
        };
        (
            format!("{}{}", self.numero, a),
            format!("{}{}", self.numero, b),
        )
    }
}

/// Contacto temporizado de un temporizador (IEC 60947): segundo dígito 5-6
/// normal cerrado, 7-8 normal abierto. Ej.: 55-56 NC, 67-68 NA.
/// También se admite el conmutado 15-16 / 15-18 (común en 15).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct ContactoTemporizado {
    pub numero: u8,
    pub clase: Clase,
}

impl ContactoTemporizado {
    /// Lee un rótulo como "55" o "68". `None` si no es un contacto temporizado.
    pub fn leer(borne: &str) -> Option<ContactoTemporizado> {
        let b = borne.as_bytes();
        if b.len() != 2 || !(b'1'..=b'9').contains(&b[0]) {
            return None;
        }
        let clase = match b[1] {
            b'5' | b'6' => Clase::Nc,
            b'7' | b'8' => Clase::Na,
            _ => return None,
        };
        Some(ContactoTemporizado {
            numero: b[0] - b'0',
            clase,
        })
    }

    /// Bornes del contacto. El NA usa x7-x8, salvo que x7 no se use y x5 sí
    /// (contacto conmutado con común en x5).
    pub fn bornes(self, usado: impl Fn(&str) -> bool) -> (String, String) {
        let n = self.numero;
        match self.clase {
            Clase::Nc => (format!("{n}5"), format!("{n}6")),
            Clase::Na => {
                let comun = if !usado(&format!("{n}7")) && usado(&format!("{n}5")) {
                    5
                } else {
                    7
                };
                (format!("{n}{comun}"), format!("{n}8"))
            }
        }
    }
}

/// Polos principales de potencia.
pub const POLOS: [(&str, &str); 4] = [("1", "2"), ("3", "4"), ("5", "6"), ("7", "8")];

fn es_polo(b: &str) -> bool {
    matches!(b, "1" | "2" | "3" | "4" | "5" | "6")
}

/// Polos de 1 a 4 polos (el cuarto, 7-8, es el del neutro).
fn es_polo4(b: &str) -> bool {
    es_polo(b) || matches!(b, "7" | "8")
}

fn es_aux(b: &str) -> bool {
    Contacto::leer(b).is_some()
}

fn es_aux_de(b: &str, clase: Clase) -> bool {
    Contacto::leer(b).is_some_and(|c| c.clase == clase)
}

/// Resultado de preguntar si un borne existe en un tipo de componente.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Validez {
    Valido,
    Invalido,
}

/// ¿Existe este borne en este tipo de componente?
pub fn validez(tipo: TipoComponente, borne: &str) -> Validez {
    use TipoComponente as T;
    let ok = match tipo {
        T::AlimentacionTrifasica => matches!(borne, "L1" | "L2" | "L3" | "N" | "PE"),
        T::AlimentacionMonofasica => matches!(borne, "L" | "N" | "PE"),
        T::AlimentacionContinua => matches!(borne, "+" | "-"),
        T::InterruptorTermomagnetico
        | T::InterruptorDiferencial
        | T::InterruptorDiferencialTermomagnetico
        | T::Fusible => es_polo4(borne),
        T::Guardamotor => es_polo(borne) || es_aux(borne),
        T::ReleTermico => es_polo(borne) || matches!(borne, "95" | "96" | "97" | "98"),
        T::PulsadorNa => es_aux_de(borne, Clase::Na),
        T::PulsadorNc | T::PulsadorEmergencia => es_aux_de(borne, Clase::Nc),
        T::Selector | T::Sensor => es_aux(borne),
        T::Contactor => matches!(borne, "A1" | "A2") || es_polo4(borne) || es_aux(borne),
        T::Conmutador => es_aux_de(borne, Clase::Na),
        T::ConmutadorCruce => matches!(borne, "1" | "2" | "3" | "4"),
        T::Contador => {
            matches!(borne, "A1" | "A2" | "R1" | "R2" | "E" | "R" | "S") || es_aux(borne)
        }
        T::ReleAuxiliar => matches!(borne, "A1" | "A2") || es_aux(borne),
        T::ReleImpulso => matches!(borne, "A1" | "A2" | "E" | "S") || es_aux(borne),
        T::ReleFaltaFase | T::ReleSecuenciaFase => {
            matches!(borne, "L1" | "L2" | "L3") || es_aux(borne)
        }
        T::LuzPiloto => matches!(borne, "X1" | "X2"),
        T::Borne => true,
        // Contacto sin aparato dueño: acepta cualquier borne de contacto.
        T::Contacto => {
            es_polo4(borne) || es_aux(borne) || ContactoTemporizado::leer(borne).is_some()
        }
        // Bloques funcionales: entrada E y salida S (el contador, además, R para ponerlo en cero).
        T::TemporizadorConexion
        | T::TemporizadorDesconexion
        | T::TemporizadorConexionDesconexion
        | T::TemporizadorPulsoConexion
        | T::TemporizadorPulsoDesconexion
        | T::TemporizadorIntermitente => {
            matches!(borne, "A1" | "A2" | "E" | "S") || ContactoTemporizado::leer(borne).is_some()
        }
        T::TemporizadorEstrellaTriangulo => {
            matches!(borne, "A1" | "A2") || ContactoTemporizado::leer(borne).is_some()
        }
        // El enclavamiento mecánico no tiene bornes: vincula dos contactores.
        T::EnclavamientoMecanico => false,
        T::MotorTrifasico3Bornes => matches!(borne, "U1" | "V1" | "W1" | "PE"),
        T::MotorTrifasico6Bornes => {
            matches!(borne, "U1" | "V1" | "W1" | "U2" | "V2" | "W2" | "PE")
        }
        T::MotorMonofasico => matches!(borne, "U1" | "U2" | "PE"),
    };
    if ok {
        Validez::Valido
    } else {
        Validez::Invalido
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn lee_contactos_auxiliares() {
        assert_eq!(
            Contacto::leer("13"),
            Some(Contacto {
                numero: 1,
                clase: Clase::Na
            })
        );
        assert_eq!(
            Contacto::leer("22"),
            Some(Contacto {
                numero: 2,
                clase: Clase::Nc
            })
        );
        assert_eq!(Contacto::leer("95"), None);
        assert_eq!(Contacto::leer("A1"), None);
        assert_eq!(Contacto::leer("05"), None);
        assert_eq!(Contacto::leer("1"), None);
    }

    #[test]
    fn bornes_de_un_contacto() {
        let c = Contacto::leer("44").unwrap();
        assert_eq!(c.bornes(), ("43".to_string(), "44".to_string()));
    }

    #[test]
    fn valida_bornes_por_tipo() {
        use TipoComponente as T;
        assert_eq!(validez(T::Contactor, "A1"), Validez::Valido);
        assert_eq!(validez(T::Contactor, "95"), Validez::Invalido);
        assert_eq!(validez(T::ReleTermico, "95"), Validez::Valido);
        assert_eq!(validez(T::PulsadorNa, "13"), Validez::Valido);
        assert_eq!(validez(T::PulsadorNa, "11"), Validez::Invalido);
        assert_eq!(validez(T::MotorTrifasico3Bornes, "U1"), Validez::Valido);
        assert_eq!(validez(T::MotorTrifasico3Bornes, "U2"), Validez::Invalido);
        assert_eq!(validez(T::MotorTrifasico6Bornes, "W2"), Validez::Valido);
        assert_eq!(validez(T::Fusible, "5"), Validez::Valido);
        assert_eq!(validez(T::TemporizadorConexion, "67"), Validez::Valido);
        assert_eq!(validez(T::TemporizadorConexion, "13"), Validez::Invalido);
        assert_eq!(validez(T::EnclavamientoMecanico, "1"), Validez::Invalido);
    }

    #[test]
    fn contactos_temporizados() {
        let usados = ["55", "56", "67", "68"];
        let usado = |b: &str| usados.contains(&b);
        let nc = ContactoTemporizado::leer("56").unwrap();
        assert_eq!(nc.bornes(usado), ("55".into(), "56".into()));
        let na = ContactoTemporizado::leer("67").unwrap();
        assert_eq!(na.bornes(usado), ("67".into(), "68".into()));
        // Conmutado con común en 15.
        let usados = ["15", "16", "18"];
        let usado = |b: &str| usados.contains(&b);
        let na = ContactoTemporizado::leer("18").unwrap();
        assert_eq!(na.bornes(usado), ("15".into(), "18".into()));
    }
}
