//! Estado que la interfaz usa para dibujar contactos, cables y protecciones.

use motor::esquema::{Componente, Esquema, TipoComponente};
use motor::simulacion::{Accion, Potencial, Simulador};

use TipoComponente as T;

const ARRANQUE_DIRECTO: &str = include_str!("../../app/src/ejemplos/arranque-directo.json");
const INVERSION_DE_GIRO: &str = include_str!("../../app/src/ejemplos/inversion-de-giro.json");
const ESTRELLA_TRIANGULO: &str = include_str!("../../app/src/ejemplos/estrella-triangulo.json");

fn simulador_de_ejemplo(json: &str) -> Simulador {
    let esquema: Esquema = serde_json::from_str(json).expect("el ejemplo debe ser JSON válido");
    Simulador::nuevo(&esquema).expect("el ejemplo debe poder simularse")
}

fn potenciales(s: &Simulador, cable: &str) -> Vec<Potencial> {
    s.estado()
        .cables
        .into_iter()
        .find(|c| c.id == cable)
        .unwrap_or_else(|| panic!("no existe el cable {cable}"))
        .potenciales
}

fn verificar_potenciales_iniciales(
    nombre: &str,
    esquema: &Esquema,
    s: &Simulador,
    grupos: &[(Potencial, &str)],
) {
    for cable in &esquema.cables {
        let esperado: Vec<_> = grupos
            .iter()
            .find(|(_, ids)| ids.split_whitespace().any(|id| id == cable.id))
            .map(|(potencial, _)| *potencial)
            .into_iter()
            .collect();
        assert_eq!(
            potenciales(s, &cable.id),
            esperado,
            "potenciales iniciales del cable {} en {nombre}",
            cable.id
        );
    }
}

fn componente(id: &str, nombre: &str, tipo: TipoComponente) -> Componente {
    Componente {
        id: id.into(),
        tipo,
        nombre: nombre.into(),
        hoja: 1,
        x: 0.0,
        y: 0.0,
        rotacion: 0,
        parametros: Default::default(),
        simbolo: None,
        bornes: Vec::new(),
    }
}

fn simulador_vacio(componentes: Vec<Componente>) -> Simulador {
    Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes,
        cables: Vec::new(),
    })
    .expect("esquema válido")
}

fn activo(s: &Simulador, nombre: &str) -> bool {
    s.aparato(nombre).unwrap().activo
}

#[test]
fn los_tres_ejemplos_informan_potenciales_de_cables_abiertos_y_cerrados() {
    let casos = [
        ("arranque directo", ARRANQUE_DIRECTO, "w6"),
        ("inversión de giro", INVERSION_DE_GIRO, "w5"),
        ("estrella-triángulo", ESTRELLA_TRIANGULO, "w6"),
    ];
    let mapas = [
        (Potencial::L1, "w1 w2 w3 w4 w5 w9 w12 b1 b2 b3 b4 b5"),
        (Potencial::N, "w8 w11 w14 b8 b9 b10 b11"),
    ];
    let mapas_inversion = [
        (
            Potencial::L1,
            "w1 w2 w3 w4 w6 w10 w12 w16 w19 w22 b1 p1 b2 b3 p4 b4 b5 b6 b7 p7 b8 b9 b10 b21 b22",
        ),
        (Potencial::L2, "p2 p5 p8 b23 b24"),
        (Potencial::L3, "p3 p6 p9 b25 b26"),
        (Potencial::N, "w9 w15 w18 w21 w24 b13 b14 b15 b16 b17 b18"),
    ];
    let mapas_estrella = [
        (Potencial::L1, "w1 w2 w3 w4 w5 w22 b1 p1 b2 b3 p4 b4 b5 b6"),
        (Potencial::L2, "p2 p5"),
        (Potencial::L3, "p3 p6"),
        (
            Potencial::N,
            "w8 w10 w14 w18 w21 w24 b12 b13 b14 b15 b16 b17 b18",
        ),
    ];

    for (nombre, json, salida_pulsador) in casos {
        let esquema: Esquema = serde_json::from_str(json).expect("ejemplo JSON válido");
        let ids: Vec<_> = esquema.cables.iter().map(|c| c.id.as_str()).collect();
        let mut s = simulador_de_ejemplo(json);
        let estado = s.estado();
        let ids_estado: Vec<_> = estado.cables.iter().map(|c| c.id.as_str()).collect();
        assert_eq!(
            ids.len(),
            ids_estado.len(),
            "cantidad de cables en {nombre}"
        );
        for id in ids {
            assert_eq!(
                ids_estado.iter().filter(|&&actual| actual == id).count(),
                1,
                "el cable {id} debe aparecer exactamente una vez en EstadoCable de {nombre}"
            );
        }
        let grupos = match nombre {
            "arranque directo" => &mapas[..],
            "inversión de giro" => &mapas_inversion[..],
            _ => &mapas_estrella[..],
        };
        verificar_potenciales_iniciales(nombre, &esquema, &s, grupos);
        assert_eq!(
            potenciales(&s, "w1"),
            vec![Potencial::L1],
            "el cable w1 de {nombre} lleva L1"
        );
        assert_eq!(
            potenciales(&s, salida_pulsador),
            Vec::<Potencial>::new(),
            "el cable después de S1 está sin tensión en {nombre} mientras el pulsador está abierto"
        );

        s.accionar(&Accion::Presionar {
            nombre: "S1".into(),
        })
        .unwrap();
        s.avanzar(100);

        assert_eq!(
            potenciales(&s, salida_pulsador),
            vec![Potencial::L1],
            "el cable después de S1 recibe L1 al presionarlo en {nombre}"
        );
    }
}

