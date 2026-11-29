//! Circuitos de prueba del bloque 2: retardos, temporizadores y enclavamientos.

use motor::esquema::{Cable, Componente, Esquema, Parametros, PuntoConexion, TipoComponente};
use motor::simulacion::{Accion, Advertencia, Simulador, RETARDO_APERTURA_MS, RETARDO_CIERRE_MS};

use TipoComponente as T;

// --- Armado de esquemas de prueba ------------------------------------------
// Cada aparato es un único componente cuyo id es su designación.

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
        a.aparato(T::AlimentacionMonofasica, "RED");
        a
    }

    fn aparato(&mut self, tipo: TipoComponente, nombre: &str) -> &mut Self {
        self.con_parametros(tipo, nombre, Parametros::default())
    }

    fn con_parametros(&mut self, tipo: TipoComponente, nombre: &str, p: Parametros) -> &mut Self {
        self.componentes.push(Componente {
            id: nombre.into(),
            tipo,
            nombre: nombre.into(),
            hoja: 1,
            x: 0.0,
            y: 0.0,
            rotacion: 0,
            parametros: p,
            simbolo: None,
            bornes: Vec::new(),
        });
        self
    }

    fn temporizador(&mut self, tipo: TipoComponente, nombre: &str, ms: u32) -> &mut Self {
        self.con_parametros(
            tipo,
            nombre,
            Parametros {
                retardo_ms: Some(ms),
                ..Default::default()
            },
        )
    }

    fn enclavamiento(&mut self, nombre: &str, a: &str, b: &str) -> &mut Self {
        self.con_parametros(
            T::EnclavamientoMecanico,
            nombre,
            Parametros {
                vincula: vec![a.into(), b.into()],
                ..Default::default()
            },
        )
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

    fn simular(&self) -> Simulador {
        let esquema = Esquema {
            version: 1,
            titulo: String::new(),
            componentes: self.componentes.clone(),
            cables: self.cables.clone(),
        };
        match Simulador::nuevo(&esquema) {
            Ok(s) => s,
            Err(e) => panic!(
                "esquema inválido: {:?}",
                e.iter().map(|e| e.mensaje()).collect::<Vec<_>>()
            ),
        }
    }
}

fn hacer(s: &mut Simulador, a: Accion) {
    s.accionar(&a).unwrap();
}
fn presionar(s: &mut Simulador, n: &str) {
    hacer(s, Accion::Presionar { nombre: n.into() });
}
fn soltar(s: &mut Simulador, n: &str) {
    hacer(s, Accion::Soltar { nombre: n.into() });
}
fn alternar(s: &mut Simulador, n: &str) {
    hacer(s, Accion::Alternar { nombre: n.into() });
}
/// Pulsar y soltar con 100 ms de por medio y 100 ms después.
fn pulsar(s: &mut Simulador, n: &str) {
    presionar(s, n);
    s.avanzar(100);
    soltar(s, n);
    s.avanzar(100);
}
fn activo(s: &Simulador, n: &str) -> bool {
    s.aparato(n).unwrap().activo
}
fn energizado(s: &Simulador, n: &str) -> bool {
    s.aparato(n).unwrap().energizado
}

// --- Retardo de contactores --------------------------------------------------

#[test]
fn el_contactor_tarda_en_cerrar_y_en_abrir() {
    let mut a = Armado::new();
    a.aparato(T::PulsadorNa, "S1")
        .aparato(T::Contactor, "KM1")
        .cable("RED:L", "S1:13")
        .cable("S1:14", "KM1:A1")
        .cable("KM1:A2", "RED:N");
    let mut s = a.simular();

    presionar(&mut s, "S1");
    assert!(
        energizado(&s, "KM1"),
        "la bobina recibe tensión al instante"
    );
    assert!(!activo(&s, "KM1"), "pero el contactor todavía no cerró");
    s.avanzar(RETARDO_CIERRE_MS - 1);
    assert!(!activo(&s, "KM1"));
    s.avanzar(1);
    assert!(activo(&s, "KM1"), "cierra a los {RETARDO_CIERRE_MS} ms");

    soltar(&mut s, "S1");
    s.avanzar(RETARDO_APERTURA_MS - 1);
    assert!(activo(&s, "KM1"));
    s.avanzar(1);
    assert!(!activo(&s, "KM1"), "abre a los {RETARDO_APERTURA_MS} ms");
}

