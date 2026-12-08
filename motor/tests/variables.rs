//! Variables globales de la simulación (temperatura, presión…) y sensores con consigna.

use motor::esquema::{Cable, Componente, Esquema, Parametros, PuntoConexion, TipoComponente};
use motor::simulacion::{Accion, Simulador};

use TipoComponente as T;

const PAUSA: u64 = 100;

fn componente(id: &str, tipo: TipoComponente, nombre: &str) -> Componente {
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

fn cable(id: &str, c1: &str, b1: &str, c2: &str, b2: &str) -> Cable {
    let punto = |c: &str, b: &str| PuntoConexion {
        componente: c.into(),
        borne: b.into(),
    };
    Cable {
        id: id.into(),
        desde: punto(c1, b1),
        hasta: punto(c2, b2),
        puntos: Vec::new(),
    }
}

/// Fase → sensor `ST1` (13-14 o 11-12) → piloto H1 → neutro.
fn con_sensor(p: Parametros, b1: &str, b2: &str) -> Simulador {
    let mut st = componente("s", T::Sensor, "ST1");
    st.parametros = p;
    Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", T::AlimentacionMonofasica, "RED"),
            st,
            componente("h", T::LuzPiloto, "H1"),
        ],
        cables: vec![
            cable("a", "r", "L", "s", b1),
            cable("b", "s", b2, "h", "X1"),
            cable("d", "h", "X2", "r", "N"),
        ],
    })
    .unwrap_or_else(|e| panic!("esquema inválido: {e:?}"))
}

fn termostato(consigna: f64, histeresis: f64, sentido: &str) -> Parametros {
    Parametros {
        variable: Some("temperatura".into()),
        consigna: Some(consigna),
        histeresis: Some(histeresis),
        sentido: Some(sentido.into()),
        ..Default::default()
    }
}

fn fijar(s: &mut Simulador, variable: &str, valor: f64) {
    s.accionar(&Accion::FijarVariable {
        variable: variable.into(),
        valor,
    })
    .unwrap();
    s.avanzar(PAUSA);
}
fn encendido(s: &Simulador) -> bool {
    s.aparato("H1").unwrap().energizado
}
fn valor(s: &Simulador, variable: &str) -> f64 {
    s.estado()
        .variables
        .iter()
        .find(|v| v.nombre == variable)
        .unwrap()
        .valor
}

#[test]
fn las_variables_arrancan_en_su_valor_inicial() {
    let s = con_sensor(Default::default(), "13", "14");
    assert_eq!(valor(&s, "temperatura"), 20.0);
    assert_eq!(valor(&s, "presion"), 0.0);
    assert_eq!(valor(&s, "distancia"), 100.0);
    assert_eq!(s.estado().variables.len(), 6);
}

#[test]
fn termostato_que_sube_se_acciona_al_llegar_a_la_consigna() {
    let mut s = con_sensor(termostato(60.0, 0.0, "sube"), "13", "14");
    s.avanzar(PAUSA);
    assert!(!encendido(&s), "a 20 °C no llegó a 60");
    fijar(&mut s, "temperatura", 59.9);
    assert!(!encendido(&s));
    fijar(&mut s, "temperatura", 60.0);
    assert!(encendido(&s), "llegó a la consigna");
    fijar(&mut s, "temperatura", 59.0);
    assert!(!encendido(&s), "sin histéresis se suelta apenas baja");
}

#[test]
fn la_histeresis_evita_que_oscile() {
    let mut s = con_sensor(termostato(60.0, 5.0, "sube"), "13", "14");
    fijar(&mut s, "temperatura", 61.0);
    assert!(encendido(&s));
    fijar(&mut s, "temperatura", 57.0);
    assert!(encendido(&s), "todavía dentro de la histéresis");
    fijar(&mut s, "temperatura", 55.0);
    assert!(!encendido(&s), "bajó 5 °C: se suelta");
}

#[test]
fn termostato_que_baja_se_acciona_al_enfriarse() {
    let mut s = con_sensor(termostato(10.0, 3.0, "baja"), "13", "14");
    assert!(!encendido(&s), "a 20 °C no está por debajo de 10");
    fijar(&mut s, "temperatura", 10.0);
    assert!(encendido(&s));
    fijar(&mut s, "temperatura", 12.0);
    assert!(encendido(&s));
    fijar(&mut s, "temperatura", 13.0);
    assert!(!encendido(&s));
}