#[test]
fn activo_refleja_el_estado_de_aparatos_manuales_y_protecciones() {
    let mut s = simulador_vacio(vec![
        componente("c1", "S1", T::PulsadorNa),
        componente("c2", "S3", T::PulsadorNc),
        componente("c3", "S0", T::PulsadorEmergencia),
        componente("c4", "S2", T::Selector),
        componente("c5", "F1", T::Fusible),
        componente("c6", "F2", T::ReleTermico),
        componente("c7", "Q1", T::InterruptorTermomagnetico),
        componente("c8", "Q2", T::Guardamotor),
    ]);

    assert!(!activo(&s, "S1"));
    assert!(!activo(&s, "S3"));
    assert!(!activo(&s, "S0"));
    assert!(!activo(&s, "S2"));
    assert!(!activo(&s, "F1"));
    assert!(!activo(&s, "F2"));
    assert!(activo(&s, "Q1"), "la termomagnética arranca cerrada");
    assert!(activo(&s, "Q2"), "el guardamotor arranca cerrado");

    s.accionar(&Accion::Presionar {
        nombre: "S1".into(),
    })
    .unwrap();
    assert!(activo(&s, "S1"));
    s.accionar(&Accion::Soltar {
        nombre: "S1".into(),
    })
    .unwrap();
    assert!(!activo(&s, "S1"));

    s.accionar(&Accion::Presionar {
        nombre: "S3".into(),
    })
    .unwrap();
    assert!(activo(&s, "S3"));
    s.accionar(&Accion::Soltar {
        nombre: "S3".into(),
    })
    .unwrap();
    assert!(!activo(&s, "S3"));

    s.accionar(&Accion::Alternar {
        nombre: "S0".into(),
    })
    .unwrap();
    assert!(activo(&s, "S0"));
    s.accionar(&Accion::Presionar {
        nombre: "S0".into(),
    })
    .unwrap();
    assert!(activo(&s, "S0"), "golpear una seta la deja enclavada");
    s.accionar(&Accion::Soltar {
        nombre: "S0".into(),
    })
    .unwrap();
    assert!(activo(&s, "S0"), "soltar la seta no la rearma");
    s.accionar(&Accion::Alternar {
        nombre: "S0".into(),
    })
    .unwrap();
    assert!(!activo(&s, "S0"));

    s.accionar(&Accion::Alternar {
        nombre: "S2".into(),
    })
    .unwrap();
    assert!(activo(&s, "S2"));
    s.accionar(&Accion::Alternar {
        nombre: "S2".into(),
    })
    .unwrap();
    assert!(!activo(&s, "S2"));

    for interruptor in ["Q1", "Q2"] {
        s.accionar(&Accion::Alternar {
            nombre: interruptor.into(),
        })
        .unwrap();
        assert!(!activo(&s, interruptor), "{interruptor} abre al alternarlo");
        s.accionar(&Accion::Alternar {
            nombre: interruptor.into(),
        })
        .unwrap();
        assert!(
            activo(&s, interruptor),
            "{interruptor} cierra al alternarlo"
        );
    }

    for proteccion in ["F1", "F2", "Q1", "Q2"] {
        s.accionar(&Accion::Disparar {
            nombre: proteccion.into(),
        })
        .unwrap();
        assert!(
            s.aparato(proteccion).unwrap().disparado,
            "{proteccion} debe quedar disparada"
        );
        assert_eq!(
            activo(&s, proteccion),
            matches!(proteccion, "F1" | "F2"),
            "fusible y relé térmico representan el disparo con activo=true; Q1 y Q2 abren"
        );
    }

    for proteccion in ["F1", "F2", "Q1", "Q2"] {
        s.accionar(&Accion::Rearmar {
            nombre: proteccion.into(),
        })
        .unwrap();
        assert!(
            !s.aparato(proteccion).unwrap().disparado,
            "{proteccion} debe quedar rearmada"
        );
        assert_eq!(
            activo(&s, proteccion),
            matches!(proteccion, "Q1" | "Q2"),
            "el relé térmico y el fusible rearmados no conducen; la termomagnética y el guardamotor quedan cerrados"
        );
    }
}