#[test]
fn un_toque_mas_corto_que_el_retardo_no_alcanza_a_cerrar() {
    let mut a = Armado::new();
    a.aparato(T::PulsadorNa, "S1")
        .aparato(T::Contactor, "KM1")
        .cable("RED:L", "S1:13")
        .cable("S1:14", "KM1:A1")
        .cable("KM1:A2", "RED:N");
    let mut s = a.simular();
    presionar(&mut s, "S1");
    s.avanzar(5);
    soltar(&mut s, "S1");
    s.avanzar(1000);
    assert!(!activo(&s, "KM1"));
    assert_eq!(s.tiempo_ms(), 1005);
}

// --- Temporizadores -----------------------------------------------------------

fn circuito_temporizador(tipo: TipoComponente) -> Simulador {
    let mut a = Armado::new();
    a.aparato(T::Selector, "S1")
        .temporizador(tipo, "KT1", 3000)
        .aparato(T::LuzPiloto, "H1")
        .aparato(T::LuzPiloto, "H2")
        .cable("RED:L", "S1:13")
        .cable("S1:14", "KT1:A1")
        .cable("KT1:A2", "RED:N")
        // 67-68: NA temporizado → H1
        .cable("RED:L", "KT1:67")
        .cable("KT1:68", "H1:X1")
        .cable("H1:X2", "RED:N")
        // 55-56: NC temporizado → H2
        .cable("RED:L", "KT1:55")
        .cable("KT1:56", "H2:X1")
        .cable("H2:X2", "RED:N");
    a.simular()
}

#[test]
fn temporizador_a_la_conexion() {
    let mut s = circuito_temporizador(T::TemporizadorConexion);
    assert!(!energizado(&s, "H1"));
    assert!(energizado(&s, "H2"), "55-56 es NC");

    alternar(&mut s, "S1");
    s.avanzar(1500);
    let kt = s.aparato("KT1").unwrap();
    assert!(!kt.activo);
    assert!(
        (kt.progreso.unwrap() - 0.5).abs() < 0.01,
        "a mitad de tiempo, progreso 0,5"
    );

    s.avanzar(1499);
    assert!(!energizado(&s, "H1"), "todavía no venció");
    s.avanzar(1);
    assert!(energizado(&s, "H1"), "67-68 cierra a los 3 s");
    assert!(!energizado(&s, "H2"), "55-56 abre a los 3 s");
    assert_eq!(s.aparato("KT1").unwrap().progreso, None);

    alternar(&mut s, "S1");
    assert!(
        !energizado(&s, "H1"),
        "al quitar tensión vuelve al instante"
    );
    assert!(energizado(&s, "H2"));
}

#[test]
fn temporizador_a_la_conexion_se_reinicia_si_se_corta_antes() {
    let mut s = circuito_temporizador(T::TemporizadorConexion);
    alternar(&mut s, "S1");
    s.avanzar(2000);
    alternar(&mut s, "S1");
    s.avanzar(100);
    alternar(&mut s, "S1");
    s.avanzar(2999);
    assert!(!energizado(&s, "H1"), "la cuenta empezó de nuevo");
    s.avanzar(1);
    assert!(energizado(&s, "H1"));
}

