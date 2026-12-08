//! Temporizadores del bloque 10: conexión-desconexión, pulsos, intermitente,
//! estrella-triángulo y relé de impulsos.

use motor::esquema::{Cable, Componente, Esquema, Parametros, PuntoConexion, TipoComponente};
use motor::simulacion::{Accion, Simulador};

use TipoComponente as T;

fn comp(id: &str, tipo: TipoComponente, p: Parametros) -> Componente {
    Componente {
        id: id.into(),
        tipo,
        nombre: id.into(),
        hoja: 1,
        x: 0.0,
        y: 0.0,
        rotacion: 0,
        parametros: p,
        simbolo: None,
        bornes: Vec::new(),
    }
}

fn cable(n: usize, a: &str, b: &str) -> Cable {
    let punto = |s: &str| {
        let (c, b) = s.split_once(':').unwrap();
        PuntoConexion {
            componente: c.into(),
            borne: b.into(),
        }
    };
    Cable {
        id: format!("w{n}"),
        desde: punto(a),
        hasta: punto(b),
        puntos: Vec::new(),
    }
}

/// Fase → S1 (selector) → bobina A1-A2 del aparato KT → neutro.
/// `cargas` es una lista de (piloto, borne de KT de entrada, borne de KT de salida):
/// fase → KT:entrada, KT:salida → piloto → neutro.
fn circuito(tipo: TipoComponente, p: Parametros, cargas: &[(&str, &str, &str)]) -> Simulador {
    let mut componentes = vec![
        comp("RED", T::AlimentacionMonofasica, Default::default()),
        comp("S1", T::Selector, Default::default()),
        comp("KT", tipo, p),
    ];
    let mut cables = vec![
        cable(1, "RED:L", "S1:13"),
        cable(2, "S1:14", "KT:A1"),
        cable(3, "KT:A2", "RED:N"),
    ];
    for (h, entrada, salida) in cargas {
        componentes.push(comp(h, T::LuzPiloto, Default::default()));
        let n = cables.len() + 1;
        cables.push(cable(n, "RED:L", &format!("KT:{entrada}")));
        cables.push(cable(n + 1, &format!("KT:{salida}"), &format!("{h}:X1")));
        cables.push(cable(n + 2, &format!("{h}:X2"), "RED:N"));
    }
    let mut s = Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes,
        cables,
    })
    .unwrap_or_else(|e| panic!("esquema inválido: {e:?}"));
    s.avanzar(10);
    s
}

fn ms(retardo: u32) -> Parametros {
    Parametros {
        retardo_ms: Some(retardo),
        ..Default::default()
    }
}

fn mando(s: &mut Simulador) {
    s.accionar(&Accion::Alternar {
        nombre: "S1".into(),
    })
    .unwrap();
}

fn prendido(s: &Simulador, piloto: &str) -> bool {
    s.aparato(piloto).unwrap().energizado
}

#[test]
fn conexion_desconexion_retarda_los_dos_sentidos() {
    let p = Parametros {
        retardo_ms: Some(1000),
        retardo2_ms: Some(2000),
        ..Default::default()
    };
    let mut s = circuito(T::TemporizadorConexionDesconexion, p, &[("H1", "67", "68")]);
    mando(&mut s);
    s.avanzar(500);
    assert!(
        !prendido(&s, "H1"),
        "todavía no venció el tiempo de conexión"
    );
    s.avanzar(600);
    assert!(prendido(&s, "H1"), "venció la conexión (1000 ms)");
    mando(&mut s);
    s.avanzar(1500);
    assert!(
        prendido(&s, "H1"),
        "todavía no venció la desconexión (2000 ms)"
    );
    s.avanzar(700);
    assert!(!prendido(&s, "H1"), "venció la desconexión");
}

#[test]
fn conexion_desconexion_se_cancela_si_el_mando_vuelve_antes() {
    let p = Parametros {
        retardo_ms: Some(1000),
        retardo2_ms: Some(1000),
        ..Default::default()
    };
    let mut s = circuito(T::TemporizadorConexionDesconexion, p, &[("H1", "67", "68")]);
    mando(&mut s);
    s.avanzar(600);
    mando(&mut s);
    s.avanzar(2000);
    assert!(!prendido(&s, "H1"), "no llegó a conectar");
}

