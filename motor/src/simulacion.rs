//! Simulación lógica del circuito: nodos, potenciales, cargas y contactos.
//!
//! Modelo (ver el plan, "Modelo de simulación"):
//! - Cada borne físico es (aparato, rótulo). Los símbolos de un mismo aparato
//!   (misma designación, por ejemplo KM1) comparten sus bornes.
//! - Los cables unen bornes. Los contactos cerrados también. Lo que queda unido
//!   forma un nodo.
//! - Cada nodo recibe los potenciales de las fuentes que le llegan.
//! - Una carga (bobina, piloto) se energiza si sus dos bornes ven una tensión válida.
//! - Se repite hasta que nada cambia. Si no se estabiliza, es un circuito oscilante.
//!
//! En el bloque 1 los contactores conmutan al instante; el bloque 2 suma tiempos.

use std::collections::{BTreeSet, HashMap};

use serde::{Deserialize, Serialize};
use tsify::Tsify;

use crate::bornes::{validez, Clase, Contacto, Validez, POLOS};
use crate::esquema::{Esquema, TipoComponente};
use crate::validacion::revisar;

/// Iteraciones máximas para estabilizar el circuito en un instante.
const MAX_ITERACIONES: usize = 64;

/// Tensión nominal de bobinas y pilotos en el bloque 1.
const TENSION_NOMINAL: u16 = 220;

// ---------------------------------------------------------------------------
// Tipos públicos (contrato con la interfaz)
// ---------------------------------------------------------------------------

/// Potenciales de la red de alimentación.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize, Tsify,
)]
pub enum Potencial {
    L1,
    L2,
    L3,
    N,
    PE,
}

impl Potencial {
    const TODOS: [Potencial; 5] = [
        Potencial::L1,
        Potencial::L2,
        Potencial::L3,
        Potencial::N,
        Potencial::PE,
    ];

    fn bit(self) -> u8 {
        match self {
            Potencial::L1 => 1,
            Potencial::L2 => 2,
            Potencial::L3 => 4,
            Potencial::N => 8,
            Potencial::PE => 16,
        }
    }
}

/// Lo que el usuario hace sobre un aparato, identificado por su designación.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(tag = "tipo", rename_all = "snake_case")]
pub enum Accion {
    /// Apretar un pulsador (o golpear una seta de emergencia).
    Presionar { nombre: String },
    /// Soltar un pulsador.
    Soltar { nombre: String },
    /// Cambiar de posición un selector, una seta o un interruptor.
    Alternar { nombre: String },
    /// Provocar el disparo de una protección (simula sobrecarga o fusión).
    Disparar { nombre: String },
    /// Rearmar una protección disparada o reponer un fusible.
    Rearmar { nombre: String },
}

