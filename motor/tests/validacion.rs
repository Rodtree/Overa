use motor::esquema::{Cable, Esquema, PuntoConexion, TipoComponente};
use motor::validacion::{revisar, Problema};
use pretty_assertions::assert_eq;

const ARRANQUE_DIRECTO: &str = include_str!("../../app/src/ejemplos/arranque-directo.json");

fn ejemplo() -> Esquema {
    serde_json::from_str(ARRANQUE_DIRECTO).expect("el ejemplo debe ser un esquema válido")
}

#[test]
fn el_ejemplo_se_lee_y_no_tiene_problemas() {
    let esquema = ejemplo();
    let resumen = revisar(&esquema);
    assert_eq!(resumen.cantidad_componentes, 22);
    assert_eq!(resumen.cantidad_cables, 25);
    assert_eq!(resumen.problemas, vec![]);
}

#[test]
fn los_componentes_van_a_la_hoja_1_por_defecto() {
    let esquema = ejemplo();
    assert!(esquema.componentes.iter().all(|c| c.hoja == 1));
    assert_eq!(esquema.componentes[5].tipo, TipoComponente::Contactor);
}

#[test]
fn guardar_y_volver_a_leer_da_el_mismo_esquema() {
    let esquema = ejemplo();
    let json = serde_json::to_string(&esquema).unwrap();
    let releido: Esquema = serde_json::from_str(&json).unwrap();
    assert_eq!(esquema, releido);
}

#[test]
fn detecta_id_repetido() {
    let mut esquema = ejemplo();
    esquema.componentes[1].id = "c1".into();
    let resumen = revisar(&esquema);
    assert!(resumen
        .problemas
        .contains(&Problema::IdRepetido { id: "c1".into() }));
}

#[test]
fn detecta_cable_a_componente_inexistente() {
    let mut esquema = ejemplo();
    esquema.cables.push(Cable {
        id: "w99".into(),
        desde: PuntoConexion {
            componente: "c1".into(),
            borne: "L".into(),
        },
        hasta: PuntoConexion {
            componente: "fantasma".into(),
            borne: "1".into(),
        },
        puntos: Vec::new(),
    });
    let resumen = revisar(&esquema);
    assert_eq!(
        resumen.problemas,
        vec![Problema::CableAComponenteInexistente {
            cable: "w99".into(),
            componente: "fantasma".into()
        }]
    );
}

#[test]
fn detecta_cable_sobre_si_mismo() {
    let mut esquema = ejemplo();
    let punta = PuntoConexion {
        componente: "c2".into(),
        borne: "1".into(),
    };
    esquema.cables.push(Cable {
        id: "w50".into(),
        desde: punta.clone(),
        hasta: punta,
        puntos: Vec::new(),
    });
    let resumen = revisar(&esquema);
    assert_eq!(
        resumen.problemas,
        vec![Problema::CableSobreSiMismo {
            cable: "w50".into()
        }]
    );
}

#[test]
fn rechaza_version_futura_y_explica_por_que() {
    let mut esquema = ejemplo();
    esquema.version = 99;
    let resumen = revisar(&esquema);
    assert_eq!(
        resumen.problemas,
        vec![Problema::VersionNoSoportada { version: 99 }]
    );
    assert!(resumen.problemas[0].mensaje().contains("versión 99"));
}

#[test]
fn tipo_desconocido_falla_al_leer() {
    let roto = ARRANQUE_DIRECTO.replace("\"fusible\"", "\"tostadora\"");
    assert!(serde_json::from_str::<Esquema>(&roto).is_err());
}

#[test]
fn el_color_de_dibujo_se_guarda_y_no_afecta_la_simulacion() {
    use motor::esquema::Parametros;
    let json = r##"{"colorDibujo":"#d6336c"}"##;
    let p: Parametros = serde_json::from_str(json).unwrap();
    assert_eq!(p.color_dibujo.as_deref(), Some("#d6336c"));
    assert!(!p.es_vacio());
    assert_eq!(serde_json::to_string(&p).unwrap(), json);
    assert!(Parametros::default().es_vacio());
}
