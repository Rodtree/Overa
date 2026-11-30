//! Circuitos de prueba del bloque 1: arranque directo, disparo del térmico y fallas.

use motor::esquema::{Cable, Componente, Esquema, PuntoConexion, TipoComponente};
use motor::simulacion::{Accion, Advertencia, ErrorEsquema, Falla, Potencial, Simulador};

const ARRANQUE_DIRECTO: &str = include_str!("../../app/src/ejemplos/arranque-directo.json");

fn ejemplo() -> Esquema {
    serde_json::from_str(ARRANQUE_DIRECTO).unwrap()
}

fn sim() -> Simulador {
    Simulador::nuevo(&ejemplo()).expect("el ejemplo debe poder simularse")
}

/// Tiempo que el operador mantiene o espera entre acciones.
const PAUSA: u64 = 100;

fn presionar(s: &mut Simulador, n: &str) {
    s.accionar(&Accion::Presionar { nombre: n.into() }).unwrap();
    s.avanzar(PAUSA);
}
fn soltar(s: &mut Simulador, n: &str) {
    s.accionar(&Accion::Soltar { nombre: n.into() }).unwrap();
    s.avanzar(PAUSA);
}
fn accion(s: &mut Simulador, a: Accion) {
    s.accionar(&a).unwrap();
    s.avanzar(PAUSA);
}
fn pulsar(s: &mut Simulador, n: &str) {
    presionar(s, n);
    soltar(s, n);
}
fn energizado(s: &Simulador, n: &str) -> bool {
    s.aparato(n).unwrap().energizado
}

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
    Cable {
        id: id.into(),
        desde: PuntoConexion {
            componente: c1.into(),
            borne: b1.into(),
        },
        hasta: PuntoConexion {
            componente: c2.into(),
            borne: b2.into(),
        },
        puntos: Vec::new(),
    }
}

#[test]
fn en_reposo_todo_apagado() {
    let s = sim();
    assert!(!energizado(&s, "KM1"));
    assert!(!energizado(&s, "H1"));
    assert!(!energizado(&s, "H2"));
    assert!(s.estado().fallas.is_empty());
}

#[test]
fn s1_arranca_y_13_14_retiene() {
    let mut s = sim();
    presionar(&mut s, "S1");
    assert!(energizado(&s, "KM1"));
    assert!(s.aparato("KM1").unwrap().activo, "el contactor debe atraer");
    soltar(&mut s, "S1");
    assert!(energizado(&s, "KM1"), "13-14 debe retener al soltar S1");
    assert!(energizado(&s, "H1"), "H1 enciende por 23-24");
}

#[test]
fn s0_para() {
    let mut s = sim();
    pulsar(&mut s, "S1");
    pulsar(&mut s, "S0");
    assert!(!energizado(&s, "KM1"));
    assert!(!energizado(&s, "H1"));
}

#[test]
fn s0_apretado_impide_arrancar() {
    let mut s = sim();
    presionar(&mut s, "S0");
    presionar(&mut s, "S1");
    assert!(!energizado(&s, "KM1"));
}

#[test]
fn disparo_del_termico_corta_por_95_96_y_enciende_falla_por_97_98() {
    let mut s = sim();
    pulsar(&mut s, "S1");
    assert!(!energizado(&s, "H2"));
    accion(
        &mut s,
        Accion::Disparar {
            nombre: "F1".into(),
        },
    );
    assert!(!energizado(&s, "KM1"), "95-96 abre al disparar");
    assert!(!s.aparato("KM1").unwrap().activo, "y el contactor cae");
    assert!(energizado(&s, "H2"), "97-98 cierra al disparar");

    // Con el térmico disparado no se puede arrancar.
    pulsar(&mut s, "S1");
    assert!(!energizado(&s, "KM1"));

    // Al rearmar se apaga la falla y se puede arrancar otra vez.
    accion(
        &mut s,
        Accion::Rearmar {
            nombre: "F1".into(),
        },
    );
    assert!(!energizado(&s, "H2"));
    pulsar(&mut s, "S1");
    assert!(energizado(&s, "KM1"));
}

#[test]
fn fusible_quemado_deja_todo_sin_tension() {
    let mut s = sim();
    pulsar(&mut s, "S1");
    accion(
        &mut s,
        Accion::Disparar {
            nombre: "F2".into(),
        },
    );
    assert!(!energizado(&s, "KM1"));
    let est = s.estado();
    let w3 = est.cables.iter().find(|c| c.id == "w3").unwrap();
    assert!(
        w3.potenciales.is_empty(),
        "aguas abajo del fusible no hay tensión"
    );
    let w1 = est.cables.iter().find(|c| c.id == "w1").unwrap();
    assert_eq!(w1.potenciales, vec![Potencial::L1]);
}

#[test]
fn colorea_los_cables_segun_el_potencial() {
    let s = sim();
    let est = s.estado();
    let pot = |id: &str| {
        est.cables
            .iter()
            .find(|c| c.id == id)
            .unwrap()
            .potenciales
            .clone()
    };
    assert_eq!(pot("w4"), vec![Potencial::L1], "hasta S1 llega la fase");
    assert_eq!(
        pot("w6"),
        Vec::<Potencial>::new(),
        "después de S1 abierto, nada"
    );
    assert_eq!(pot("w8"), vec![Potencial::N]);
}