/// Estado completo para que la interfaz dibuje.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct EstadoSimulacion {
    pub dispositivos: Vec<EstadoDispositivo>,
    pub cables: Vec<EstadoCable>,
    pub fallas: Vec<Falla>,
    pub advertencias: Vec<Advertencia>,
    /// Mensajes en castellano, en el mismo orden que `fallas`.
    pub mensajes_fallas: Vec<String>,
    /// Mensajes en castellano, en el mismo orden que `advertencias`.
    pub mensajes_advertencias: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct EstadoDispositivo {
    pub nombre: String,
    pub tipo: TipoComponente,
    /// Contactos NA cerrados / NC abiertos (contactor atraído, pulsador apretado,
    /// térmico disparado, interruptor cerrado).
    pub activo: bool,
    /// Bobina o piloto con tensión.
    pub energizado: bool,
    pub disparado: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct EstadoCable {
    pub id: String,
    /// Potenciales presentes en el cable (vacío = sin tensión).
    pub potenciales: Vec<Potencial>,
}

/// Fallas que detienen la simulación.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(tag = "tipo", rename_all = "snake_case")]
pub enum Falla {
    Cortocircuito {
        potenciales: Vec<Potencial>,
        cables: Vec<String>,
    },
    Oscilacion {
        dispositivos: Vec<String>,
    },
}

/// Situaciones anómalas que no detienen la simulación.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(tag = "tipo", rename_all = "snake_case")]
pub enum Advertencia {
    TensionIncorrecta {
        nombre: String,
        aplicada: u16,
        nominal: u16,
    },
    SinSimularTodavia {
        nombre: String,
    },
}

/// Errores del esquema que impiden simularlo.
#[derive(Debug, Clone, PartialEq)]
pub enum ErrorEsquema {
    Estructura(String),
    BorneInvalido { nombre: String, borne: String },
    NombreConVariosTipos { nombre: String },
    ContactoAmbiguo { nombre: String, numero: u8 },
}

impl ErrorEsquema {
    pub fn mensaje(&self) -> String {
        match self {
            ErrorEsquema::Estructura(m) => m.clone(),
            ErrorEsquema::BorneInvalido { nombre, borne } => {
                format!("{nombre} no tiene un borne «{borne}».")
            }
            ErrorEsquema::NombreConVariosTipos { nombre } => format!(
                "La designación {nombre} se usa para aparatos de distinto tipo. Cada aparato necesita un nombre propio."
            ),
            ErrorEsquema::ContactoAmbiguo { nombre, numero } => format!(
                "En {nombre}, el contacto número {numero} aparece a la vez como NA y como NC."
            ),
        }
    }
}

/// Error al aplicar una acción.
#[derive(Debug, Clone, PartialEq)]
pub enum ErrorAccion {
    AparatoInexistente(String),
    NoAdmite {
        nombre: String,
        accion: &'static str,
    },
}

impl ErrorAccion {
    pub fn mensaje(&self) -> String {
        match self {
            ErrorAccion::AparatoInexistente(n) => format!("No hay ningún aparato llamado {n}."),
            ErrorAccion::NoAdmite { nombre, accion } => {
                format!("A {nombre} no se lo puede {accion}.")
            }
        }
    }
}

fn mensaje_falla(f: &Falla) -> String {
    match f {
        Falla::Cortocircuito { potenciales, .. } => {
            let p: Vec<String> = potenciales.iter().map(|p| format!("{p:?}")).collect();
            format!(
                "Cortocircuito: se juntan {} sin una carga en el medio. La simulación se detuvo.",
                p.join(" y ")
            )
        }
        Falla::Oscilacion { dispositivos } => format!(
            "Circuito oscilante: {} conmuta sin parar (por ejemplo, una bobina que se corta con su propio contacto).",
            dispositivos.join(", ")
        ),
    }
}

fn mensaje_advertencia(a: &Advertencia) -> String {
    match a {
        Advertencia::TensionIncorrecta {
            nombre,
            aplicada,
            nominal,
        } => format!("{nombre} es de {nominal} V y recibe {aplicada} V."),
        Advertencia::SinSimularTodavia { nombre } => {
            format!("{nombre} todavía no se simula; llega en un próximo bloque.")
        }
    }
}

// ---------------------------------------------------------------------------
// Modelo interno
// ---------------------------------------------------------------------------

/// Estado interno de un aparato.
#[derive(Debug, Clone)]
struct Aparato {
    nombre: String,
    tipo: TipoComponente,
    presionado: bool,
    enclavado: bool,
    disparado: bool,
    cerrado: bool,
    energizado: bool,
}

impl Aparato {
    fn nuevo(nombre: String, tipo: TipoComponente) -> Self {
        let cerrado = matches!(
            tipo,
            TipoComponente::InterruptorTermomagnetico | TipoComponente::Guardamotor
        );
        Aparato {
            nombre,
            tipo,
            presionado: false,
            enclavado: false,
            disparado: false,
            cerrado,
            energizado: false,
        }
    }

    /// Estado del que dependen los contactos: NA conduce si está activo, NC si no.
    fn activo(&self) -> bool {
        use TipoComponente as T;
        match self.tipo {
            T::Contactor | T::ReleAuxiliar => self.cerrado,
            T::PulsadorNa | T::PulsadorNc => self.presionado,
            T::PulsadorEmergencia | T::Selector => self.enclavado,
            T::ReleTermico | T::Fusible => self.disparado,
            T::InterruptorTermomagnetico | T::Guardamotor => self.cerrado && !self.disparado,
            T::AlimentacionTrifasica
            | T::AlimentacionMonofasica
            | T::LuzPiloto
            | T::Borne
            | T::TemporizadorConexion
            | T::TemporizadorDesconexion
            | T::EnclavamientoMecanico
            | T::MotorTrifasico3Bornes
            | T::MotorTrifasico6Bornes
            | T::MotorMonofasico => false,
        }
    }
}

/// Cómo conduce un tramo interno entre dos bornes.
#[derive(Debug, Clone, Copy)]
enum Conduccion {
    Siempre,
    /// Conduce si el aparato está activo.
    Na(usize),
    /// Conduce si el aparato NO está activo.
    Nc(usize),
}

#[derive(Debug, Clone, Copy)]
struct Puente {
    a: usize,
    b: usize,
    conduccion: Conduccion,
}

#[derive(Debug, Clone, Copy)]
struct Carga {
    a: usize,
    b: usize,
    aparato: usize,
}

/// Unión de conjuntos para agrupar bornes en nodos.
struct Nodos {
    padre: Vec<usize>,
}

impl Nodos {
    fn new(n: usize) -> Self {
        Nodos {
            padre: (0..n).collect(),
        }
    }

    fn raiz(&mut self, mut x: usize) -> usize {
        while self.padre[x] != x {
            self.padre[x] = self.padre[self.padre[x]];
            x = self.padre[x];
        }
        x
    }

    fn unir(&mut self, a: usize, b: usize) {
        let (ra, rb) = (self.raiz(a), self.raiz(b));
        if ra != rb {
            self.padre[ra] = rb;
        }
    }
}

/// Simulación de un esquema.
pub struct Simulador {
    aparatos: Vec<Aparato>,
    por_nombre: HashMap<String, usize>,
    /// Cantidad de bornes físicos.
    bornes: usize,
    cables: Vec<(String, usize, usize)>,
    puentes: Vec<Puente>,
    cargas: Vec<Carga>,
    fuentes: Vec<(usize, Potencial)>,
    advertencias_fijas: Vec<Advertencia>,
    // Resultado del último cálculo
    potencial_borne: Vec<u8>,
    fallas: Vec<Falla>,
    advertencias: Vec<Advertencia>,
}

impl Simulador {
    /// Prepara la simulación. Devuelve todos los errores del esquema juntos.
    pub fn nuevo(esquema: &Esquema) -> Result<Simulador, Vec<ErrorEsquema>> {
        let mut errores: Vec<ErrorEsquema> = revisar(esquema)
            .mensajes
            .into_iter()
            .map(ErrorEsquema::Estructura)
            .collect();
        if !errores.is_empty() {
            return Err(errores);
        }

        // Aparatos: un aparato por designación.
        let mut aparatos: Vec<Aparato> = Vec::new();
        let mut por_nombre: HashMap<String, usize> = HashMap::new();
        let mut aparato_de_componente: HashMap<&str, usize> = HashMap::new();
        for c in &esquema.componentes {
            let idx = match por_nombre.get(&c.nombre) {
                Some(&i) => {
                    if aparatos[i].tipo != c.tipo {
                        let e = ErrorEsquema::NombreConVariosTipos {
                            nombre: c.nombre.clone(),
                        };
                        if !errores.contains(&e) {
                            errores.push(e);
                        }
                    }
                    i
                }
                None => {
                    aparatos.push(Aparato::nuevo(c.nombre.clone(), c.tipo));
                    por_nombre.insert(c.nombre.clone(), aparatos.len() - 1);
                    aparatos.len() - 1
                }
            };
            aparato_de_componente.insert(c.id.as_str(), idx);
        }

        // Bornes físicos usados en el cableado.
        let mut indice: HashMap<(usize, String), usize> = HashMap::new();
        let mut usados: Vec<BTreeSet<String>> = vec![BTreeSet::new(); aparatos.len()];
        let mut cables = Vec::new();
        for cable in &esquema.cables {
            let mut puntas = [0usize; 2];
            for (k, p) in [&cable.desde, &cable.hasta].into_iter().enumerate() {
                let ap = aparato_de_componente[p.componente.as_str()];
                match validez(aparatos[ap].tipo, &p.borne) {
                    Validez::Invalido => {
                        let e = ErrorEsquema::BorneInvalido {
                            nombre: aparatos[ap].nombre.clone(),
                            borne: p.borne.clone(),
                        };
                        if !errores.contains(&e) {
                            errores.push(e);
                        }
                    }
                    Validez::Valido | Validez::SinSimular => {}
                }
                usados[ap].insert(p.borne.clone());
                let n = indice.len();
                puntas[k] = *indice.entry((ap, p.borne.clone())).or_insert(n);
            }
            cables.push((cable.id.clone(), puntas[0], puntas[1]));
        }

        // Contactos ambiguos: mismo número como NA y NC en un aparato.
        for (ap, bornes) in usados.iter().enumerate() {
            let mut vistos: HashMap<u8, Clase> = HashMap::new();
            for b in bornes {
                if let Some(c) = Contacto::leer(b) {
                    if aparatos[ap].tipo == TipoComponente::ReleTermico
                        || aparatos[ap].tipo == TipoComponente::Borne
                    {
                        continue;
                    }
                    if let Some(&otra) = vistos.get(&c.numero) {
                        if otra != c.clase {
                            errores.push(ErrorEsquema::ContactoAmbiguo {
                                nombre: aparatos[ap].nombre.clone(),
                                numero: c.numero,
                            });
                        }
                    }
                    vistos.insert(c.numero, c.clase);
                }
            }
        }

        if !errores.is_empty() {
            return Err(errores);
        }

        // Elementos internos de cada aparato.
        let mut puentes = Vec::new();
        let mut cargas = Vec::new();
        let mut fuentes = Vec::new();
        let mut advertencias_fijas = Vec::new();
        let borne = |ap: usize, b: &str| indice.get(&(ap, b.to_string())).copied();
        let mut puente = |ap: usize, a: &str, b: &str, conduccion: Conduccion| {
            if let (Some(a), Some(b)) = (borne(ap, a), borne(ap, b)) {
                puentes.push(Puente { a, b, conduccion });
            }
        };

        for (ap, aparato) in aparatos.iter().enumerate() {
            use TipoComponente as T;
            let contactos_aux = |puente: &mut dyn FnMut(usize, &str, &str, Conduccion)| {
                let mut hechos = BTreeSet::new();
                for b in &usados[ap] {
                    if let Some(c) = Contacto::leer(b) {
                        if hechos.insert(c) {
                            let (x, y) = c.bornes();
                            let cond = match c.clase {
                                Clase::Na => Conduccion::Na(ap),
                                Clase::Nc => Conduccion::Nc(ap),
                            };
                            puente(ap, &x, &y, cond);
                        }
                    }
                }
            };
            match aparato.tipo {
                T::AlimentacionTrifasica | T::AlimentacionMonofasica => {
                    for b in &usados[ap] {
                        let p = match b.as_str() {
                            "L1" | "L" => Potencial::L1,
                            "L2" => Potencial::L2,
                            "L3" => Potencial::L3,
                            "N" => Potencial::N,
                            _ => Potencial::PE,
                        };
                        fuentes.push((borne(ap, b).expect("borne usado"), p));
                    }
                }
                T::InterruptorTermomagnetico => {
                    for (a, b) in POLOS {
                        puente(ap, a, b, Conduccion::Na(ap));
                    }
                }
                T::Guardamotor => {
                    for (a, b) in POLOS {
                        puente(ap, a, b, Conduccion::Na(ap));
                    }
                    contactos_aux(&mut puente);
                }
                T::Fusible => puente(ap, "1", "2", Conduccion::Nc(ap)),
                T::ReleTermico => {
                    for (a, b) in POLOS {
                        puente(ap, a, b, Conduccion::Siempre);
                    }
                    puente(ap, "95", "96", Conduccion::Nc(ap));
                    puente(ap, "97", "98", Conduccion::Na(ap));
                }
                T::PulsadorNa | T::PulsadorNc | T::PulsadorEmergencia | T::Selector => {
                    contactos_aux(&mut puente);
                }
                T::Contactor | T::ReleAuxiliar => {
                    if aparato.tipo == T::Contactor {
                        for (a, b) in POLOS {
                            puente(ap, a, b, Conduccion::Na(ap));
                        }
                    }
                    contactos_aux(&mut puente);
                    if let (Some(a), Some(b)) = (borne(ap, "A1"), borne(ap, "A2")) {
                        cargas.push(Carga { a, b, aparato: ap });
                    }
                }
                T::LuzPiloto => {
                    if let (Some(a), Some(b)) = (borne(ap, "X1"), borne(ap, "X2")) {
                        cargas.push(Carga { a, b, aparato: ap });
                    }
                }
                T::Borne => {
                    let lista: Vec<&String> = usados[ap].iter().collect();
                    for par in lista.windows(2) {
                        puente(ap, par[0], par[1], Conduccion::Siempre);
                    }
                }
                T::TemporizadorConexion
                | T::TemporizadorDesconexion
                | T::EnclavamientoMecanico
                | T::MotorTrifasico3Bornes
                | T::MotorTrifasico6Bornes
                | T::MotorMonofasico => {
                    advertencias_fijas.push(Advertencia::SinSimularTodavia {
                        nombre: aparato.nombre.clone(),
                    });
                }
            }
        }

        let bornes = indice.len();
        let mut sim = Simulador {
            aparatos,
            por_nombre,
            bornes,
            cables,
            puentes,
            cargas,
            fuentes,
            advertencias_fijas,
            potencial_borne: vec![0; bornes],
            fallas: Vec::new(),
            advertencias: Vec::new(),
        };
        sim.resolver();
        Ok(sim)
    }

    /// Aplica una acción del usuario y recalcula el circuito.
    pub fn accionar(&mut self, accion: &Accion) -> Result<(), ErrorAccion> {
        use TipoComponente as T;
        let (nombre, verbo) = match accion {
            Accion::Presionar { nombre } => (nombre, "presionar"),
            Accion::Soltar { nombre } => (nombre, "soltar"),
            Accion::Alternar { nombre } => (nombre, "accionar"),
            Accion::Disparar { nombre } => (nombre, "disparar"),
            Accion::Rearmar { nombre } => (nombre, "rearmar"),
        };
        let &i = self
            .por_nombre
            .get(nombre)
            .ok_or_else(|| ErrorAccion::AparatoInexistente(nombre.clone()))?;
        let no_admite = || ErrorAccion::NoAdmite {
            nombre: nombre.clone(),
            accion: verbo,
        };
        let a = &mut self.aparatos[i];
        match (accion, a.tipo) {
            (Accion::Presionar { .. }, T::PulsadorNa | T::PulsadorNc) => a.presionado = true,
            (Accion::Presionar { .. }, T::PulsadorEmergencia) => a.enclavado = true,
            (Accion::Soltar { .. }, T::PulsadorNa | T::PulsadorNc) => a.presionado = false,
            (Accion::Soltar { .. }, T::PulsadorEmergencia) => {}
            (Accion::Alternar { .. }, T::PulsadorEmergencia | T::Selector) => {
                a.enclavado = !a.enclavado
            }
            (Accion::Alternar { .. }, T::InterruptorTermomagnetico | T::Guardamotor) => {
                if a.disparado {
                    // Rearmar y cerrar en un solo movimiento, como en la palanca real.
                    a.disparado = false;
                    a.cerrado = true;
                } else {
                    a.cerrado = !a.cerrado;
                }
            }
            (
                Accion::Disparar { .. },
                T::ReleTermico | T::Fusible | T::Guardamotor | T::InterruptorTermomagnetico,
            ) => a.disparado = true,
            (
                Accion::Rearmar { .. },
                T::ReleTermico | T::Fusible | T::Guardamotor | T::InterruptorTermomagnetico,
            ) => a.disparado = false,
            _ => return Err(no_admite()),
        }
        self.resolver();
        Ok(())
    }

    /// Estado actual para la interfaz.
    pub fn estado(&self) -> EstadoSimulacion {
        let lista = |mascara: u8| -> Vec<Potencial> {
            Potencial::TODOS
                .into_iter()
                .filter(|p| mascara & p.bit() != 0)
                .collect()
        };
        EstadoSimulacion {
            dispositivos: self
                .aparatos
                .iter()
                .map(|a| EstadoDispositivo {
                    nombre: a.nombre.clone(),
                    tipo: a.tipo,
                    activo: a.activo(),
                    energizado: a.energizado,
                    disparado: a.disparado,
                })
                .collect(),
            cables: self
                .cables
                .iter()
                .map(|(id, a, _)| EstadoCable {
                    id: id.clone(),
                    potenciales: lista(self.potencial_borne[*a]),
                })
                .collect(),
            mensajes_fallas: self.fallas.iter().map(mensaje_falla).collect(),
            mensajes_advertencias: self.advertencias.iter().map(mensaje_advertencia).collect(),
            fallas: self.fallas.clone(),
            advertencias: self.advertencias.clone(),
        }
    }

    /// Estado de un aparato por nombre (útil en pruebas).
    pub fn aparato(&self, nombre: &str) -> Option<EstadoDispositivo> {
        let est = self.estado();
        est.dispositivos.into_iter().find(|d| d.nombre == nombre)
    }

    /// Recalcula hasta que el circuito se estabiliza.
    fn resolver(&mut self) {
        self.fallas.clear();
        self.advertencias = self.advertencias_fijas.clone();

        for _ in 0..MAX_ITERACIONES {
            let mut nodos = self.armar_nodos();
            let mut mascara: HashMap<usize, u8> = HashMap::new();
            for &(b, p) in &self.fuentes {
                *mascara.entry(nodos.raiz(b)).or_default() |= p.bit();
            }
            for b in 0..self.bornes {
                let r = nodos.raiz(b);
                self.potencial_borne[b] = mascara.get(&r).copied().unwrap_or(0);
            }

            // Cortocircuitos: un nodo con dos potenciales distintos.
            let mut raices_en_corto: Vec<usize> = mascara
                .iter()
                .filter(|(_, &m)| es_corto(m))
                .map(|(&r, _)| r)
                .collect();
            if !raices_en_corto.is_empty() {
                raices_en_corto.sort_unstable();
                for r in raices_en_corto {
                    let cables = self
                        .cables
                        .iter()
                        .filter(|(_, a, _)| nodos.raiz(*a) == r)
                        .map(|(id, _, _)| id.clone())
                        .collect();
                    let potenciales = Potencial::TODOS
                        .into_iter()
                        .filter(|p| mascara[&r] & p.bit() != 0)
                        .collect();
                    self.fallas.push(Falla::Cortocircuito {
                        potenciales,
                        cables,
                    });
                }
                for a in &mut self.aparatos {
                    a.energizado = false;
                }
                return;
            }

            // Cargas energizadas.
            let mut energizado = vec![false; self.aparatos.len()];
            let mut advertencias = Vec::new();
            for c in &self.cargas {
                let t = tension(self.potencial_borne[c.a], self.potencial_borne[c.b]);
                if t > 0 {
                    energizado[c.aparato] = true;
                    if t != TENSION_NOMINAL {
                        advertencias.push(Advertencia::TensionIncorrecta {
                            nombre: self.aparatos[c.aparato].nombre.clone(),
                            aplicada: t,
                            nominal: TENSION_NOMINAL,
                        });
                    }
                }
            }

            // Nuevo estado: los contactores siguen a su bobina (sin retardo en el bloque 1).
            let mut cambiaron = Vec::new();
            for (i, a) in self.aparatos.iter_mut().enumerate() {
                a.energizado = energizado[i];
                if matches!(
                    a.tipo,
                    TipoComponente::Contactor | TipoComponente::ReleAuxiliar
                ) && a.cerrado != a.energizado
                {
                    a.cerrado = a.energizado;
                    cambiaron.push(a.nombre.clone());
                }
            }

            if cambiaron.is_empty() {
                self.advertencias.extend(advertencias);
                return;
            }
        }

        // No se estabilizó: identificar quiénes siguen conmutando.
        let mut oscilan = BTreeSet::new();
        for _ in 0..4 {
            let antes: Vec<bool> = self.aparatos.iter().map(|a| a.cerrado).collect();
            self.paso_sin_verificar();
            for (i, a) in self.aparatos.iter().enumerate() {
                if a.cerrado != antes[i] {
                    oscilan.insert(a.nombre.clone());
                }
            }
        }
        self.fallas.push(Falla::Oscilacion {
            dispositivos: oscilan.into_iter().collect(),
        });
    }

    /// Un paso de cálculo sin chequeos, para identificar oscilaciones.
    fn paso_sin_verificar(&mut self) {
        let mut nodos = self.armar_nodos();
        let mut mascara: HashMap<usize, u8> = HashMap::new();
        for &(b, p) in &self.fuentes {
            *mascara.entry(nodos.raiz(b)).or_default() |= p.bit();
        }
        let pot = |nodos: &mut Nodos, b: usize| mascara.get(&nodos.raiz(b)).copied().unwrap_or(0);
        let mut energizado = vec![false; self.aparatos.len()];
        for c in &self.cargas {
            if tension(pot(&mut nodos, c.a), pot(&mut nodos, c.b)) > 0 {
                energizado[c.aparato] = true;
            }
        }
        for (i, a) in self.aparatos.iter_mut().enumerate() {
            a.energizado = energizado[i];
            if matches!(
                a.tipo,
                TipoComponente::Contactor | TipoComponente::ReleAuxiliar
            ) {
                a.cerrado = a.energizado;
            }
        }
    }

    /// Agrupa los bornes en nodos según cables y contactos cerrados.
    fn armar_nodos(&self) -> Nodos {
        let mut nodos = Nodos::new(self.bornes);
        for &(_, a, b) in &self.cables {
            nodos.unir(a, b);
        }
        for p in &self.puentes {
            let conduce = match p.conduccion {
                Conduccion::Siempre => true,
                Conduccion::Na(ap) => self.aparatos[ap].activo(),
                Conduccion::Nc(ap) => !self.aparatos[ap].activo(),
            };
            if conduce {
                nodos.unir(p.a, p.b);
            }
        }
        nodos
    }
}

/// ¿La máscara de potenciales junta dos fuentes distintas?
fn es_corto(m: u8) -> bool {
    let vivos = m & 0b1111; // L1 L2 L3 N
    let tierra = m & Potencial::PE.bit() != 0;
    vivos.count_ones() >= 2 || (tierra && m & 0b0111 != 0)
}

/// Tensión entre dos nodos (0 si no hay tensión válida).
fn tension(a: u8, b: u8) -> u16 {
    let fa = a & 0b0111;
    let fb = b & 0b0111;
    let na = a & Potencial::N.bit() != 0;
    let nb = b & Potencial::N.bit() != 0;
    if (fa != 0 && nb) || (fb != 0 && na) {
        220
    } else if fa != 0 && fb != 0 && fa != fb {
        380
    } else {
        0
    }
}
