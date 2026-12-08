//! Bloque 9: polos de 1 a 4, interruptor diferencial y conmutadores de varias posiciones.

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

fn cable(n: usize, c1: &str, b1: &str, c2: &str, b2: &str) -> Cable {
    let punto = |c: &str, b: &str| PuntoConexion {
        componente: c.into(),
        borne: b.into(),
    };
    Cable {
        id: format!("w{n}"),
        desde: punto(c1, b1),
        hasta: punto(c2, b2),
        puntos: Vec::new(),
    }
}

/// Arma un esquema con la red monofásica `r`, los componentes dados y los cables
/// `(componente, borne, componente, borne)`.
fn armar(
    componentes: Vec<Componente>,
    cables: &[(&str, &str, &str, &str)],
) -> Result<Simulador, Vec<ErrorEsquema>> {
    let mut todos = vec![componente("r", T::AlimentacionMonofasica, "RED")];
    todos.extend(componentes);
    Simulador::nuevo(&Esquema {
        version: 1,
        titulo: String::new(),
        componentes: todos,
        cables: cables
            .iter()
            .enumerate()
            .map(|(i, (a, b, c, d))| cable(i, a, b, c, d))
            .collect(),
    })
}

fn accionar(s: &mut Simulador, a: Accion) {
    s.accionar(&a).unwrap();
    s.avanzar(PAUSA);
}
fn alternar(s: &mut Simulador, n: &str) {
    accionar(s, Accion::Alternar { nombre: n.into() });
}
fn on(s: &Simulador, n: &str) -> bool {
    s.aparato(n).unwrap().energizado
}

/// Piloto H1 entre la fase (por `fase`) y el neutro (por `neutro`).
fn piloto() -> Componente {
    componente("h", T::LuzPiloto, "H1")
}

#[test]
fn el_cuarto_polo_corta_el_neutro() {
    // L -> H1 directo; el neutro vuelve por el polo 7-8 de una termomagnética tetrapolar.
    let mut s = armar(
        vec![
            piloto(),
            componente("q", T::InterruptorTermomagnetico, "Q1"),
        ],
        &[
            ("r", "L", "h", "X1"),
            ("h", "X2", "q", "7"),
            ("q", "8", "r", "N"),
        ],
    )
    .unwrap();
    assert!(on(&s, "H1"));
    alternar(&mut s, "Q1");
    assert!(!on(&s, "H1"), "abrir la tetrapolar corta también el neutro");
}

#[test]
fn un_fusible_acepta_hasta_el_cuarto_polo_pero_un_termico_no() {
    let ok = armar(
        vec![piloto(), componente("f", T::Fusible, "F1")],
        &[
            ("r", "L", "f", "7"),
            ("f", "8", "h", "X1"),
            ("h", "X2", "r", "N"),
        ],
    );
    assert!(ok.is_ok());
    let mal = armar(
        vec![componente("f", T::ReleTermico, "F2")],
        &[("r", "L", "f", "7")],
    );
    assert!(mal.is_err());
}

fn con_diferencial() -> Simulador {
    armar(
        vec![piloto(), componente("d", T::InterruptorDiferencial, "Q2")],
        &[
            ("r", "L", "d", "1"),
            ("d", "2", "h", "X1"),
            ("r", "N", "d", "3"),
            ("d", "4", "h", "X2"),
        ],
    )
    .unwrap()
}

#[test]
fn el_diferencial_conduce_se_dispara_con_la_prueba_y_se_rearma() {
    let mut s = con_diferencial();
    assert!(on(&s, "H1"), "arranca cerrado");
    accionar(
        &mut s,
        Accion::Disparar {
            nombre: "Q2".into(),
        },
    );
    assert!(!on(&s, "H1"));
    assert!(s.aparato("Q2").unwrap().disparado);
    // Rearmar y cerrar de una, como la palanca real.
    alternar(&mut s, "Q2");
    assert!(on(&s, "H1"));
    assert!(!s.aparato("Q2").unwrap().disparado);
}

#[test]
fn el_diferencial_tambien_se_abre_a_mano() {
    let mut s = con_diferencial();
    alternar(&mut s, "Q2");
    assert!(!on(&s, "H1"));
    alternar(&mut s, "Q2");
    assert!(on(&s, "H1"));
}

#[test]
fn el_diferencial_de_dos_polos_no_corta_un_cortocircuito() {
    // La falla detiene la simulación; el diferencial común no aparece como disparado.
    let mut s = armar(
        vec![componente("d", T::InterruptorDiferencial, "Q2")],
        &[
            ("r", "L", "d", "1"),
            ("d", "2", "d", "3"),
            ("d", "4", "r", "N"),
        ],
    )
    .unwrap();
    s.avanzar(PAUSA);
    assert!(
        !s.estado().fallas.is_empty(),
        "la falla sigue sin protección"
    );
    assert!(!s.aparato("Q2").unwrap().disparado);
}

#[test]
fn el_cuarto_polo_del_diferencial_corta_el_neutro() {
    let mut s = armar(
        vec![piloto(), componente("d", T::InterruptorDiferencial, "Q2")],
        &[
            ("r", "L", "h", "X1"),
            ("h", "X2", "d", "7"),
            ("d", "8", "r", "N"),
        ],
    )
    .unwrap();
    assert!(on(&s, "H1"));
    alternar(&mut s, "Q2");
    assert!(!on(&s, "H1"), "abrirlo corta el retorno por el neutro");
}

