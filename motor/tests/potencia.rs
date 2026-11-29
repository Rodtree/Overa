//! Circuitos de prueba del bloque 3: motores, sentido de giro, conexiones y protecciones.

use motor::esquema::{Cable, Componente, Esquema, PuntoConexion, TipoComponente};
use motor::simulacion::{
    Accion, Advertencia, ConexionMotor, Marcha, MotivoDisparo, Simulador, RETARDO_FALTA_DE_FASE_MS,
};

use TipoComponente as T;

// --- Armado de esquemas de prueba ------------------------------------------
// Cada aparato es un único componente cuyo id es su designación. La red es
// trifásica con neutro y se llama RED.

struct Armado {
    componentes: Vec<Componente>,
    cables: Vec<Cable>,
}

impl Armado {
    fn new() -> Self {
        let mut a = Armado {
            componentes: vec![],
            cables: vec![],
        };
        a.aparato(T::AlimentacionTrifasica, "RED");
        a
    }

    fn aparato(&mut self, tipo: TipoComponente, nombre: &str) -> &mut Self {
        self.componentes.push(Componente {
            id: nombre.into(),
            tipo,
            nombre: nombre.into(),
            hoja: 1,
            x: 0.0,
            y: 0.0,
            rotacion: 0,
            parametros: Default::default(),
            simbolo: None,
            bornes: Vec::new(),
        });
        self
    }

    /// Cable entre "APARATO:borne" y "APARATO:borne".
    fn cable(&mut self, desde: &str, hasta: &str) -> &mut Self {
        let punto = |s: &str| {
            let (c, b) = s.split_once(':').expect("formato APARATO:borne");
            PuntoConexion {
                componente: c.into(),
                borne: b.into(),
            }
        };
        let id = format!("w{}", self.cables.len() + 1);
        self.cables.push(Cable {
            id,
            desde: punto(desde),
            hasta: punto(hasta),
            puntos: Vec::new(),
        });
        self
    }

    /// Varios cables de una vez: pares (desde, hasta).
    fn cables(&mut self, pares: &[(&str, &str)]) -> &mut Self {
        for (a, b) in pares {
            self.cable(a, b);
        }
        self
    }

    fn simular(&self) -> Simulador {
        let esquema = Esquema {
            version: 1,
            titulo: String::new(),
            componentes: self.componentes.clone(),
            cables: self.cables.clone(),
        };
        Simulador::nuevo(&esquema).expect("el esquema de prueba debe poder simularse")
    }
}

fn marcha(s: &Simulador, n: &str) -> Marcha {
    s.aparato(n).unwrap().motor.unwrap().marcha
}

fn conexion(s: &Simulador, n: &str) -> Option<ConexionMotor> {
    s.aparato(n).unwrap().motor.unwrap().conexion
}

fn alternar(s: &mut Simulador, n: &str) {
    s.accionar(&Accion::Alternar { nombre: n.into() }).unwrap();
    s.avanzar(100);
}

// --- Motores conectados directo a la red -------------------------------------

#[test]
fn motor_de_3_bornes_gira_segun_la_secuencia() {
    let mut a = Armado::new();
    a.aparato(T::MotorTrifasico3Bornes, "M1").cables(&[
        ("RED:L1", "M1:U1"),
        ("RED:L2", "M1:V1"),
        ("RED:L3", "M1:W1"),
    ]);
    let s = a.simular();
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    assert!(s.aparato("M1").unwrap().activo);
    assert_eq!(
        conexion(&s, "M1"),
        None,
        "un motor de 3 bornes no informa conexión"
    );

    // Invertir dos fases invierte el giro.
    let mut a = Armado::new();
    a.aparato(T::MotorTrifasico3Bornes, "M1").cables(&[
        ("RED:L2", "M1:U1"),
        ("RED:L1", "M1:V1"),
        ("RED:L3", "M1:W1"),
    ]);
    assert_eq!(marcha(&a.simular(), "M1"), Marcha::Antihorario);
}

#[test]
fn motor_sin_tension_esta_detenido() {
    let mut a = Armado::new();
    a.aparato(T::MotorTrifasico3Bornes, "M1");
    let s = a.simular();
    assert_eq!(marcha(&s, "M1"), Marcha::Detenido);
    assert!(!s.aparato("M1").unwrap().energizado);
    assert!(s.estado().advertencias.is_empty());
}

