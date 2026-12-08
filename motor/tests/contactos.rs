//! Contactos genéricos: un contacto (tipo `Contacto`) se enlaza por designación con el aparato
//! dueño (contactor, relé, sensor, temporizador…) y se comporta según ese aparato.

use motor::esquema::{Cable, Componente, Esquema, PuntoConexion, TipoComponente};
use motor::simulacion::{Accion, Advertencia, Simulador};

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

/// Fase → contacto genérico `nombre` (bornes `b1`-`b2`) → piloto → neutro.
/// `dueño` es el aparato que se agrega al esquema (puede no haber ninguno).
fn con_piloto(dueño: Option<(T, &str)>, nombre: &str, b1: &str, b2: &str) -> Simulador {
    let mut componentes = vec![
        componente("r", T::AlimentacionMonofasica, "RED"),
        componente("c", T::Contacto, nombre),
        componente("h", T::LuzPiloto, "H1"),
    ];
    if let Some((tipo, n)) = dueño {
        componentes.push(componente("d", tipo, n));
    }
    Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes,
        cables: vec![
            cable("a", "r", "L", "c", b1),
            cable("b", "c", b2, "h", "X1"),
            cable("d", "h", "X2", "r", "N"),
        ],
    })
    .unwrap_or_else(|e| panic!("esquema inválido: {e:?}"))
}

fn alternar(s: &mut Simulador, n: &str) {
    s.accionar(&Accion::Alternar { nombre: n.into() }).unwrap();
    s.avanzar(PAUSA);
}
fn encendido(s: &Simulador) -> bool {
    s.aparato("H1").unwrap().energizado
}

#[test]
fn contacto_na_sigue_a_un_sensor_dueno() {
    let mut s = con_piloto(Some((T::Sensor, "PS1")), "PS1", "13", "14");
    s.avanzar(PAUSA);
    assert!(!encendido(&s), "sensor sin accionar: el NA está abierto");
    alternar(&mut s, "PS1");
    assert!(encendido(&s), "sensor accionado: el NA cierra");
}

#[test]
fn contacto_nc_sigue_a_un_sensor_dueno() {
    let mut s = con_piloto(Some((T::Sensor, "PS1")), "PS1", "11", "12");
    s.avanzar(PAUSA);
    assert!(encendido(&s), "sensor sin accionar: el NC está cerrado");
    alternar(&mut s, "PS1");
    assert!(!encendido(&s), "sensor accionado: el NC abre");
}

#[test]
fn el_dueno_puede_estar_despues_del_contacto() {
    // Igual que en `con_piloto`: el dueño se agrega al final de la lista.
    let mut s = con_piloto(Some((T::Selector, "S1")), "S1", "13", "14");
    alternar(&mut s, "S1");
    assert!(encendido(&s));
}

#[test]
fn contacto_de_contactor_sigue_a_su_bobina() {
    // Fase → bobina KM1, y un contacto NA de KM1 que enciende el piloto.
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", T::AlimentacionMonofasica, "RED"),
            componente("p", T::Selector, "S1"),
            componente("k", T::Contactor, "KM1"),
            componente("c", T::Contacto, "KM1"),
            componente("h", T::LuzPiloto, "H1"),
        ],
        cables: vec![
            cable("a", "r", "L", "p", "13"),
            cable("b", "p", "14", "k", "A1"),
            cable("c1", "k", "A2", "r", "N"),
            cable("d", "r", "L", "c", "13"),
            cable("e", "c", "14", "h", "X1"),
            cable("f", "h", "X2", "r", "N"),
        ],
    };
    let mut s = Simulador::nuevo(&esquema).unwrap();
    s.avanzar(PAUSA);
    assert!(!encendido(&s));
    alternar(&mut s, "S1");
    s.avanzar(PAUSA);
    assert!(
        encendido(&s),
        "la bobina cerró y su contacto genérico también"
    );
    alternar(&mut s, "S1");
    s.avanzar(PAUSA);
    assert!(!encendido(&s));
}