/// Conmutador `K` con un contacto NA por posición, cada uno a su piloto.
fn con_conmutador(contactos: &[&str]) -> Simulador {
    let mut componentes = vec![componente("k", T::Conmutador, "S1")];
    let mut cables = vec![];
    let mut texto: Vec<(String, String, String, String)> = vec![];
    for (i, c) in contactos.iter().enumerate() {
        let h = format!("h{i}");
        componentes.push(componente(&h, T::LuzPiloto, &format!("H{}", i + 1)));
        let salida = format!("{}{}", &c[..1], "4");
        texto.push(("r".into(), "L".into(), "k".into(), (*c).into()));
        texto.push(("k".into(), salida, h.clone(), "X1".into()));
        texto.push((h, "X2".into(), "r".into(), "N".into()));
    }
    for (a, b, c, d) in &texto {
        cables.push((a.as_str(), b.as_str(), c.as_str(), d.as_str()));
    }
    armar(componentes, &cables).unwrap()
}

#[test]
fn el_conmutador_i_0_ii_empieza_en_cero_y_da_la_vuelta_por_el_centro() {
    let mut s = con_conmutador(&["13", "23"]);
    assert!(!on(&s, "H1") && !on(&s, "H2"));
    assert_eq!(s.estado().dispositivos[1].posicion, Some(0));
    alternar(&mut s, "S1");
    assert!(on(&s, "H1") && !on(&s, "H2"));
    alternar(&mut s, "S1");
    assert!(!on(&s, "H1") && on(&s, "H2"));
    alternar(&mut s, "S1");
    assert!(!on(&s, "H1") && !on(&s, "H2"), "vuelve al centro");
}

#[test]
fn el_conmutador_i_ii_iii_empieza_en_i_y_no_tiene_centro() {
    let mut s = con_conmutador(&["13", "23", "33"]);
    assert!(on(&s, "H1") && !on(&s, "H2") && !on(&s, "H3"));
    alternar(&mut s, "S1");
    assert!(on(&s, "H2") && !on(&s, "H1"));
    alternar(&mut s, "S1");
    assert!(on(&s, "H3") && !on(&s, "H2"));
    alternar(&mut s, "S1");
    assert!(on(&s, "H1") && !on(&s, "H3"), "de III vuelve a I");
}

#[test]
fn el_conmutador_rechaza_bornes_que_no_son_contactos_na() {
    let r = armar(
        vec![componente("k", T::Conmutador, "S1")],
        &[("r", "L", "k", "11")],
    );
    assert!(r.is_err());
}

#[test]
fn el_conmutador_de_cruce_invierte_las_dos_conexiones() {
    // L entra por 1 y por 2 entra N: en reposo 1-3 y 2-4; accionado 1-4 y 2-3.
    let mut s = armar(
        vec![
            componente("c", T::ConmutadorCruce, "S2"),
            componente("h1", T::LuzPiloto, "H1"),
            componente("h2", T::LuzPiloto, "H2"),
        ],
        &[
            ("r", "L", "c", "1"),
            ("c", "3", "h1", "X1"),
            ("c", "4", "h2", "X1"),
            ("h1", "X2", "r", "N"),
            ("h2", "X2", "r", "N"),
        ],
    )
    .unwrap();
    assert!(on(&s, "H1") && !on(&s, "H2"));
    alternar(&mut s, "S2");
    assert!(!on(&s, "H1") && on(&s, "H2"));
    alternar(&mut s, "S2");
    assert!(on(&s, "H1") && !on(&s, "H2"));
}

// Diferencial termomagnético: protege contra fuga (botón de prueba) y contra cortocircuito.

fn con_dtm() -> Simulador {
    armar(
        vec![
            piloto(),
            componente("d", T::InterruptorDiferencialTermomagnetico, "Q3"),
        ],
        &[
            ("r", "L", "d", "1"),
            ("d", "2", "h", "X1"),
            ("r", "N", "d", "3"),
            ("d", "4", "h", "X2"),
        ],
    )
    .unwrap()
}

#[test]
fn el_diferencial_termomagnetico_conduce_y_se_dispara_con_la_prueba() {
    let mut s = con_dtm();
    assert!(on(&s, "H1"));
    accionar(
        &mut s,
        Accion::Disparar {
            nombre: "Q3".into(),
        },
    );
    assert!(!on(&s, "H1"));
    alternar(&mut s, "Q3");
    assert!(on(&s, "H1"), "se rearma y cierra con la palanca");
}

#[test]
fn el_diferencial_termomagnetico_corta_el_cortocircuito() {
    // Fase y neutro unidos a través del aparato: la protección dispara y no queda falla.
    let mut s = armar(
        vec![componente(
            "d",
            T::InterruptorDiferencialTermomagnetico,
            "Q3",
        )],
        &[
            ("r", "L", "d", "1"),
            ("d", "2", "d", "3"),
            ("d", "4", "r", "N"),
        ],
    )
    .unwrap();
    s.avanzar(PAUSA);
    assert!(
        s.aparato("Q3").unwrap().disparado,
        "dispara por cortocircuito"
    );
}