#[test]
fn temporizador_a_la_desconexion() {
    let mut s = circuito_temporizador(T::TemporizadorDesconexion);
    alternar(&mut s, "S1");
    assert!(
        energizado(&s, "H1"),
        "conmuta al instante al recibir tensión"
    );
    s.avanzar(10_000);
    assert!(energizado(&s, "H1"));

    alternar(&mut s, "S1");
    s.avanzar(2999);
    assert!(energizado(&s, "H1"), "sigue 3 s después de quitar tensión");
    s.avanzar(1);
    assert!(!energizado(&s, "H1"));
    assert!(energizado(&s, "H2"));
}

// --- Inversión de giro ---------------------------------------------------------

/// Mando de inversión: S0 parada, S1 derecha (KM1), S2 izquierda (KM2).
fn inversion(enclavamiento_electrico: bool, enclavamiento_mecanico: bool) -> Simulador {
    let mut a = Armado::new();
    a.aparato(T::PulsadorNc, "S0")
        .aparato(T::PulsadorNa, "S1")
        .aparato(T::PulsadorNa, "S2")
        .aparato(T::Contactor, "KM1")
        .aparato(T::Contactor, "KM2")
        .cable("RED:L", "S0:11")
        // Derecha
        .cable("S0:12", "S1:13")
        .cable("S0:12", "KM1:13")
        .cable("S1:14", "KM1:14")
        // Izquierda
        .cable("S0:12", "S2:13")
        .cable("S0:12", "KM2:13")
        .cable("S2:14", "KM2:14")
        .cable("KM1:A2", "RED:N")
        .cable("KM2:A2", "RED:N");
    if enclavamiento_electrico {
        a.cable("KM1:14", "KM2:21")
            .cable("KM2:22", "KM1:A1")
            .cable("KM2:14", "KM1:21")
            .cable("KM1:22", "KM2:A1");
    } else {
        a.cable("KM1:14", "KM1:A1").cable("KM2:14", "KM2:A1");
    }
    if enclavamiento_mecanico {
        a.enclavamiento("EM1", "KM1", "KM2");
    }
    a.simular()
}

#[test]
fn inversion_con_doble_enclavamiento() {
    let mut s = inversion(true, true);
    pulsar(&mut s, "S1");
    assert!(activo(&s, "KM1"));

    pulsar(&mut s, "S2");
    assert!(activo(&s, "KM1"), "S2 con KM1 en marcha no hace nada");
    assert!(
        !energizado(&s, "KM2"),
        "el NC de KM1 no deja llegar tensión a KM2"
    );

    pulsar(&mut s, "S0");
    assert!(!activo(&s, "KM1"));
    pulsar(&mut s, "S2");
    assert!(activo(&s, "KM2"), "después de parar, S2 invierte");
    assert!(!activo(&s, "KM1"));
}

#[test]
fn enclavamiento_mecanico_solo_bloquea_y_avisa() {
    let mut s = inversion(false, true);
    pulsar(&mut s, "S1");
    assert!(activo(&s, "KM1"));

    presionar(&mut s, "S2");
    s.avanzar(100);
    let km2 = s.aparato("KM2").unwrap();
    assert!(
        km2.energizado,
        "sin enclavamiento eléctrico la bobina recibe tensión"
    );
    assert!(!km2.activo, "pero el mecánico no lo deja cerrar");
    assert!(km2.bloqueado);
    assert!(s.estado().advertencias.contains(&Advertencia::Bloqueado {
        nombre: "KM2".into()
    }));
    soltar(&mut s, "S2");
    s.avanzar(100);
    assert!(!s.aparato("KM2").unwrap().bloqueado);
}

#[test]
fn enclavamiento_mecanico_libera_al_abrir_el_otro() {
    let mut s = inversion(false, true);
    pulsar(&mut s, "S1");
    // S2 mantenido: KM2 queda bloqueado mientras KM1 esté cerrado.
    presionar(&mut s, "S2");
    s.avanzar(100);
    assert!(!activo(&s, "KM2"));
    // S0 corta la retención de KM1; S2 sigue apretado pero también pasa por S0.
    presionar(&mut s, "S0");
    s.avanzar(100);
    soltar(&mut s, "S0");
    s.avanzar(100);
    assert!(!activo(&s, "KM1"));
    assert!(
        activo(&s, "KM2"),
        "liberado el bloqueo, KM2 cierra con S2 aún apretado"
    );
}