#[test]
fn pulso_a_la_conexion_cierra_un_tiempo_fijo() {
    let mut s = circuito(
        T::TemporizadorPulsoConexion,
        ms(1000),
        &[("H1", "67", "68")],
    );
    assert!(!prendido(&s, "H1"));
    mando(&mut s);
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "el contacto cierra al energizar");
    s.avanzar(1000);
    assert!(
        !prendido(&s, "H1"),
        "abre a los 1000 ms aunque siga energizado"
    );
    s.avanzar(3000);
    assert!(!prendido(&s, "H1"), "no repite mientras siga energizado");
    mando(&mut s);
    s.avanzar(100);
    mando(&mut s);
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "un nuevo pulso vuelve a cerrar");
}

#[test]
fn pulso_a_la_conexion_abre_si_se_desenergiza_en_medio() {
    let mut s = circuito(
        T::TemporizadorPulsoConexion,
        ms(1000),
        &[("H1", "67", "68")],
    );
    mando(&mut s);
    s.avanzar(300);
    assert!(prendido(&s, "H1"));
    mando(&mut s);
    s.avanzar(50);
    assert!(!prendido(&s, "H1"));
}

#[test]
fn pulso_a_la_desconexion_cierra_al_desenergizar() {
    let mut s = circuito(
        T::TemporizadorPulsoDesconexion,
        ms(1000),
        &[("H1", "67", "68")],
    );
    s.avanzar(2000);
    assert!(
        !prendido(&s, "H1"),
        "sin haber energizado nunca no hay pulso"
    );
    mando(&mut s);
    s.avanzar(500);
    assert!(!prendido(&s, "H1"), "energizado no cierra");
    mando(&mut s);
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "al desenergizar cierra");
    s.avanzar(1000);
    assert!(!prendido(&s, "H1"), "abre a los 1000 ms");
    s.avanzar(3000);
    assert!(!prendido(&s, "H1"), "un solo pulso por desenergización");
}

#[test]
fn intermitente_alterna_mientras_tiene_tension() {
    let p = Parametros {
        retardo_ms: Some(500),
        retardo2_ms: Some(300),
        ..Default::default()
    };
    let mut s = circuito(T::TemporizadorIntermitente, p, &[("H1", "67", "68")]);
    mando(&mut s);
    s.avanzar(250);
    assert!(prendido(&s, "H1"), "empieza cerrado (0-500 ms)");
    s.avanzar(350); // 600 ms
    assert!(!prendido(&s, "H1"), "abierto de 500 a 800 ms");
    s.avanzar(300); // 900 ms
    assert!(prendido(&s, "H1"), "cerrado de 800 a 1300 ms");
    s.avanzar(500); // 1400 ms
    assert!(!prendido(&s, "H1"), "abierto de nuevo");
    s.avanzar(300); // 1700 ms, de nuevo cerrado
    mando(&mut s);
    s.avanzar(50);
    assert!(!prendido(&s, "H1"), "sin tensión queda abierto");
    s.avanzar(2000);
    assert!(!prendido(&s, "H1"));
}

#[test]
fn estrella_triangulo_con_tiempo_muerto() {
    let p = Parametros {
        retardo_ms: Some(1000),
        muerto_ms: Some(200),
        ..Default::default()
    };
    let mut s = circuito(
        T::TemporizadorEstrellaTriangulo,
        p,
        &[("H1", "55", "56"), ("H2", "67", "68")],
    );
    // Sin energizar, el NC (estrella) conduce y el NA (triángulo) no.
    assert!(prendido(&s, "H1"));
    assert!(!prendido(&s, "H2"));
    mando(&mut s);
    s.avanzar(500);
    assert!(prendido(&s, "H1"), "estrella antes del tiempo");
    assert!(!prendido(&s, "H2"));
    s.avanzar(600); // 1100 ms: pasó T pero no el tiempo muerto
    assert!(!prendido(&s, "H1"), "la estrella abrió");
    assert!(!prendido(&s, "H2"), "triángulo espera el tiempo muerto");
    s.avanzar(200); // 1300 ms
    assert!(prendido(&s, "H2"), "triángulo cerró");
    assert!(!prendido(&s, "H1"));
    mando(&mut s);
    s.avanzar(50);
    assert!(!prendido(&s, "H2"), "al desenergizar vuelve todo");
}