#[test]
fn acciones_invalidas_dan_error_legible() {
    let mut s = sim();
    let e = s
        .accionar(&Accion::Presionar {
            nombre: "KM1".into(),
        })
        .unwrap_err();
    assert!(e.mensaje().contains("KM1"));
    let e = s
        .accionar(&Accion::Presionar {
            nombre: "S9".into(),
        })
        .unwrap_err();
    assert!(e.mensaje().contains("S9"));
}

#[test]
fn borne_inexistente_se_rechaza() {
    let mut esq = ejemplo();
    esq.cables[0].hasta.borne = "95".into(); // un fusible no tiene 95
    let errores = Simulador::nuevo(&esq).err().unwrap();
    assert_eq!(
        errores,
        vec![ErrorEsquema::BorneInvalido {
            nombre: "F2".into(),
            borne: "95".into()
        }]
    );
}

#[test]
fn misma_designacion_para_tipos_distintos_se_rechaza() {
    let mut esq = ejemplo();
    let h2 = esq
        .componentes
        .iter_mut()
        .find(|c| c.nombre == "H2")
        .unwrap();
    h2.nombre = "H1".into();
    h2.tipo = TipoComponente::PulsadorNa;
    let errores = Simulador::nuevo(&esq).err().unwrap();
    assert!(errores.contains(&ErrorEsquema::NombreConVariosTipos {
        nombre: "H1".into()
    }));
}

#[test]
fn fase_directa_a_neutro_es_cortocircuito() {
    let esq = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", TipoComponente::AlimentacionMonofasica, "RED"),
            componente("s", TipoComponente::PulsadorNa, "S1"),
        ],
        cables: vec![
            cable("a", "r", "L", "s", "13"),
            cable("b", "s", "14", "r", "N"),
        ],
    };
    let mut s = Simulador::nuevo(&esq).unwrap();
    assert!(s.estado().fallas.is_empty(), "con S1 abierto no hay corto");
    presionar(&mut s, "S1");
    let fallas = s.estado().fallas;
    assert_eq!(fallas.len(), 1);
    match &fallas[0] {
        Falla::Cortocircuito {
            potenciales,
            cables,
        } => {
            assert_eq!(potenciales, &vec![Potencial::L1, Potencial::N]);
            assert_eq!(cables, &vec!["a".to_string(), "b".to_string()]);
        }
        otra => panic!("se esperaba cortocircuito, vino {otra:?}"),
    }
    assert!(s.estado().mensajes_fallas[0].contains("Cortocircuito"));
}

#[test]
fn bobina_con_su_propio_nc_oscila_y_no_cuelga() {
    let esq = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", TipoComponente::AlimentacionMonofasica, "RED"),
            componente("k", TipoComponente::Contactor, "KM1"),
        ],
        cables: vec![
            cable("a", "r", "L", "k", "21"),
            cable("b", "k", "22", "k", "A1"),
            cable("c", "k", "A2", "r", "N"),
        ],
    };
    let mut s = Simulador::nuevo(&esq).unwrap();
    s.avanzar(1000);
    assert_eq!(
        s.estado().fallas,
        vec![Falla::Oscilacion {
            dispositivos: vec!["KM1".into()]
        }]
    );
}

#[test]
fn bobina_de_220_entre_dos_fases_advierte() {
    let esq = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", TipoComponente::AlimentacionTrifasica, "RED"),
            componente("k", TipoComponente::Contactor, "KM1"),
        ],
        cables: vec![
            cable("a", "r", "L1", "k", "A1"),
            cable("b", "k", "A2", "r", "L2"),
        ],
    };
    let mut s = Simulador::nuevo(&esq).unwrap();
    s.avanzar(PAUSA);
    assert!(energizado(&s, "KM1"));
    assert_eq!(
        s.estado().advertencias,
        vec![Advertencia::TensionIncorrecta {
            nombre: "KM1".into(),
            aplicada: 380,
            nominal: 220
        }]
    );
}

#[test]
fn nc_11_12_y_na_13_14_conviven_en_un_contactor() {
    // KM1 ya usa 13-14 (retención); su NC 11-12 alimenta una luz H3 de "parado".
    let mut esq = ejemplo();
    esq.componentes
        .push(componente("h3", TipoComponente::LuzPiloto, "H3"));
    esq.cables.push(cable("w97", "c4", "12", "c6", "11"));
    esq.cables.push(cable("w98", "c6", "12", "h3", "X1"));
    esq.cables.push(cable("w99", "h3", "X2", "c1", "N"));
    let mut s = Simulador::nuevo(&esq).expect("11-12 y 13-14 en KM1 es válido");
    assert!(energizado(&s, "H3"), "en reposo el NC 11-12 está cerrado");
    pulsar(&mut s, "S1");
    assert!(energizado(&s, "KM1"), "KM1 se retiene por 13-14");
    assert!(!energizado(&s, "H3"), "con KM1 cerrado el NC 11-12 abre");
}
