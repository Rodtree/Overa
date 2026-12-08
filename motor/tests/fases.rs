//! Relés de fase: el de falta de fase se activa con las tres fases presentes (en cualquier orden) y el de
//! secuencia solo si además llegan en orden directo (L1-L2-L3 o su giro cíclico).

use motor::esquema::{Cable, Componente, Esquema, PuntoConexion, TipoComponente};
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

/// Red trifásica → relé de fase `KF` (L1, L2, L3 según `orden`: a qué fase de la red va cada borne del
/// relé). La fase que va al borne L2 del relé pasa por un selector `S1` (13-14) que abre y cierra esa
/// fase. El contacto NA de `KF` (13-14) alimenta el piloto `H1` desde L1.
/// Con `sin_l3` el borne L3 del relé queda sin cablear.
fn armar(tipo: TipoComponente, orden: [&str; 3], sin_l3: bool) -> Simulador {
    let mut cables = vec![
        cable("f1", "r", orden[0], "kf", "L1"),
        cable("f2a", "r", orden[1], "s", "13"),
        cable("f2b", "s", "14", "kf", "L2"),
        cable("p1", "r", "L1", "c", "13"),
        cable("p2", "c", "14", "h", "X1"),
        cable("p3", "h", "X2", "r", "N"),
    ];
    if !sin_l3 {
        cables.push(cable("f3", "r", orden[2], "kf", "L3"));
    }
    let mut s = Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", T::AlimentacionTrifasica, "RED"),
            componente("s", T::Selector, "S1"),
            componente("kf", tipo, "KF"),
            componente("c", T::Contacto, "KF"),
            componente("h", T::LuzPiloto, "H1"),
        ],
        cables,
    })
    .unwrap_or_else(|e| panic!("esquema inválido: {e:?}"));
    // Cierra la fase que pasa por el selector.
    s.accionar(&Accion::Alternar {
        nombre: "S1".into(),
    })
    .unwrap();
    s.avanzar(PAUSA);
    s
}

fn alternar_s1(s: &mut Simulador) {
    s.accionar(&Accion::Alternar {
        nombre: "S1".into(),
    })
    .unwrap();
    s.avanzar(PAUSA);
}

fn encendido(s: &Simulador) -> bool {
    s.aparato("H1").unwrap().energizado
}

const DIRECTO: [&str; 3] = ["L1", "L2", "L3"];
const INVERTIDO: [&str; 3] = ["L1", "L3", "L2"];

#[test]
fn falta_de_fase_se_activa_con_las_tres_fases() {
    let s = armar(T::ReleFaltaFase, DIRECTO, false);
    assert!(encendido(&s));
    assert!(s.aparato("KF").unwrap().activo);
}

#[test]
fn falta_de_fase_cae_al_perder_una_fase_y_vuelve() {
    let mut s = armar(T::ReleFaltaFase, DIRECTO, false);
    alternar_s1(&mut s); // se corta la fase L2
    assert!(!encendido(&s), "sin una fase el relé cae");
    alternar_s1(&mut s); // vuelve la fase
    assert!(encendido(&s), "con las tres fases vuelve a activarse");
}

#[test]
fn falta_de_fase_no_mira_el_orden() {
    let s = armar(T::ReleFaltaFase, INVERTIDO, false);
    assert!(encendido(&s), "con la secuencia invertida sigue activo");
}

#[test]
fn falta_de_fase_cae_con_un_borne_sin_cablear() {
    let s = armar(T::ReleFaltaFase, DIRECTO, true);
    assert!(!encendido(&s));
}

#[test]
fn secuencia_directa_se_activa() {
    let s = armar(T::ReleSecuenciaFase, DIRECTO, false);
    assert!(encendido(&s));
}

#[test]
fn secuencia_acepta_el_giro_ciclico() {
    for orden in [["L2", "L3", "L1"], ["L3", "L1", "L2"]] {
        let s = armar(T::ReleSecuenciaFase, orden, false);
        assert!(encendido(&s), "{orden:?} es la misma secuencia");
    }
}

#[test]
fn secuencia_invertida_no_se_activa() {
    for orden in [["L1", "L3", "L2"], ["L3", "L2", "L1"], ["L2", "L1", "L3"]] {
        let s = armar(T::ReleSecuenciaFase, orden, false);
        assert!(!encendido(&s), "{orden:?} está invertida");
    }
}

#[test]
fn secuencia_cae_sin_una_fase_y_vuelve() {
    let mut s = armar(T::ReleSecuenciaFase, DIRECTO, false);
    alternar_s1(&mut s);
    assert!(!encendido(&s));
    alternar_s1(&mut s);
    assert!(encendido(&s));
}

#[test]
fn con_dos_bornes_en_la_misma_fase_no_se_activa_ninguno() {
    for tipo in [T::ReleFaltaFase, T::ReleSecuenciaFase] {
        let s = armar(tipo, ["L1", "L1", "L3"], false);
        assert!(!encendido(&s), "{tipo:?} con dos bornes en L1");
    }
}

#[test]
fn el_contacto_nc_se_abre_cuando_el_rele_se_activa() {
    let mut s = Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", T::AlimentacionTrifasica, "RED"),
            componente("kf", T::ReleFaltaFase, "KF"),
            componente("c", T::Contacto, "KF"),
            componente("h", T::LuzPiloto, "H1"),
        ],
        cables: vec![
            cable("f1", "r", "L1", "kf", "L1"),
            cable("f2", "r", "L2", "kf", "L2"),
            cable("f3", "r", "L3", "kf", "L3"),
            cable("p1", "r", "L1", "c", "11"),
            cable("p2", "c", "12", "h", "X1"),
            cable("p3", "h", "X2", "r", "N"),
        ],
    })
    .unwrap_or_else(|e| panic!("esquema inválido: {e:?}"));
    s.avanzar(PAUSA);
    assert!(!encendido(&s), "con tensión de fases el NC está abierto");
}