#[test]
fn contacto_de_polos_de_un_contactor() {
    // Un contacto genérico de 1 polo (bornes 1-2) sobre un contactor.
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", T::AlimentacionMonofasica, "RED"),
            componente("k", T::Contactor, "KM1"),
            componente("c", T::Contacto, "KM1"),
            componente("h", T::LuzPiloto, "H1"),
        ],
        cables: vec![
            cable("a", "r", "L", "k", "A1"),
            cable("b", "k", "A2", "r", "N"),
            cable("d", "r", "L", "c", "1"),
            cable("e", "c", "2", "h", "X1"),
            cable("f", "h", "X2", "r", "N"),
        ],
    };
    let mut s = Simulador::nuevo(&esquema).unwrap();
    s.avanzar(PAUSA);
    assert!(encendido(&s));
}

#[test]
fn contacto_sin_aparato_avisa_y_no_actua() {
    // NA sin dueño: queda abierto. NC sin dueño: queda cerrado. Los dos avisan.
    let mut na = con_piloto(None, "X9", "13", "14");
    na.avanzar(PAUSA);
    assert!(!encendido(&na));
    let avisos = na.estado().advertencias;
    assert!(avisos.contains(&Advertencia::ContactoSinAparato {
        nombre: "X9".into()
    }));
    assert!(
        na.estado().mensajes_advertencias[0].contains("X9"),
        "el mensaje nombra al contacto"
    );

    let mut nc = con_piloto(None, "X9", "11", "12");
    nc.avanzar(PAUSA);
    assert!(encendido(&nc));
    assert!(nc
        .estado()
        .advertencias
        .contains(&Advertencia::ContactoSinAparato {
            nombre: "X9".into()
        }));
}

#[test]
fn contacto_con_dueno_no_avisa() {
    let mut s = con_piloto(Some((T::Sensor, "PS1")), "PS1", "13", "14");
    s.avanzar(PAUSA);
    assert!(s.estado().advertencias.is_empty());
}

#[test]
fn contacto_con_borne_que_el_dueno_no_tiene_es_error() {
    // Un sensor no tiene polos de potencia (1-2).
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", T::AlimentacionMonofasica, "RED"),
            componente("s", T::Sensor, "PS1"),
            componente("c", T::Contacto, "PS1"),
        ],
        cables: vec![cable("a", "r", "L", "c", "1")],
    };
    assert!(Simulador::nuevo(&esquema).is_err());
}

#[test]
fn dos_aparatos_distintos_con_el_mismo_nombre_siguen_siendo_error() {
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("a", T::Sensor, "X1"),
            componente("b", T::Selector, "X1"),
        ],
        cables: vec![],
    };
    assert!(Simulador::nuevo(&esquema).is_err());
}

#[test]
fn contacto_de_temporizador_usa_sus_bornes_temporizados() {
    // Temporizado a la conexión: el contacto 67-68 (NA) cierra pasado el retardo.
    let mut tm = componente("t", T::TemporizadorConexion, "KT1");
    tm.parametros.retardo_ms = Some(1000);
    let esquema = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            componente("r", T::AlimentacionMonofasica, "RED"),
            tm,
            componente("c", T::Contacto, "KT1"),
            componente("h", T::LuzPiloto, "H1"),
        ],
        cables: vec![
            cable("a", "r", "L", "t", "A1"),
            cable("b", "t", "A2", "r", "N"),
            cable("d", "r", "L", "c", "67"),
            cable("e", "c", "68", "h", "X1"),
            cable("f", "h", "X2", "r", "N"),
        ],
    };
    let mut s = Simulador::nuevo(&esquema).unwrap();
    s.avanzar(500);
    assert!(!encendido(&s));
    s.avanzar(600);
    assert!(encendido(&s));
}

#[test]
fn contactos_auxiliares_genericos_siguen_al_rele_termico() {
    // 95-96 es NC y 97-98 es NA: disparar el térmico invierte ambos.
    let mut nc = con_piloto(Some((T::ReleTermico, "F2")), "F2", "95", "96");
    let mut na = con_piloto(Some((T::ReleTermico, "F2")), "F2", "97", "98");
    nc.avanzar(PAUSA);
    na.avanzar(PAUSA);
    assert!(encendido(&nc), "el NC conduce en reposo");
    assert!(!encendido(&na), "el NA está abierto en reposo");

    nc.accionar(&Accion::Disparar {
        nombre: "F2".into(),
    })
    .unwrap();
    na.accionar(&Accion::Disparar {
        nombre: "F2".into(),
    })
    .unwrap();
    nc.avanzar(PAUSA);
    na.avanzar(PAUSA);
    assert!(!encendido(&nc), "el NC abre al disparar");
    assert!(encendido(&na), "el NA cierra al disparar");
}