#[test]
fn rele_de_impulsos_alterna_con_cada_pulso() {
    let mut s = circuito(T::ReleImpulso, Parametros::default(), &[("H1", "13", "14")]);
    assert!(!prendido(&s, "H1"));
    mando(&mut s); // pulso 1: sube
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "el primer pulso cierra");
    mando(&mut s); // baja el pulso
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "soltar no cambia nada");
    mando(&mut s); // pulso 2
    s.avanzar(100);
    assert!(!prendido(&s, "H1"), "el segundo pulso abre");
    mando(&mut s);
    s.avanzar(100);
    mando(&mut s); // pulso 3
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "el tercero vuelve a cerrar");
}

#[test]
fn los_nuevos_temporizadores_no_aceptan_bornes_de_auxiliares() {
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            comp("RED", T::AlimentacionMonofasica, Default::default()),
            comp("KT", T::TemporizadorIntermitente, Default::default()),
        ],
        cables: vec![cable(1, "RED:L", "KT:13")],
    };
    assert!(Simulador::nuevo(&esquema).is_err());
}

// --- Bloques funcionales: entrada E y salida S, sin bobina ni contactos aparte ---------------

/// Fase → S1 → KT:E; KT:S → H1 → neutro. `reset` agrega S2 → KT:R (solo contador).
fn bloque(tipo: TipoComponente, p: Parametros) -> Simulador {
    let mut componentes = vec![
        comp("RED", T::AlimentacionMonofasica, Default::default()),
        comp("S1", T::Selector, Default::default()),
        comp("S2", T::Selector, Default::default()),
        comp("KT", tipo, p),
        comp("H1", T::LuzPiloto, Default::default()),
    ];
    let mut cables = vec![
        cable(1, "RED:L", "S1:13"),
        cable(2, "S1:14", "KT:E"),
        cable(3, "KT:S", "H1:X1"),
        cable(4, "H1:X2", "RED:N"),
    ];
    if tipo == T::Contador {
        cables.push(cable(5, "RED:L", "S2:13"));
        cables.push(cable(6, "S2:14", "KT:R"));
    } else {
        componentes.retain(|c| c.id != "S2");
    }
    let mut s = Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes,
        cables,
    })
    .unwrap_or_else(|e| panic!("esquema inválido: {e:?}"));
    s.avanzar(10);
    s
}

#[test]
fn bloque_a_la_conexion_deja_pasar_la_tension_tras_el_retardo() {
    let mut s = bloque(T::TemporizadorConexion, ms(1000));
    mando(&mut s);
    s.avanzar(500);
    assert!(!prendido(&s, "H1"));
    s.avanzar(600);
    assert!(prendido(&s, "H1"));
    mando(&mut s);
    s.avanzar(50);
    assert!(!prendido(&s, "H1"), "sin entrada no hay salida");
}

#[test]
fn bloque_a_la_desconexion_mantiene_la_salida_sin_entrada() {
    let mut s = bloque(T::TemporizadorDesconexion, ms(1000));
    mando(&mut s);
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "sigue a la entrada al conectar");
    mando(&mut s);
    s.avanzar(500);
    assert!(prendido(&s, "H1"), "la salida sigue 1000 ms sin entrada");
    s.avanzar(700);
    assert!(!prendido(&s, "H1"));
}

#[test]
fn bloque_de_pulso_a_la_desconexion_da_el_pulso_al_soltar() {
    let mut s = bloque(T::TemporizadorPulsoDesconexion, ms(1000));
    mando(&mut s);
    s.avanzar(500);
    assert!(!prendido(&s, "H1"));
    mando(&mut s);
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "pulso al desenergizar");
    s.avanzar(1000);
    assert!(!prendido(&s, "H1"));
}

#[test]
fn bloque_intermitente_alterna_la_salida() {
    let p = Parametros {
        retardo_ms: Some(500),
        retardo2_ms: Some(300),
        ..Default::default()
    };
    let mut s = bloque(T::TemporizadorIntermitente, p);
    mando(&mut s);
    s.avanzar(250);
    assert!(prendido(&s, "H1"));
    s.avanzar(350);
    assert!(!prendido(&s, "H1"));
    s.avanzar(300);
    assert!(prendido(&s, "H1"));
}