#[test]
fn sin_ningun_enclavamiento_ambos_cierran() {
    // Sin enclavamientos, los dos contactores pueden cerrar a la vez: en el
    // bloque 3, con el circuito de potencia, eso será un cortocircuito entre fases.
    let mut s = inversion(false, false);
    pulsar(&mut s, "S1");
    pulsar(&mut s, "S2");
    assert!(activo(&s, "KM1") && activo(&s, "KM2"));
}

#[test]
fn enclavamiento_con_un_solo_contactor_se_rechaza() {
    let mut a = Armado::new();
    a.aparato(T::Contactor, "KM1")
        .enclavamiento("EM1", "KM1", "KM9");
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: a.componentes.clone(),
        cables: a.cables.clone(),
    };
    let errores = Simulador::nuevo(&esquema).err().unwrap();
    assert!(errores[0].mensaje().contains("EM1"));
}

// --- Estrella-triángulo (mando) --------------------------------------------------

fn estrella_triangulo() -> Simulador {
    let mut a = Armado::new();
    a.aparato(T::PulsadorNc, "S0")
        .aparato(T::PulsadorNa, "S1")
        .aparato(T::Contactor, "KM1") // línea
        .aparato(T::Contactor, "KM2") // estrella
        .aparato(T::Contactor, "KM3") // triángulo
        .temporizador(T::TemporizadorConexion, "KT1", 4000)
        .cable("RED:L", "S0:11")
        .cable("S0:12", "S1:13")
        .cable("S0:12", "KM1:13")
        .cable("S1:14", "KM1:14")
        .cable("KM1:14", "KM1:A1")
        .cable("KM1:A2", "RED:N")
        .cable("KM1:14", "KT1:A1")
        .cable("KT1:A2", "RED:N")
        // Estrella: KT1 55-56 (NC temporizado) y enclavamiento con KM3 21-22
        .cable("KM1:14", "KT1:55")
        .cable("KT1:56", "KM3:21")
        .cable("KM3:22", "KM2:A1")
        .cable("KM2:A2", "RED:N")
        // Triángulo: KT1 67-68 (NA temporizado) y enclavamiento con KM2 31-32
        .cable("KM1:14", "KT1:67")
        .cable("KT1:68", "KM2:31")
        .cable("KM2:32", "KM3:A1")
        .cable("KM3:A2", "RED:N")
        .enclavamiento("EM1", "KM2", "KM3");
    a.simular()
}

#[test]
fn estrella_triangulo_arranca_en_estrella_y_pasa_a_triangulo() {
    let mut s = estrella_triangulo();
    presionar(&mut s, "S1");
    s.avanzar(100);
    soltar(&mut s, "S1");
    assert!(
        activo(&s, "KM1") && activo(&s, "KM2"),
        "arranca en estrella"
    );
    assert!(!activo(&s, "KM3"));

    // Recorrer ms a ms la transición: nunca estrella y triángulo juntos.
    let mut vio_triangulo = false;
    for _ in 0..4500 {
        s.avanzar(1);
        assert!(
            !(activo(&s, "KM2") && activo(&s, "KM3")),
            "estrella y triángulo cerrados a la vez en t = {} ms",
            s.tiempo_ms()
        );
        vio_triangulo |= activo(&s, "KM3");
    }
    assert!(vio_triangulo);
    assert!(activo(&s, "KM1") && activo(&s, "KM3") && !activo(&s, "KM2"));
    assert!(s.estado().fallas.is_empty());

    pulsar(&mut s, "S0");
    assert!(!activo(&s, "KM1") && !activo(&s, "KM2") && !activo(&s, "KM3"));
}

