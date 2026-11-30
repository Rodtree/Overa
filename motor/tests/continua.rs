//! Alimentación de continua (24 Vcc, bornes "+" y "-") y tensión nominal por bobina.

use motor::esquema::{Cable, Componente, Esquema, Parametros, PuntoConexion, TipoComponente};
use motor::simulacion::{Accion, Advertencia, Falla, Simulador};

use TipoComponente as T;

fn comp(id: &str, tipo: TipoComponente) -> Componente {
    Componente {
        id: id.into(),
        tipo,
        nombre: id.into(),
        hoja: 1,
        x: 0.0,
        y: 0.0,
        rotacion: 0,
        parametros: Default::default(),
        simbolo: None,
        bornes: Vec::new(),
    }
}

fn de(id: &str, tipo: TipoComponente, volts: u16) -> Componente {
    Componente {
        parametros: Parametros {
            tension_nominal: Some(volts),
            ..Default::default()
        },
        ..comp(id, tipo)
    }
}

fn cable(n: usize, a: &str, b: &str) -> Cable {
    let p = |s: &str| {
        let (c, b) = s.split_once(':').unwrap();
        PuntoConexion {
            componente: c.into(),
            borne: b.into(),
        }
    };
    Cable {
        id: format!("w{n}"),
        desde: p(a),
        hasta: p(b),
        puntos: Vec::new(),
    }
}

fn esquema(componentes: Vec<Componente>, cables: Vec<Cable>) -> Esquema {
    Esquema {
        version: 1,
        titulo: String::new(),
        componentes,
        cables,
    }
}

fn energizado(s: &Simulador, nombre: &str) -> bool {
    s.estado()
        .dispositivos
        .iter()
        .any(|d| d.nombre == nombre && d.energizado)
}

#[test]
fn una_bobina_de_24_vcc_anda_con_la_fuente_de_continua() {
    let e = esquema(
        vec![
            comp("FA", T::AlimentacionContinua),
            de("KA1", T::ReleAuxiliar, 24),
        ],
        vec![cable(1, "FA:+", "KA1:A1"), cable(2, "KA1:A2", "FA:-")],
    );
    let s = Simulador::nuevo(&e).expect("esquema válido");
    assert!(energizado(&s, "KA1"));
    assert!(s.estado().advertencias.is_empty());
}

#[test]
fn una_bobina_de_24_vcc_alimentada_por_pulsador_solo_se_energiza_al_presionarlo() {
    let e = esquema(
        vec![
            comp("FA", T::AlimentacionContinua),
            comp("S1", T::PulsadorNa),
            de("KA1", T::ReleAuxiliar, 24),
        ],
        vec![
            cable(1, "FA:+", "S1:13"),
            cable(2, "S1:14", "KA1:A1"),
            cable(3, "KA1:A2", "FA:-"),
        ],
    );
    let mut s = Simulador::nuevo(&e).expect("esquema válido");

    assert!(!energizado(&s, "KA1"), "el pulsador parte abierto");
    s.accionar(&Accion::Presionar {
        nombre: "S1".into(),
    })
    .unwrap();
    assert!(energizado(&s, "KA1"), "la bobina recibe 24 V al presionar");
    s.accionar(&Accion::Soltar {
        nombre: "S1".into(),
    })
    .unwrap();
    assert!(!energizado(&s, "KA1"), "la bobina se desenergiza al soltar");
    assert!(s.estado().advertencias.is_empty());
}

#[test]
fn un_piloto_de_24_vcc_se_energiza_con_la_fuente_de_continua() {
    let e = esquema(
        vec![
            comp("FA", T::AlimentacionContinua),
            de("H1", T::LuzPiloto, 24),
        ],
        vec![cable(1, "FA:+", "H1:X1"), cable(2, "H1:X2", "FA:-")],
    );
    let s = Simulador::nuevo(&e).expect("esquema válido");

    assert!(energizado(&s, "H1"));
    assert!(s.estado().advertencias.is_empty());
}

#[test]
fn sin_tension_nominal_una_bobina_toma_220_v_y_no_cierra_con_24_vcc() {
    let e = esquema(
        vec![
            comp("FA", T::AlimentacionContinua),
            comp("KM1", T::Contactor),
        ],
        vec![cable(1, "FA:+", "KM1:A1"), cable(2, "KM1:A2", "FA:-")],
    );
    let s = Simulador::nuevo(&e).expect("esquema válido");
    assert!(
        !energizado(&s, "KM1"),
        "24 V no alcanzan para una bobina de 220 V"
    );
    let est = s.estado();
    assert_eq!(
        est.advertencias,
        vec![Advertencia::TensionIncorrecta {
            nombre: "KM1".into(),
            aplicada: 24,
            nominal: 220,
        }]
    );
    assert!(est.mensajes_advertencias[0].contains("24 Vcc"));
}

#[test]
fn una_bobina_de_24_vcc_en_220_vca_se_energiza_y_avisa() {
    let e = esquema(
        vec![
            comp("RED", T::AlimentacionMonofasica),
            de("H1", T::LuzPiloto, 24),
        ],
        vec![cable(1, "RED:L", "H1:X1"), cable(2, "H1:X2", "RED:N")],
    );
    let s = Simulador::nuevo(&e).expect("esquema válido");
    assert!(energizado(&s, "H1"));
    assert_eq!(
        s.estado().advertencias,
        vec![Advertencia::TensionIncorrecta {
            nombre: "H1".into(),
            aplicada: 220,
            nominal: 24,
        }]
    );
}

#[test]
fn juntar_mas_y_menos_es_un_cortocircuito() {
    let e = esquema(
        vec![comp("FA", T::AlimentacionContinua)],
        vec![cable(1, "FA:+", "FA:-")],
    );
    let s = Simulador::nuevo(&e).expect("esquema válido");
    let est = s.estado();
    assert!(matches!(est.fallas[..], [Falla::Cortocircuito { .. }]));
    assert!(est.mensajes_fallas[0].contains("+ y −"));
}

#[test]
fn mezclar_continua_con_alterna_es_un_cortocircuito() {
    let e = esquema(
        vec![
            comp("FA", T::AlimentacionContinua),
            comp("RED", T::AlimentacionMonofasica),
        ],
        vec![cable(1, "FA:-", "RED:N")],
    );
    let s = Simulador::nuevo(&e).expect("esquema válido");
    assert!(matches!(
        s.estado().fallas[..],
        [Falla::Cortocircuito { .. }]
    ));
}

#[test]
fn la_fuente_de_continua_solo_tiene_mas_y_menos() {
    let e = esquema(
        vec![
            comp("FA", T::AlimentacionContinua),
            comp("H1", T::LuzPiloto),
        ],
        vec![cable(1, "FA:L", "H1:X1")],
    );
    assert!(Simulador::nuevo(&e).is_err());
}