#[test]
fn motor_con_dos_fases_queda_en_falta_de_fase() {
    let mut a = Armado::new();
    a.aparato(T::MotorTrifasico3Bornes, "M1")
        .cables(&[("RED:L1", "M1:U1"), ("RED:L2", "M1:V1")]);
    let s = a.simular();
    assert_eq!(marcha(&s, "M1"), Marcha::FaltaDeFase);
    assert!(s.aparato("M1").unwrap().energizado);
    assert!(!s.aparato("M1").unwrap().activo, "no gira");
    assert_eq!(
        s.estado().advertencias,
        vec![Advertencia::FaltaDeFase {
            nombre: "M1".into()
        }]
    );
}

#[test]
fn motor_de_6_bornes_en_estrella_y_en_triangulo() {
    let mut a = Armado::new();
    a.aparato(T::MotorTrifasico6Bornes, "M1").cables(&[
        ("RED:L1", "M1:U1"),
        ("RED:L2", "M1:V1"),
        ("RED:L3", "M1:W1"),
        ("M1:U2", "M1:V2"),
        ("M1:V2", "M1:W2"),
    ]);
    let s = a.simular();
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    assert_eq!(conexion(&s, "M1"), Some(ConexionMotor::Estrella));

    // Triángulo: U1-W2, V1-U2, W1-V2.
    let mut a = Armado::new();
    a.aparato(T::MotorTrifasico6Bornes, "M1").cables(&[
        ("RED:L1", "M1:U1"),
        ("RED:L2", "M1:V1"),
        ("RED:L3", "M1:W1"),
        ("M1:U1", "M1:W2"),
        ("M1:V1", "M1:U2"),
        ("M1:W1", "M1:V2"),
    ]);
    let s = a.simular();
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    assert_eq!(conexion(&s, "M1"), Some(ConexionMotor::Triangulo));
}

#[test]
fn motor_de_6_bornes_con_un_devanado_abierto_no_gira() {
    let mut a = Armado::new();
    a.aparato(T::MotorTrifasico6Bornes, "M1").cables(&[
        ("RED:L1", "M1:U1"),
        ("RED:L2", "M1:V1"),
        ("RED:L3", "M1:W1"),
        ("M1:U2", "M1:V2"), // W2 queda sin unir a la estrella
    ]);
    assert_eq!(marcha(&a.simular(), "M1"), Marcha::FaltaDeFase);
}

#[test]
fn motor_monofasico() {
    let mut a = Armado::new();
    a.aparato(T::MotorMonofasico, "M1")
        .cables(&[("RED:L1", "M1:U1"), ("RED:N", "M1:U2")]);
    let s = a.simular();
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    assert!(s.estado().advertencias.is_empty());

    let mut a = Armado::new();
    a.aparato(T::MotorMonofasico, "M1")
        .cables(&[("RED:L1", "M1:U1"), ("RED:L2", "M1:U2")]);
    let s = a.simular();
    assert_eq!(
        s.estado().advertencias,
        vec![Advertencia::TensionIncorrecta {
            nombre: "M1".into(),
            aplicada: 380,
            nominal: 220
        }]
    );
}

// --- Protecciones -------------------------------------------------------------

/// Red → Q1 (termomagnética) → F1 (fusibles) → F2 (relé térmico) → M1,
/// con un selector S9 que puede juntar dos fases después de los fusibles
/// y un piloto H1 alimentado desde la salida de Q1.
fn circuito_protegido() -> Armado {
    let mut a = Armado::new();
    a.aparato(T::InterruptorTermomagnetico, "Q1")
        .aparato(T::Fusible, "F1")
        .aparato(T::ReleTermico, "F2")
        .aparato(T::MotorTrifasico3Bornes, "M1")
        .aparato(T::Selector, "S9")
        .aparato(T::LuzPiloto, "H1")
        .cables(&[
            ("RED:L1", "Q1:1"),
            ("RED:L2", "Q1:3"),
            ("RED:L3", "Q1:5"),
            ("Q1:2", "F1:1"),
            ("Q1:4", "F1:3"),
            ("Q1:6", "F1:5"),
            ("F1:2", "F2:1"),
            ("F1:4", "F2:3"),
            ("F1:6", "F2:5"),
            ("F2:2", "M1:U1"),
            ("F2:4", "M1:V1"),
            ("F2:6", "M1:W1"),
            ("F1:2", "S9:13"),
            ("S9:14", "F1:4"),
            ("Q1:2", "H1:X1"),
            ("H1:X2", "RED:N"),
        ]);
    a
}