#[test]
fn bloque_de_impulsos_alterna_con_cada_pulso_de_la_entrada() {
    let mut s = bloque(T::ReleImpulso, Parametros::default());
    mando(&mut s);
    s.avanzar(100);
    mando(&mut s);
    s.avanzar(100);
    assert!(prendido(&s, "H1"), "el primer pulso deja la salida cerrada");
    mando(&mut s);
    s.avanzar(100);
    mando(&mut s);
    s.avanzar(100);
    assert!(!prendido(&s, "H1"), "el segundo la abre");
}

#[test]
fn bloque_contador_cuenta_en_e_y_se_pone_en_cero_con_r() {
    let p = Parametros {
        cuenta: Some(2),
        ..Default::default()
    };
    let mut s = bloque(T::Contador, p);
    for _ in 0..2 {
        mando(&mut s);
        s.avanzar(100);
        mando(&mut s);
        s.avanzar(100);
    }
    assert_eq!(s.aparato("KT").unwrap().cuenta, Some(2));
    assert!(
        prendido(&s, "H1"),
        "llegó a la cuenta: la salida da tensión"
    );
    s.accionar(&Accion::Alternar {
        nombre: "S2".into(),
    })
    .unwrap();
    s.avanzar(100);
    assert_eq!(s.aparato("KT").unwrap().cuenta, Some(0));
    assert!(!prendido(&s, "H1"));
}

#[test]
fn el_estrella_triangulo_no_tiene_entrada_y_salida() {
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            comp("RED", T::AlimentacionMonofasica, Default::default()),
            comp("KT", T::TemporizadorEstrellaTriangulo, Default::default()),
        ],
        cables: vec![cable(1, "RED:L", "KT:E")],
    };
    assert!(Simulador::nuevo(&esquema).is_err());
}

#[test]
fn el_estado_informa_el_segundo_interno_del_temporizador() {
    let mut s = circuito(T::TemporizadorConexion, ms(1000), &[("H1", "67", "68")]);
    let e = s.aparato("KT").unwrap();
    assert_eq!(e.total_ms, Some(1000));
    assert_eq!(
        e.transcurrido_ms,
        Some(0),
        "sin energizar el tiempo está en cero"
    );
    mando(&mut s);
    s.avanzar(400);
    let e = s.aparato("KT").unwrap();
    assert_eq!(e.transcurrido_ms, Some(400));
    assert_eq!(e.total_ms, Some(1000));
    s.avanzar(700);
    let e = s.aparato("KT").unwrap();
    assert_eq!(
        e.transcurrido_ms,
        Some(1000),
        "cumplido: transcurrido igual al total"
    );
}

#[test]
fn el_tiempo_interno_acepta_milisegundos() {
    let mut s = circuito(T::TemporizadorConexion, ms(250), &[("H1", "67", "68")]);
    mando(&mut s);
    s.avanzar(100);
    assert_eq!(s.aparato("KT").unwrap().transcurrido_ms, Some(100));
    assert!(!prendido(&s, "H1"));
    s.avanzar(200);
    assert!(prendido(&s, "H1"), "250 ms ya vencieron");
}

#[test]
fn el_bloque_a_la_conexion_conmuta_justo_al_vencer_los_milisegundos() {
    let mut s = bloque(T::TemporizadorConexion, ms(250));
    mando(&mut s);
    s.avanzar(249);
    assert!(!prendido(&s, "H1"), "un milisegundo antes sigue abierto");
    s.avanzar(1);
    assert!(prendido(&s, "H1"), "al llegar a 250 ms cierra");
}

#[test]
fn el_tiempo_interno_del_bloque_intermitente_sigue_el_tramo_actual() {
    let p = Parametros {
        retardo_ms: Some(500),
        retardo2_ms: Some(300),
        ..Default::default()
    };
    let mut s = bloque(T::TemporizadorIntermitente, p);
    mando(&mut s);
    s.avanzar(600); // en el tramo abierto (300 ms), lleva 100
    let e = s.aparato("KT").unwrap();
    assert_eq!(e.total_ms, Some(300));
    assert_eq!(e.transcurrido_ms, Some(100));
}
