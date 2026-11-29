//! Puntos de unión del lienzo: un componente de tipo `borne` con un solo borne "1".
//! Junta los cables que llegan a él; dos cables que se cruzan sin unión no se conectan.

use motor::esquema::{Cable, Componente, Esquema, PuntoConexion, TipoComponente};
use motor::simulacion::Simulador;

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

fn encendidos(e: &Esquema) -> Vec<String> {
    let s = Simulador::nuevo(e).expect("esquema válido");
    s.estado()
        .dispositivos
        .into_iter()
        .filter(|d| d.tipo == T::LuzPiloto && d.energizado)
        .map(|d| d.nombre)
        .collect()
}

#[test]
fn una_union_reparte_la_fase_a_dos_ramales() {
    // L → X1, y desde X1 salen dos ramales a H1 y H2; los dos vuelven a N.
    let e = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            comp("RED", T::AlimentacionMonofasica),
            comp("X1", T::Borne),
            comp("H1", T::LuzPiloto),
            comp("H2", T::LuzPiloto),
        ],
        cables: vec![
            cable(1, "RED:L", "X1:1"),
            cable(2, "X1:1", "H1:X1"),
            cable(3, "X1:1", "H2:X1"),
            cable(4, "H1:X2", "RED:N"),
            cable(5, "H2:X2", "RED:N"),
        ],
    };
    assert_eq!(encendidos(&e), ["H1", "H2"]);
}

#[test]
fn dos_uniones_distintas_no_se_juntan() {
    // X1 lleva la fase a H1; X2 queda aislada, así que H2 no enciende.
    let e = Esquema {
        version: 1,
        titulo: String::new(),
        componentes: vec![
            comp("RED", T::AlimentacionMonofasica),
            comp("X1", T::Borne),
            comp("X2", T::Borne),
            comp("H1", T::LuzPiloto),
            comp("H2", T::LuzPiloto),
        ],
        cables: vec![
            cable(1, "RED:L", "X1:1"),
            cable(2, "X1:1", "H1:X1"),
            cable(3, "X2:1", "H2:X1"),
            cable(4, "H1:X2", "RED:N"),
            cable(5, "H2:X2", "RED:N"),
        ],
    };
    assert_eq!(encendidos(&e), ["H1"]);
}