#[test]
fn sensor_nc_abre_cuando_se_acciona() {
    let mut s = con_sensor(termostato(60.0, 0.0, "sube"), "11", "12");
    s.avanzar(PAUSA);
    assert!(encendido(&s), "frío: el NC conduce");
    fijar(&mut s, "temperatura", 70.0);
    assert!(!encendido(&s), "caliente: el NC abre");
}

#[test]
fn consigna_ya_cumplida_al_arrancar_acciona_el_sensor() {
    // La temperatura inicial es 20 °C: un termostato a 15 °C que sube ya está accionado.
    let mut s = con_sensor(termostato(15.0, 0.0, "sube"), "13", "14");
    s.avanzar(PAUSA);
    assert!(encendido(&s));
}

#[test]
fn cada_sensor_mide_su_variable() {
    let p = Parametros {
        variable: Some("presion".into()),
        consigna: Some(6.0),
        ..Default::default()
    };
    let mut s = con_sensor(p, "13", "14");
    fijar(&mut s, "temperatura", 500.0);
    assert!(!encendido(&s), "la temperatura no mueve a un presostato");
    fijar(&mut s, "presion", 6.5);
    assert!(encendido(&s));
}

#[test]
fn vacio_nivel_y_luz_tambien_accionan_sus_sensores() {
    for (variable, antes, consigna) in [
        ("vacio", 0.59, 0.6),
        ("nivel", 79.0, 80.0),
        ("luz", 49.0, 50.0),
    ] {
        let p = Parametros {
            variable: Some(variable.into()),
            consigna: Some(consigna),
            ..Default::default()
        };
        let mut s = con_sensor(p, "13", "14");
        fijar(&mut s, variable, antes);
        assert!(!encendido(&s), "{variable}: todavía no llegó a la consigna");
        fijar(&mut s, variable, consigna);
        assert!(encendido(&s), "{variable}: llegó a la consigna");
    }
}

#[test]
fn detector_de_proximidad_se_acciona_al_acercar_la_pieza() {
    let p = Parametros {
        variable: Some("distancia".into()),
        consigna: Some(10.0),
        histeresis: Some(2.0),
        sentido: Some("baja".into()),
        ..Default::default()
    };
    let mut s = con_sensor(p, "13", "14");
    s.avanzar(PAUSA);
    assert!(!encendido(&s), "la pieza arranca lejos (100 mm)");
    fijar(&mut s, "distancia", 8.0);
    assert!(encendido(&s));
    fijar(&mut s, "distancia", 11.0);
    assert!(encendido(&s));
    fijar(&mut s, "distancia", 12.0);
    assert!(!encendido(&s));
}

#[test]
fn sensor_sin_consigna_sigue_siendo_manual() {
    let p = Parametros {
        variable: Some("temperatura".into()),
        ..Default::default()
    };
    let mut s = con_sensor(p, "13", "14");
    fijar(&mut s, "temperatura", 500.0);
    assert!(!encendido(&s));
    s.accionar(&Accion::Alternar {
        nombre: "ST1".into(),
    })
    .unwrap();
    s.avanzar(PAUSA);
    assert!(encendido(&s));
}

#[test]
fn un_sensor_con_variable_no_se_acciona_a_mano() {
    let mut s = con_sensor(termostato(60.0, 0.0, "sube"), "13", "14");
    let e = s
        .accionar(&Accion::Alternar {
            nombre: "ST1".into(),
        })
        .unwrap_err();
    assert!(e.mensaje().contains("temperatura"), "{}", e.mensaje());
    assert!(!encendido(&s));
}

#[test]
fn variable_inexistente_o_valor_invalido_es_error() {
    let mut s = con_sensor(Default::default(), "13", "14");
    assert!(s
        .accionar(&Accion::FijarVariable {
            variable: "humedad".into(),
            valor: 1.0
        })
        .is_err());
    assert!(s
        .accionar(&Accion::FijarVariable {
            variable: "temperatura".into(),
            valor: f64::NAN
        })
        .is_err());
    assert_eq!(valor(&s, "temperatura"), 20.0, "no cambió");
}
