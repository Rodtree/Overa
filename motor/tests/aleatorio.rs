//! Secuencias aleatorias de acciones sobre el arranque directo:
//! reglas que tienen que cumplirse siempre, apriete lo que apriete el usuario.

use motor::esquema::Esquema;
use motor::simulacion::{Accion, Simulador};
use proptest::prelude::*;

const ARRANQUE_DIRECTO: &str = include_str!("../../app/src/ejemplos/arranque-directo.json");

fn accion() -> impl Strategy<Value = Accion> {
    let nombre = prop_oneof![Just("S0"), Just("S1"), Just("F1"), Just("F2")];
    (0..5u8, nombre).prop_map(|(k, n)| {
        let nombre = n.to_string();
        match k {
            0 => Accion::Presionar { nombre },
            1 => Accion::Soltar { nombre },
            2 => Accion::Disparar { nombre },
            3 => Accion::Rearmar { nombre },
            _ => Accion::Alternar { nombre },
        }
    })
}

proptest! {
    #[test]
    fn el_contactor_nunca_queda_atraido_sin_condiciones(acciones in prop::collection::vec(accion(), 1..60)) {
        let esquema: Esquema = serde_json::from_str(ARRANQUE_DIRECTO).unwrap();
        let mut s = Simulador::nuevo(&esquema).unwrap();
        for a in &acciones {
            // Algunas acciones no aplican (p. ej. disparar un pulsador): deben dar error, no romper.
            let _ = s.accionar(a);
            s.avanzar(100);
            let km1 = s.aparato("KM1").unwrap();
            let s0 = s.aparato("S0").unwrap();
            let f1 = s.aparato("F1").unwrap();
            let f2 = s.aparato("F2").unwrap();
            prop_assert!(s.estado().fallas.is_empty());
            prop_assert_eq!(km1.activo, km1.energizado);
            if km1.energizado {
                prop_assert!(!s0.activo && !f1.disparado && !f2.disparado);
            }
            // El piloto de falla refleja exactamente el estado del térmico (si hay tensión).
            prop_assert_eq!(s.aparato("H2").unwrap().energizado, f1.disparado && !f2.disparado);
        }
    }
}