#[test]
fn cortocircuito_hace_disparar_la_proteccion_mas_cercana() {
    let mut s = circuito_protegido().simular();
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);

    alternar(&mut s, "S9");
    let est = s.estado();
    assert!(est.fallas.is_empty(), "la protección corta el corto");
    assert!(s.aparato("F1").unwrap().disparado, "disparan los fusibles");
    assert!(
        !s.aparato("Q1").unwrap().disparado,
        "la termomagnética aguas arriba no"
    );
    assert!(
        s.aparato("H1").unwrap().energizado,
        "lo que cuelga de Q1 sigue con tensión"
    );
    assert_eq!(marcha(&s, "M1"), Marcha::Detenido);
    assert!(est.advertencias.contains(&Advertencia::Disparo {
        nombre: "F1".into(),
        motivo: MotivoDisparo::Cortocircuito
    }));
    assert!(est.mensajes_advertencias[0].contains("cortocircuito"));
}

#[test]
fn reponer_con_la_falla_presente_vuelve_a_disparar() {
    let mut s = circuito_protegido().simular();
    alternar(&mut s, "S9");
    s.accionar(&Accion::Rearmar {
        nombre: "F1".into(),
    })
    .unwrap();
    assert!(s.aparato("F1").unwrap().disparado);

    // Sacada la falla, se repone y el motor vuelve a girar.
    alternar(&mut s, "S9");
    s.accionar(&Accion::Rearmar {
        nombre: "F1".into(),
    })
    .unwrap();
    assert!(!s.aparato("F1").unwrap().disparado);
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    assert!(s.estado().advertencias.is_empty());
}

#[test]
fn falta_de_fase_hace_disparar_el_termico_a_su_tiempo() {
    let mut a = circuito_protegido();
    // Se quema solo el fusible de una fase: lo simulamos sacando el cable de L3.
    a.cables.retain(|c| c.desde.borne != "L3");
    let mut s = a.simular();
    assert_eq!(marcha(&s, "M1"), Marcha::FaltaDeFase);

    s.avanzar(RETARDO_FALTA_DE_FASE_MS - 1);
    assert!(!s.aparato("F2").unwrap().disparado, "todavía no");
    assert_eq!(s.proximo_evento(), Some(RETARDO_FALTA_DE_FASE_MS));
    s.avanzar(1);
    assert!(s.aparato("F2").unwrap().disparado);
    assert!(s.estado().advertencias.contains(&Advertencia::Disparo {
        nombre: "F2".into(),
        motivo: MotivoDisparo::FaltaDeFase
    }));
}

#[test]
fn si_la_falta_de_fase_se_corrige_a_tiempo_el_termico_no_dispara() {
    let mut a = circuito_protegido();
    a.aparato(T::Selector, "S8");
    // L3 llega a Q1 solo a través de S8.
    for c in &mut a.cables {
        if c.desde.borne == "L3" {
            c.desde.componente = "S8".into();
            c.desde.borne = "14".into();
        }
    }
    a.cable("RED:L3", "S8:13");
    let mut s = a.simular();
    assert_eq!(marcha(&s, "M1"), Marcha::FaltaDeFase);
    s.avanzar(1000);
    alternar(&mut s, "S8");
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    s.avanzar(10_000);
    assert!(!s.aparato("F2").unwrap().disparado);
}

#[test]
fn inversion_sin_enclavamiento_dispara_la_termomagnetica() {
    // Potencia: Q1 → KM1 (directo) y KM2 (invierte L1 con L3) → M1.
    // Mando: cada contactor se maneja con un selector, sin enclavamientos.
    let mut a = Armado::new();
    a.aparato(T::InterruptorTermomagnetico, "Q1")
        .aparato(T::Contactor, "KM1")
        .aparato(T::Contactor, "KM2")
        .aparato(T::MotorTrifasico3Bornes, "M1")
        .aparato(T::Fusible, "F3")
        .aparato(T::Selector, "S1")
        .aparato(T::Selector, "S2")
        .cables(&[
            ("RED:L1", "Q1:1"),
            ("RED:L2", "Q1:3"),
            ("RED:L3", "Q1:5"),
            ("Q1:2", "KM1:1"),
            ("Q1:4", "KM1:3"),
            ("Q1:6", "KM1:5"),
            ("KM1:2", "M1:U1"),
            ("KM1:4", "M1:V1"),
            ("KM1:6", "M1:W1"),
            ("Q1:2", "KM2:1"),
            ("Q1:4", "KM2:3"),
            ("Q1:6", "KM2:5"),
            ("KM2:2", "M1:W1"),
            ("KM2:4", "M1:V1"),
            ("KM2:6", "M1:U1"),
            ("RED:L1", "F3:1"),
            ("F3:2", "S1:13"),
            ("S1:14", "KM1:A1"),
            ("KM1:A2", "RED:N"),
            ("F3:2", "S2:13"),
            ("S2:14", "KM2:A1"),
            ("KM2:A2", "RED:N"),
        ]);
    let mut s = a.simular();
    alternar(&mut s, "S1");
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    alternar(&mut s, "S1");
    alternar(&mut s, "S2");
    assert_eq!(marcha(&s, "M1"), Marcha::Antihorario);

    // Con los dos cerrados se juntan L1 y L3: dispara Q1, no el fusible del mando.
    alternar(&mut s, "S1");
    assert!(s.aparato("Q1").unwrap().disparado);
    assert!(!s.aparato("F3").unwrap().disparado);
    assert_eq!(marcha(&s, "M1"), Marcha::Detenido);
    assert!(s.estado().fallas.is_empty());
}