#[test]
fn estrella_triangulo_pasa_cerca_del_tiempo_ajustado() {
    let mut s = estrella_triangulo();
    presionar(&mut s, "S1");
    s.avanzar(RETARDO_CIERRE_MS); // KM1 cierra; KT1 empieza a contar al energizarse
    soltar(&mut s, "S1");
    s.avanzar(4000 - RETARDO_CIERRE_MS - 1);
    assert!(activo(&s, "KM2"), "a los 4 s menos 1 ms sigue en estrella");
    // KT1 vence a los 4000 ms, KM2 abre 15 ms después y KM3 cierra 20 ms más tarde.
    s.avanzar(1 + RETARDO_APERTURA_MS + RETARDO_CIERRE_MS);
    assert!(activo(&s, "KM3"));
}

// --- Arranque secuencial -----------------------------------------------------

#[test]
fn km2_solo_arranca_con_km1_en_marcha() {
    let mut a = Armado::new();
    a.aparato(T::PulsadorNc, "S0")
        .aparato(T::PulsadorNa, "S1")
        .aparato(T::PulsadorNa, "S2")
        .aparato(T::Contactor, "KM1")
        .aparato(T::Contactor, "KM2")
        .cable("RED:L", "S0:11")
        .cable("S0:12", "S1:13")
        .cable("S0:12", "KM1:13")
        .cable("S1:14", "KM1:14")
        .cable("KM1:14", "KM1:A1")
        .cable("KM1:A2", "RED:N")
        // Permiso: KM1 43-44 en serie con el mando de KM2
        .cable("KM1:14", "KM1:43")
        .cable("KM1:44", "S2:13")
        .cable("KM1:44", "KM2:13")
        .cable("S2:14", "KM2:14")
        .cable("KM2:14", "KM2:A1")
        .cable("KM2:A2", "RED:N");
    let mut s = a.simular();

    pulsar(&mut s, "S2");
    assert!(!activo(&s, "KM2"), "sin KM1 en marcha, S2 no arranca KM2");
    pulsar(&mut s, "S1");
    pulsar(&mut s, "S2");
    assert!(activo(&s, "KM1") && activo(&s, "KM2"));
    pulsar(&mut s, "S0");
    assert!(!activo(&s, "KM1") && !activo(&s, "KM2"), "S0 para los dos");
}

// --- Secuencias aleatorias ------------------------------------------------------

mod aleatorio {
    use super::*;
    use proptest::prelude::*;

    fn paso() -> impl Strategy<Value = (Accion, u64)> {
        let nombre = prop_oneof![Just("S0"), Just("S1"), Just("S2")];
        (any::<bool>(), nombre, 0..60u64).prop_map(|(apretar, n, ms)| {
            let nombre = n.to_string();
            let a = if apretar {
                Accion::Presionar { nombre }
            } else {
                Accion::Soltar { nombre }
            };
            (a, ms)
        })
    }

    proptest! {
        #[test]
        fn con_doble_enclavamiento_nunca_cierran_los_dos(pasos in prop::collection::vec(paso(), 1..80)) {
            let mut s = inversion(true, true);
            for (a, ms) in &pasos {
                s.accionar(a).unwrap();
                for _ in 0..*ms {
                    s.avanzar(1);
                    prop_assert!(!(activo(&s, "KM1") && activo(&s, "KM2")));
                }
            }
            prop_assert!(s.estado().fallas.is_empty());
        }
    }
}

#[test]
fn el_ejemplo_de_estrella_triangulo_de_la_app_funciona() {
    let esquema: Esquema = serde_json::from_str(include_str!(
        "../../app/src/ejemplos/estrella-triangulo.json"
    ))
    .unwrap();
    let mut s = Simulador::nuevo(&esquema).unwrap();
    pulsar(&mut s, "S1");
    assert!(activo(&s, "KM2") && !energizado(&s, "H1"));
    s.avanzar(4200);
    assert!(activo(&s, "KM3") && !activo(&s, "KM2"));
    assert!(energizado(&s, "H1"), "H1 indica marcha en triángulo");
}
