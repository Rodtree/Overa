//! Circuitos de prueba del bloque 9: finales de carrera, presostatos, vacuostatos y detectores.
//! Todos son el mismo tipo del motor (`Sensor`): un contacto seco que queda accionado.

use motor::esquema::{Cable, Componente, Esquema, PuntoConexion, TipoComponente};
use motor::simulacion::{Accion, ErrorEsquema, Simulador};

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

/// Fase → contacto → piloto → neutro. Cada contacto es un componente que comparte designación
/// con los demás del mismo aparato.
fn con_pilotos(contactos: &[(&str, &str, &str)]) -> Result<Simulador, Vec<ErrorEsquema>> {
    let mut componentes = vec![componente("r", T::AlimentacionMonofasica, "RED")];
    let mut cables = vec![];
    for (i, (nombre, borne1, borne2)) in contactos.iter().enumerate() {
        let c = format!("c{i}");
        let h = format!("h{i}");
        componentes.push(componente(&c, T::Sensor, nombre));
        componentes.push(componente(&h, T::LuzPiloto, &format!("H{}", i + 1)));
        cables.push(cable(&format!("a{i}"), "r", "L", &c, borne1));
        cables.push(cable(&format!("b{i}"), &c, borne2, &h, "X1"));
        cables.push(cable(&format!("d{i}"), &h, "X2", "r", "N"));
    }
    Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes,
        cables,
    })
}

fn alternar(s: &mut Simulador, n: &str) {
    s.accionar(&Accion::Alternar { nombre: n.into() }).unwrap();
    s.avanzar(PAUSA);
}
fn encendido(s: &Simulador, n: &str) -> bool {
    s.aparato(n).unwrap().energizado
}

#[test]
fn sensor_na_cierra_al_accionarlo_y_queda_accionado() {
    let mut s = con_pilotos(&[("SQ1", "13", "14")]).unwrap();
    assert!(!encendido(&s, "H1"));
    alternar(&mut s, "SQ1");
    assert!(encendido(&s, "H1"));
    s.avanzar(5000);
    assert!(encendido(&s, "H1"), "no se suelta solo");
    alternar(&mut s, "SQ1");
    assert!(!encendido(&s, "H1"));
}

#[test]
fn sensor_nc_conduce_en_reposo_y_abre_al_accionarlo() {
    let mut s = con_pilotos(&[("B1", "11", "12")]).unwrap();
    assert!(encendido(&s, "H1"));
    alternar(&mut s, "B1");
    assert!(!encendido(&s, "H1"));
    alternar(&mut s, "B1");
    assert!(encendido(&s, "H1"));
}

#[test]
fn un_sensor_con_contacto_na_y_nc_conmuta_los_dos_a_la_vez() {
    // Mismo aparato (B2) dibujado con sus dos contactos.
    let mut s = con_pilotos(&[("B2", "13", "14"), ("B2", "21", "22")]).unwrap();
    assert!(!encendido(&s, "H1"));
    assert!(encendido(&s, "H2"));
    alternar(&mut s, "B2");
    assert!(encendido(&s, "H1"));
    assert!(!encendido(&s, "H2"));
}

#[test]
fn dos_sensores_distintos_son_independientes() {
    let mut s = con_pilotos(&[("SQ1", "13", "14"), ("SQ2", "13", "14")]).unwrap();
    alternar(&mut s, "SQ2");
    assert!(!encendido(&s, "H1"));
    assert!(encendido(&s, "H2"));
}

#[test]
fn un_sensor_no_se_aprieta_como_pulsador() {
    let mut s = con_pilotos(&[("SQ1", "13", "14")]).unwrap();
    let r = s.accionar(&Accion::Presionar {
        nombre: "SQ1".into(),
    });
    assert!(r.is_err(), "solo se alterna");
}

#[test]
fn un_sensor_rechaza_bornes_que_no_existen() {
    assert!(con_pilotos(&[("SQ1", "A1", "A2")]).is_err());
}