// --- Ejemplos de la app ---------------------------------------------------------

fn ejemplo(json: &str) -> Simulador {
    let esquema: Esquema = serde_json::from_str(json).unwrap();
    Simulador::nuevo(&esquema).expect("el ejemplo debe poder simularse")
}

fn pulsar(s: &mut Simulador, n: &str) {
    s.accionar(&Accion::Presionar { nombre: n.into() }).unwrap();
    s.avanzar(100);
    s.accionar(&Accion::Soltar { nombre: n.into() }).unwrap();
    s.avanzar(100);
}

#[test]
fn ejemplo_estrella_triangulo_arranca_en_estrella_y_pasa_a_triangulo() {
    let mut s = ejemplo(include_str!(
        "../../app/src/ejemplos/estrella-triangulo.json"
    ));
    assert_eq!(marcha(&s, "M1"), Marcha::Detenido);
    pulsar(&mut s, "S1");
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    assert_eq!(conexion(&s, "M1"), Some(ConexionMotor::Estrella));

    s.avanzar(4000);
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    assert_eq!(conexion(&s, "M1"), Some(ConexionMotor::Triangulo));
    assert!(s.estado().fallas.is_empty());
    assert!(s.estado().advertencias.is_empty());

    pulsar(&mut s, "S0");
    assert_eq!(marcha(&s, "M1"), Marcha::Detenido);
}

#[test]
fn ejemplo_estrella_triangulo_nunca_pasa_por_un_corto() {
    let mut s = ejemplo(include_str!(
        "../../app/src/ejemplos/estrella-triangulo.json"
    ));
    pulsar(&mut s, "S1");
    // Milisegundo a milisegundo durante la transición.
    for _ in 0..5000 {
        s.avanzar(1);
        assert!(!s.aparato("Q1").unwrap().disparado);
        assert!(s.estado().fallas.is_empty());
    }
}

#[test]
fn ejemplo_inversion_de_giro() {
    let mut s = ejemplo(include_str!(
        "../../app/src/ejemplos/inversion-de-giro.json"
    ));
    pulsar(&mut s, "S1");
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);
    assert!(s.aparato("H1").unwrap().energizado);

    // Con KM1 cerrado, S2 no hace nada (enclavamiento).
    pulsar(&mut s, "S2");
    assert_eq!(marcha(&s, "M1"), Marcha::Horario);

    pulsar(&mut s, "S0");
    pulsar(&mut s, "S2");
    assert_eq!(marcha(&s, "M1"), Marcha::Antihorario);
    assert!(s.aparato("H2").unwrap().energizado);
    assert!(s.estado().fallas.is_empty());
}

#[test]
fn ejemplo_inversion_fusible_quemado_y_termico() {
    let mut s = ejemplo(include_str!(
        "../../app/src/ejemplos/inversion-de-giro.json"
    ));
    pulsar(&mut s, "S1");
    s.accionar(&Accion::Disparar {
        nombre: "F5".into(),
    })
    .unwrap();
    s.avanzar(100);
    assert_eq!(marcha(&s, "M1"), Marcha::FaltaDeFase);
    s.avanzar(RETARDO_FALTA_DE_FASE_MS);
    assert!(s.aparato("F1").unwrap().disparado, "el térmico dispara");
    s.avanzar(100);
    assert!(!s.aparato("KM1").unwrap().activo, "95-96 corta el mando");
    assert_eq!(marcha(&s, "M1"), Marcha::Detenido);
    assert!(
        s.aparato("H3").unwrap().energizado,
        "piloto de falla por 97-98"
    );
}
