//! Contador de pulsos del bloque 10: cuenta los pulsos de A1-A2, se pone en cero con R1-R2.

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

/// S1 cuenta (A1-A2), S2 pone en cero (R1-R2), H1 por el contacto 13-14 y H2 por el 11-12.
fn con_cuenta(cuenta: Option<u32>) -> Simulador {
    let p = Parametros {
        cuenta,
        ..Default::default()
    };
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            comp("RED", T::AlimentacionMonofasica, Default::default()),
            comp("S1", T::Selector, Default::default()),
            comp("S2", T::Selector, Default::default()),
            comp("KC", T::Contador, p),
            comp("H1", T::LuzPiloto, Default::default()),
            comp("H2", T::LuzPiloto, Default::default()),
        ],
        cables: vec![
            cable(1, "RED:L", "S1:13"),
            cable(2, "S1:14", "KC:A1"),
            cable(3, "KC:A2", "RED:N"),
            cable(4, "RED:L", "S2:13"),
            cable(5, "S2:14", "KC:R1"),
            cable(6, "KC:R2", "RED:N"),
            cable(7, "RED:L", "KC:13"),
            cable(8, "KC:14", "H1:X1"),
            cable(9, "H1:X2", "RED:N"),
            cable(10, "RED:L", "KC:11"),
            cable(11, "KC:12", "H2:X1"),
            cable(12, "H2:X2", "RED:N"),
        ],
    };
    let mut s = Simulador::nuevo(&esquema).unwrap_or_else(|e| panic!("esquema inválido: {e:?}"));
    s.avanzar(10);
    s
}

fn alternar(s: &mut Simulador, n: &str) {
    s.accionar(&Accion::Alternar { nombre: n.into() }).unwrap();
    s.avanzar(100);
}

/// Un pulso completo: sube y baja la bobina de cuenta.
fn pulso(s: &mut Simulador) {
    alternar(s, "S1");
    alternar(s, "S1");
}

fn prendido(s: &Simulador, h: &str) -> bool {
    s.aparato(h).unwrap().energizado
}

fn cuenta(s: &Simulador) -> Option<u32> {
    s.aparato("KC").unwrap().cuenta
}

#[test]
fn cierra_al_llegar_a_la_cuenta() {
    let mut s = con_cuenta(Some(3));
    assert_eq!(cuenta(&s), Some(0));
    assert!(!prendido(&s, "H1") && prendido(&s, "H2"));
    pulso(&mut s);
    pulso(&mut s);
    assert_eq!(cuenta(&s), Some(2));
    assert!(!prendido(&s, "H1"), "todavía no llegó a 3");
    pulso(&mut s);
    assert_eq!(cuenta(&s), Some(3));
    assert!(prendido(&s, "H1"), "llegó a la cuenta: el NA cierra");
    assert!(!prendido(&s, "H2"), "y el NC abre");
}

#[test]
fn una_bobina_mantenida_cuenta_un_solo_pulso() {
    let mut s = con_cuenta(Some(5));
    alternar(&mut s, "S1");
    s.avanzar(5000);
    assert_eq!(cuenta(&s), Some(1));
}

#[test]
fn el_reset_pone_en_cero_y_abre() {
    let mut s = con_cuenta(Some(2));
    pulso(&mut s);
    pulso(&mut s);
    assert!(prendido(&s, "H1"));
    alternar(&mut s, "S2");
    assert_eq!(cuenta(&s), Some(0));
    assert!(!prendido(&s, "H1"), "el reset abre el contacto");
    pulso(&mut s);
    assert_eq!(
        cuenta(&s),
        Some(0),
        "mientras el reset está activo no cuenta"
    );
    alternar(&mut s, "S2");
    pulso(&mut s);
    assert_eq!(cuenta(&s), Some(1), "soltado el reset, cuenta desde cero");
}

#[test]
fn sigue_contando_pasada_la_cuenta() {
    let mut s = con_cuenta(Some(1));
    pulso(&mut s);
    pulso(&mut s);
    assert!(prendido(&s, "H1"));
    assert_eq!(cuenta(&s), Some(2));
}

#[test]
fn sin_cuenta_configurada_usa_diez_pulsos() {
    let mut s = con_cuenta(None);
    for _ in 0..9 {
        pulso(&mut s);
    }
    assert_eq!(cuenta(&s), Some(9));
    assert!(!prendido(&s, "H1"), "todavía no llegó a diez");
    pulso(&mut s);
    assert_eq!(cuenta(&s), Some(10));
    assert!(prendido(&s, "H1"), "conmuta al décimo pulso por defecto");
}
