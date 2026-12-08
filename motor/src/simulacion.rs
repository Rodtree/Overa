//! Simulación lógica del circuito: nodos, potenciales, cargas, contactos y tiempo.
//!
//! Modelo (ver el plan, "Modelo de simulación"):
//! - Cada borne físico es (aparato, rótulo). Los símbolos de un mismo aparato
//!   (misma designación, por ejemplo KM1) comparten sus bornes.
//! - Los cables unen bornes. Los contactos cerrados también. Lo que queda unido
//!   forma un nodo.
//! - Cada nodo recibe los potenciales de las fuentes que le llegan.
//! - Una carga (bobina, piloto) se energiza si sus dos bornes ven una tensión válida.
//! - El tiempo es propio, en milisegundos. Los contactores tardan en cerrar y abrir,
//!   y los temporizadores en conmutar: esos cambios se agendan en una cola de eventos.
//! - Un aparato que conmuta sin parar se detecta como circuito oscilante.
//! - Los motores trifásicos se evalúan con fasores: la tensión de cada devanado
//!   da el sentido de giro, la conexión (estrella o triángulo) y la falta de fase.
//! - Un cortocircuito hace disparar la protección más cercana a la falla; si
//!   ninguna lo corta, la simulación se detiene.

use std::cmp::Reverse;
use std::collections::{BTreeSet, BinaryHeap, HashMap, VecDeque};

use serde::{Deserialize, Serialize};
use tsify::Tsify;

use crate::bornes::{validez, Clase, Contacto, ContactoTemporizado, Validez, POLOS};
use crate::esquema::{Componente, Esquema, TipoComponente};
use crate::validacion::revisar;

/// Iteraciones máximas para estabilizar el circuito en un mismo instante.
const MAX_ITERACIONES: usize = 64;
/// Tensión nominal de bobinas y pilotos si el esquema no indica otra.
const TENSION_NOMINAL: u16 = 220;
/// Tensión de la fuente de continua.
const TENSION_CONTINUA: u16 = 24;
/// Tiempo que tarda un contactor en cerrar desde que su bobina recibe tensión.
pub const RETARDO_CIERRE_MS: u64 = 20;
/// Tiempo que tarda un contactor en abrir desde que su bobina pierde tensión.
pub const RETARDO_APERTURA_MS: u64 = 15;
/// Tiempo de un temporizador si el esquema no indica otro.
pub const RETARDO_TEMPORIZADOR_MS: u64 = 5000;
/// Tiempo muerto entre la estrella y el triángulo, por defecto.
pub const MUERTO_ESTRELLA_TRIANGULO_MS: u64 = 100;
/// Cuenta de un contador, por defecto.
pub const CUENTA_CONTADOR: u32 = 10;
/// Si un aparato conmuta más de `MAX_CONMUTACIONES` veces en esta ventana, oscila.
const VENTANA_OSCILACION_MS: u64 = 500;
const MAX_CONMUTACIONES: usize = 10;
/// Tiempo que tarda el relé térmico (o el guardamotor) en disparar con el motor en falta de fase.
pub const RETARDO_FALTA_DE_FASE_MS: u64 = 4000;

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
    /// Positivo de la fuente de continua.
    Mas,
    /// Negativo de la fuente de continua.
    Menos,
}

impl Potencial {
    const TODOS: [Potencial; 7] = [
        Potencial::L1,
        Potencial::L2,
        Potencial::L3,
        Potencial::N,
        Potencial::PE,
        Potencial::Mas,
        Potencial::Menos,
    ];

    fn rotulo(self) -> &'static str {
        match self {
            Potencial::L1 => "L1",
            Potencial::L2 => "L2",
            Potencial::L3 => "L3",
            Potencial::N => "N",
            Potencial::PE => "PE",
            Potencial::Mas => "+",
            Potencial::Menos => "−",
        }
    }

    fn bit(self) -> u8 {
        match self {
            Potencial::L1 => 1,
            Potencial::L2 => 2,
            Potencial::L3 => 4,
            Potencial::N => 8,
            Potencial::PE => 16,
            Potencial::Mas => 32,
            Potencial::Menos => 64,
        }
    }

    fn lista(mascara: u8) -> Vec<Potencial> {
        Potencial::TODOS
            .into_iter()
            .filter(|p| mascara & p.bit() != 0)
            .collect()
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
    /// Cambiar una variable global de la simulación (temperatura, presión…), en su unidad.
    FijarVariable { variable: String, valor: f64 },
}

/// Variables globales de la simulación que miden los sensores: (nombre, valor inicial).
/// Unidades: temperatura en °C, presión y vacío en bar, nivel y luz en %, distancia en mm.
pub const VARIABLES: [(&str, f64); 6] = [
    ("temperatura", 20.0),
    ("presion", 0.0),
    ("vacio", 0.0),
    ("nivel", 0.0),
    ("luz", 0.0),
    ("distancia", 100.0),
];

/// Valor actual de una variable global.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct EstadoVariable {
    pub nombre: String,
    pub valor: f64,
}

/// Estado completo para que la interfaz dibuje.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct EstadoSimulacion {
    /// Tiempo de simulación transcurrido.
    pub tiempo_ms: u64,
    pub dispositivos: Vec<EstadoDispositivo>,
    pub cables: Vec<EstadoCable>,
    pub fallas: Vec<Falla>,
    pub advertencias: Vec<Advertencia>,
    /// Mensajes en castellano, en el mismo orden que `fallas`.
    pub mensajes_fallas: Vec<String>,
    /// Mensajes en castellano, en el mismo orden que `advertencias`.
    pub mensajes_advertencias: Vec<String>,
    /// Variables globales con su valor actual.
    pub variables: Vec<EstadoVariable>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct EstadoDispositivo {
    pub nombre: String,
    pub tipo: TipoComponente,
    /// Contactos NA cerrados / NC abiertos (contactor atraído, pulsador apretado,
    /// térmico disparado, interruptor cerrado, temporizador vencido).
    pub activo: bool,
    /// Bobina o piloto con tensión.
    pub energizado: bool,
    pub disparado: bool,
    /// Contactor con tensión que no puede cerrar por un enclavamiento mecánico.
    pub bloqueado: bool,
    /// Avance de la espera en curso de un temporizador, de 0 a 1.
    #[tsify(optional)]
    pub progreso: Option<f32>,
    /// Estado de marcha, solo para motores.
    #[tsify(optional)]
    pub motor: Option<EstadoMotor>,
    /// Posición actual de un conmutador (0 = centro).
    #[tsify(optional)]
    pub posicion: Option<u8>,
    /// Pulsos contados, solo para contadores.
    #[tsify(optional)]
    pub cuenta: Option<u32>,
    /// Temporizadores: duración del tramo de tiempo actual (ms).
    #[tsify(optional)]
    pub total_ms: Option<u32>,
    /// Temporizadores: milisegundos que lleva ese tramo (el «segundo interno» del aparato).
    #[tsify(optional)]
    pub transcurrido_ms: Option<u32>,
}

/// Cómo está un motor.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct EstadoMotor {
    pub marcha: Marcha,
    /// Solo motores de 6 bornes que giran.
    #[tsify(optional)]
    pub conexion: Option<ConexionMotor>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "snake_case")]
pub enum Marcha {
    Detenido,
    /// Secuencia L1-L2-L3 en U1-V1-W1.
    Horario,
    Antihorario,
    /// Le llegan tensiones desequilibradas (por ejemplo, solo dos fases): zumba y calienta.
    FaltaDeFase,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "snake_case")]
pub enum ConexionMotor {
    Estrella,
    Triangulo,
}

/// Por qué disparó una protección sola (no a mano).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "snake_case")]
pub enum MotivoDisparo {
    Cortocircuito,
    FaltaDeFase,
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
    Bloqueado {
        nombre: String,
    },
    /// Una protección disparó sola.
    Disparo {
        nombre: String,
        motivo: MotivoDisparo,
    },
    FaltaDeFase {
        nombre: String,
    },
    /// Un contacto genérico cuya designación no coincide con ningún aparato.
    ContactoSinAparato {
        nombre: String,
    },
}

/// Errores del esquema que impiden simularlo.
#[derive(Debug, Clone, PartialEq)]
pub enum ErrorEsquema {
    Estructura(String),
    BorneInvalido { nombre: String, borne: String },
    NombreConVariosTipos { nombre: String },
    EnclavamientoInvalido { nombre: String },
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
            ErrorEsquema::EnclavamientoInvalido { nombre } => format!(
                "El enclavamiento {nombre} tiene que vincular dos contactores existentes y distintos."
            ),
        }
    }
}

/// Error al aplicar una acción.
#[derive(Debug, Clone, PartialEq)]
pub enum ErrorAccion {
    AparatoInexistente(String),
    /// Una variable global que no existe (o un valor que no es un número).
    VariableInexistente(String),
    /// Un sensor que responde a una variable no se acciona a mano.
    ComandadoPorVariable {
        nombre: String,
        variable: &'static str,
    },
    NoAdmite {
        nombre: String,
        accion: &'static str,
    },
}

impl ErrorAccion {
    pub fn mensaje(&self) -> String {
        match self {
            ErrorAccion::AparatoInexistente(n) => format!("No hay ningún aparato llamado {n}."),
            ErrorAccion::VariableInexistente(n) => {
                format!("No hay ninguna variable «{n}» o su valor no es un número.")
            }
            ErrorAccion::ComandadoPorVariable { nombre, variable } => format!(
                "{nombre} responde a la variable {variable}: cambiala desde el panel de variables."
            ),
            ErrorAccion::NoAdmite { nombre, accion } => {
                format!("A {nombre} no se lo puede {accion}.")
            }
        }
    }
}

fn mensaje_falla(f: &Falla) -> String {
    match f {
        Falla::Cortocircuito { potenciales, .. } => {
            let p: Vec<&str> = potenciales.iter().map(|p| p.rotulo()).collect();
            format!(
                "Cortocircuito: se juntan {} sin una carga en el medio. La simulación se detuvo.",
                p.join(" y ")
            )
        }
        Falla::Oscilacion { dispositivos } => format!(
            "Circuito oscilante: {} conmuta sin parar (por ejemplo, una bobina que se corta con su propio contacto). La simulación se detuvo.",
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
        } => format!(
            "{nombre} es de {} y recibe {}.",
            volts(*nominal),
            volts(*aplicada)
        ),
        Advertencia::Bloqueado { nombre } => format!(
            "{nombre} tiene tensión en la bobina pero el enclavamiento mecánico no lo deja cerrar."
        ),
        Advertencia::Disparo { nombre, motivo } => match motivo {
            MotivoDisparo::Cortocircuito => {
                format!("{nombre} disparó por cortocircuito. Buscá la falla antes de rearmar.")
            }
            MotivoDisparo::FaltaDeFase => {
                format!("{nombre} disparó por sobrecarga: el motor estaba en falta de fase.")
            }
        },
        Advertencia::FaltaDeFase { nombre } => {
            format!("{nombre} está en falta de fase: zumba, no gira bien y se recalienta.")
        }
        Advertencia::ContactoSinAparato { nombre } => format!(
            "El contacto {nombre} no tiene aparato: ningún componente se llama así. Queda sin accionar; revisá la designación."
        ),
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
    /// Contactor atraído / interruptor cerrado.
    cerrado: bool,
    /// Contactos temporizados conmutados.
    temporizado: bool,
    energizado: bool,
    bloqueado: bool,
    /// Tiempo de un temporizador.
    retardo_ms: u64,
    /// Tensión nominal de la bobina o el piloto.
    tension_nominal: u16,
    /// Contactores vinculados por enclavamiento mecánico.
    vinculados: Vec<usize>,
    /// Cambio agendado: estado al que va e instante en que llega.
    pendiente: Option<(bool, u64)>,
    /// Se incrementa al agendar o cancelar, para descartar eventos viejos.
    generacion: u64,
    /// Instantes de las últimas conmutaciones (para detectar oscilación).
    conmutaciones: VecDeque<u64>,
    /// Por qué disparó, si lo hizo solo.
    motivo: Option<MotivoDisparo>,
    /// Instante en que va a disparar por sobrecarga (falta de fase).
    disparo_en: Option<u64>,
    /// Estado de marcha, si es un motor.
    motor: Option<EstadoMotor>,
    /// Posición de un conmutador (0 = centro) y cuántas tiene.
    posicion: u8,
    posiciones: u8,
    /// Segundo tiempo (desconexión, tiempo apagado). `None`: igual al primero.
    retardo2_ms: Option<u64>,
    /// Tiempo muerto de estrella-triángulo.
    muerto_ms: u64,
    /// Pulso ya cumplido en esta energización (pulso a la conexión) o desenergización (a la desconexión).
    agotado: bool,
    /// Se energizó alguna vez desde el último pulso (pulso a la desconexión).
    visto: bool,
    /// Fase del intermitente: 0 recién energizado, 1 ya conmutó.
    fase: u8,
    /// Bobina energizada en el cálculo anterior (relé de impulsos).
    previo: bool,
    /// Un pulso del relé de impulsos espera conmutar.
    toggle_pendiente: bool,
    /// Aparato oculto que cierra el triángulo de un estrella-triángulo (T + tiempo muerto).
    gemelo: Option<usize>,
    es_gemelo: bool,
    /// Contador: pulsos contados, cuenta a la que conmuta y reset (R1-R2) con tensión.
    cuenta: u32,
    preseleccion: u32,
    reseteo: bool,
    /// Potenciales que traía la entrada E de un bloque funcional la última vez que tuvo tensión.
    memoria_pot: u8,
    /// Sensor que mide una variable: (índice en `VARIABLES`, consigna, histéresis, acciona al bajar).
    medicion: Option<(usize, f64, f64, bool)>,
}

impl Aparato {
    fn nuevo(nombre: String, tipo: TipoComponente) -> Self {
        let cerrado = matches!(
            tipo,
            TipoComponente::InterruptorTermomagnetico
                | TipoComponente::InterruptorDiferencial
                | TipoComponente::InterruptorDiferencialTermomagnetico
                | TipoComponente::Guardamotor
        );
        Aparato {
            nombre,
            tipo,
            presionado: false,
            enclavado: false,
            disparado: false,
            cerrado,
            temporizado: false,
            energizado: false,
            bloqueado: false,
            retardo_ms: RETARDO_TEMPORIZADOR_MS,
            tension_nominal: TENSION_NOMINAL,
            vinculados: Vec::new(),
            pendiente: None,
            generacion: 0,
            conmutaciones: VecDeque::new(),
            motivo: None,
            disparo_en: None,
            motor: None,
            posicion: 0,
            posiciones: 0,
            retardo2_ms: None,
            muerto_ms: MUERTO_ESTRELLA_TRIANGULO_MS,
            agotado: false,
            visto: false,
            fase: 0,
            previo: false,
            toggle_pendiente: false,
            gemelo: None,
            es_gemelo: false,
            cuenta: 0,
            preseleccion: CUENTA_CONTADOR,
            reseteo: false,
            memoria_pot: 0,
            medicion: None,
        }
    }

    /// Memoria de los modos que dependen de los flancos de la bobina.
    fn actualizar_memoria(&mut self) {
        use TipoComponente as T;
        match self.tipo {
            T::TemporizadorPulsoConexion if !self.energizado => self.agotado = false,
            T::TemporizadorPulsoDesconexion if self.energizado => {
                self.visto = true;
                self.agotado = false;
            }
            T::TemporizadorIntermitente if !self.energizado => self.fase = 0,
            T::Contador => {
                if self.reseteo {
                    self.cuenta = 0;
                } else if self.energizado && !self.previo {
                    self.cuenta = self.cuenta.saturating_add(1);
                }
                self.previo = self.energizado;
            }
            T::ReleImpulso => {
                if self.energizado && !self.previo {
                    self.toggle_pendiente = true;
                }
                self.previo = self.energizado;
            }
            _ => {}
        }
    }

    /// Qué hace al cumplirse un cambio agendado (flags de los pulsos y del relé de impulsos).
    fn al_cumplirse(&mut self, objetivo: bool) {
        use TipoComponente as T;
        match self.tipo {
            T::TemporizadorPulsoConexion if !objetivo && self.energizado => self.agotado = true,
            T::TemporizadorPulsoDesconexion if !objetivo && !self.energizado => {
                self.agotado = true;
                self.visto = false;
            }
            T::ReleImpulso => self.toggle_pendiente = false,
            _ => {}
        }
    }

    /// ¿Es un temporizador (contactos temporizados y bobina A1-A2)?
    fn es_temporizador(&self) -> bool {
        use TipoComponente as T;
        matches!(
            self.tipo,
            T::TemporizadorConexion
                | T::TemporizadorDesconexion
                | T::TemporizadorConexionDesconexion
                | T::TemporizadorPulsoConexion
                | T::TemporizadorPulsoDesconexion
                | T::TemporizadorIntermitente
                | T::TemporizadorEstrellaTriangulo
        )
    }

    /// Estado del que dependen los contactos: NA conduce si está activo, NC si no.
    fn activo(&self) -> bool {
        use TipoComponente as T;
        match self.tipo {
            T::Contactor
            | T::ReleAuxiliar
            | T::ReleImpulso
            | T::Contador
            | T::ReleFaltaFase
            | T::ReleSecuenciaFase => self.cerrado,
            T::TemporizadorConexion
            | T::TemporizadorDesconexion
            | T::TemporizadorConexionDesconexion
            | T::TemporizadorPulsoConexion
            | T::TemporizadorPulsoDesconexion
            | T::TemporizadorIntermitente
            | T::TemporizadorEstrellaTriangulo => self.temporizado,
            T::PulsadorNa | T::PulsadorNc => self.presionado,
            T::PulsadorEmergencia | T::Selector | T::Sensor => self.enclavado,
            T::ReleTermico | T::Fusible => self.disparado,
            T::InterruptorTermomagnetico
            | T::InterruptorDiferencial
            | T::InterruptorDiferencialTermomagnetico
            | T::Guardamotor => self.cerrado && !self.disparado,
            T::Conmutador => self.posicion != 0,
            T::ConmutadorCruce => self.enclavado,
            T::Contacto => false,
            T::MotorTrifasico3Bornes | T::MotorTrifasico6Bornes | T::MotorMonofasico => self
                .motor
                .is_some_and(|m| matches!(m.marcha, Marcha::Horario | Marcha::Antihorario)),
            T::AlimentacionTrifasica
            | T::AlimentacionMonofasica
            | T::AlimentacionContinua
            | T::LuzPiloto
            | T::Borne
            | T::EnclavamientoMecanico => false,
        }
    }

    /// ¿Este aparato tiene un estado que cambia con retardo?
    fn es_temporal(&self) -> bool {
        self.es_temporizador()
            || matches!(
                self.tipo,
                TipoComponente::Contactor
                    | TipoComponente::ReleAuxiliar
                    | TipoComponente::ReleImpulso
                    | TipoComponente::Contador
                    | TipoComponente::ReleFaltaFase
                    | TipoComponente::ReleSecuenciaFase
            )
    }

    /// Estado actual de la parte que conmuta con retardo.
    fn estado_temporal(&self) -> bool {
        if self.es_temporizador() {
            self.temporizado
        } else {
            self.cerrado
        }
    }

    fn fijar_estado_temporal(&mut self, valor: bool, ahora: u64) {
        if self.es_temporizador() {
            self.temporizado = valor;
            if valor && self.tipo == TipoComponente::TemporizadorIntermitente {
                self.fase = 1;
            }
        } else {
            self.cerrado = valor;
        }
        self.conmutaciones.push_back(ahora);
        while self
            .conmutaciones
            .front()
            .is_some_and(|&t| t + VENTANA_OSCILACION_MS < ahora)
        {
            self.conmutaciones.pop_front();
        }
    }

    fn oscila(&self) -> bool {
        self.conmutaciones.len() > MAX_CONMUTACIONES
    }
}

/// Cómo conduce un tramo interno entre dos bornes.
#[derive(Debug, Clone, Copy)]
enum Conduccion {
    Siempre,
    /// Conduce si el conmutador está en esa posición.
    Posicion(usize, u8),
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
    /// Bobina de reset de un contador (R1-R2).
    reset: bool,
}

/// Extremo de un devanado de motor.
#[derive(Debug, Clone, Copy)]
enum Extremo {
    Borne(usize),
    /// Borne del motor sin cablear.
    Libre,
    /// Centro de la estrella interna de un motor de 3 bornes.
    Centro,
}

#[derive(Debug, Clone)]
struct Motor {
    aparato: usize,
    /// Motor de 6 bornes: informa estrella o triángulo.
    seis_bornes: bool,
    monofasico: bool,
    devanados: Vec<(Extremo, Extremo)>,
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

/// Evento agendado: (instante, orden de llegada, aparato, generación).
type Evento = Reverse<(u64, u64, usize, u64)>;

/// Simulación de un esquema.
pub struct Simulador {
    aparatos: Vec<Aparato>,
    por_nombre: HashMap<String, usize>,
    /// Cantidad de bornes físicos.
    bornes: usize,
    cables: Vec<(String, usize, usize)>,
    puentes: Vec<Puente>,
    cargas: Vec<Carga>,
    /// Relés de fase: aparato y los bornes L1, L2, L3 que vigilan (`None` si no están cableados).
    vigilancias: Vec<(usize, [Option<usize>; 3])>,
    fuentes: Vec<(usize, Potencial)>,
    /// Bloques funcionales: (borne de entrada E, aparato), (borne R de reset, aparato) y
    /// (borne de salida S, aparato). La salida da la tensión que traía la entrada mientras el bloque está activo.
    entradas: Vec<(usize, usize)>,
    resets: Vec<(usize, usize)>,
    salidas: Vec<(usize, usize)>,
    motores: Vec<Motor>,
    /// Bornes de potencia de relés térmicos y guardamotores (protegen motores).
    polos_proteccion: Vec<(usize, Vec<usize>)>,
    variables: [f64; VARIABLES.len()],
    ahora: u64,
    cola: BinaryHeap<Evento>,
    orden: u64,
    // Resultado del último cálculo
    potencial_borne: Vec<u8>,
    raiz_borne: Vec<usize>,
    cortos: Vec<Falla>,
    oscilacion: Option<Falla>,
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
        let agregar_error = |errores: &mut Vec<ErrorEsquema>, e: ErrorEsquema| {
            if !errores.contains(&e) {
                errores.push(e);
            }
        };

        // Aparatos: un aparato por designación.
        let mut aparatos: Vec<Aparato> = Vec::new();
        let mut por_nombre: HashMap<String, usize> = HashMap::new();
        let mut aparato_de_componente: HashMap<&str, usize> = HashMap::new();
        let mut vincula: Vec<(usize, Vec<String>)> = Vec::new();
        // Primero los aparatos; los contactos genéricos se enlazan después, así no importa el orden.
        let es_contacto = |c: &&Componente| c.tipo == TipoComponente::Contacto;
        let orden = esquema
            .componentes
            .iter()
            .filter(|c| !es_contacto(c))
            .chain(esquema.componentes.iter().filter(es_contacto));
        for c in orden {
            let idx = match por_nombre.get(&c.nombre) {
                Some(&i) => {
                    if aparatos[i].tipo != c.tipo && c.tipo != TipoComponente::Contacto {
                        agregar_error(
                            &mut errores,
                            ErrorEsquema::NombreConVariosTipos {
                                nombre: c.nombre.clone(),
                            },
                        );
                    }
                    i
                }
                None => {
                    aparatos.push(Aparato::nuevo(c.nombre.clone(), c.tipo));
                    por_nombre.insert(c.nombre.clone(), aparatos.len() - 1);
                    aparatos.len() - 1
                }
            };
            if c.tipo != TipoComponente::Contacto {
                if let Some(ms) = c.parametros.retardo_ms {
                    aparatos[idx].retardo_ms = u64::from(ms);
                }
                if let Some(ms) = c.parametros.retardo2_ms {
                    aparatos[idx].retardo2_ms = Some(u64::from(ms));
                }
                if let Some(n) = c.parametros.cuenta {
                    aparatos[idx].preseleccion = n;
                }
                if c.tipo == TipoComponente::Sensor {
                    let p = &c.parametros;
                    let var = p
                        .variable
                        .as_deref()
                        .and_then(|v| VARIABLES.iter().position(|(n, _)| *n == v));
                    if let (Some(i), Some(consigna)) = (var, p.consigna) {
                        let hist = p.histeresis.unwrap_or(0.0).abs();
                        let baja = p.sentido.as_deref() == Some("baja");
                        if consigna.is_finite() && hist.is_finite() {
                            aparatos[idx].medicion = Some((i, consigna, hist, baja));
                        }
                    }
                }
                if let Some(ms) = c.parametros.muerto_ms {
                    aparatos[idx].muerto_ms = u64::from(ms);
                }
                if let Some(v) = c.parametros.tension_nominal {
                    aparatos[idx].tension_nominal = v;
                }
                if c.tipo == TipoComponente::EnclavamientoMecanico {
                    vincula.push((idx, c.parametros.vincula.clone()));
                }
            }
            aparato_de_componente.insert(c.id.as_str(), idx);
        }

        // Enclavamientos mecánicos: dos contactores existentes y distintos.
        for (enc, nombres) in vincula {
            let indices: Vec<Option<usize>> =
                nombres.iter().map(|n| por_nombre.get(n).copied()).collect();
            let validos = match indices.as_slice() {
                [Some(a), Some(b)] if a != b => [*a, *b].iter().all(|&i| {
                    matches!(
                        aparatos[i].tipo,
                        TipoComponente::Contactor | TipoComponente::ReleAuxiliar
                    )
                }),
                _ => false,
            };
            if validos {
                let (a, b) = (indices[0].unwrap(), indices[1].unwrap());
                aparatos[a].vinculados.push(b);
                aparatos[b].vinculados.push(a);
            } else {
                agregar_error(
                    &mut errores,
                    ErrorEsquema::EnclavamientoInvalido {
                        nombre: aparatos[enc].nombre.clone(),
                    },
                );
            }
        }

        // Cada estrella-triángulo lleva un gemelo oculto que cierra el triángulo (T + tiempo muerto).
        for i in 0..aparatos.len() {
            if aparatos[i].tipo != TipoComponente::TemporizadorEstrellaTriangulo {
                continue;
            }
            let mut gemelo = Aparato::nuevo(
                format!("{}·triángulo", aparatos[i].nombre),
                TipoComponente::TemporizadorConexion,
            );
            gemelo.retardo_ms = aparatos[i].retardo_ms + aparatos[i].muerto_ms;
            gemelo.es_gemelo = true;
            aparatos.push(gemelo);
            aparatos[i].gemelo = Some(aparatos.len() - 1);
        }

        // Bornes físicos usados en el cableado.
        let mut indice: HashMap<(usize, String), usize> = HashMap::new();
        let mut usados: Vec<BTreeSet<String>> = vec![BTreeSet::new(); aparatos.len()];
        let mut cables = Vec::new();
        for cable in &esquema.cables {
            let mut puntas = [0usize; 2];
            for (k, p) in [&cable.desde, &cable.hasta].into_iter().enumerate() {
                let ap = aparato_de_componente[p.componente.as_str()];
                if validez(aparatos[ap].tipo, &p.borne) == Validez::Invalido {
                    agregar_error(
                        &mut errores,
                        ErrorEsquema::BorneInvalido {
                            nombre: aparatos[ap].nombre.clone(),
                            borne: p.borne.clone(),
                        },
                    );
                }
                usados[ap].insert(p.borne.clone());
                let n = indice.len();
                puntas[k] = *indice.entry((ap, p.borne.clone())).or_insert(n);
            }
            cables.push((cable.id.clone(), puntas[0], puntas[1]));
        }

        if !errores.is_empty() {
            return Err(errores);
        }

        // Conmutadores: tantas posiciones como el mayor contacto NA que dibujan o cablean.
        for c in &esquema.componentes {
            let ap = aparato_de_componente[c.id.as_str()];
            if aparatos[ap].tipo != TipoComponente::Conmutador {
                continue;
            }
            let dibujados = c.bornes.iter().map(String::as_str);
            let cableados = usados[ap].iter().map(String::as_str);
            let mayor = dibujados
                .chain(cableados)
                .filter_map(Contacto::leer)
                .filter(|k| k.clase == Clase::Na)
                .map(|k| k.numero)
                .max()
                .unwrap_or(0);
            let a = &mut aparatos[ap];
            a.posiciones = a.posiciones.max(mayor);
            a.posicion = if a.posiciones >= 3 { 1 } else { 0 };
        }

        // Elementos internos de cada aparato.
        let mut puentes = Vec::new();
        let mut cargas = Vec::new();
        let mut vigilancias: Vec<(usize, [Option<usize>; 3])> = Vec::new();
        let mut fuentes = Vec::new();
        let mut motores = Vec::new();
        let mut polos_proteccion = Vec::new();
        let borne = |ap: usize, b: &str| indice.get(&(ap, b.to_string())).copied();
        let mut puente = |ap: usize, a: &str, b: &str, conduccion: Conduccion| {
            if let (Some(a), Some(b)) = (borne(ap, a), borne(ap, b)) {
                puentes.push(Puente { a, b, conduccion });
            }
        };
        let conduccion = |clase: Clase, ap: usize| match clase {
            Clase::Na => Conduccion::Na(ap),
            Clase::Nc => Conduccion::Nc(ap),
        };

        for (ap, aparato) in aparatos.iter().enumerate() {
            use TipoComponente as T;
            let contactos_aux = |puente: &mut dyn FnMut(usize, &str, &str, Conduccion)| {
                let mut hechos = BTreeSet::new();
                for b in &usados[ap] {
                    if let Some(c) = Contacto::leer(b) {
                        if hechos.insert(c) {
                            let (x, y) = c.bornes();
                            puente(ap, &x, &y, conduccion(c.clase, ap));
                        }
                    }
                }
            };
            let bobina = |cargas: &mut Vec<Carga>| {
                if let (Some(a), Some(b)) = (borne(ap, "A1"), borne(ap, "A2")) {
                    cargas.push(Carga {
                        a,
                        b,
                        aparato: ap,
                        reset: false,
                    });
                }
            };
            match aparato.tipo {
                T::AlimentacionTrifasica | T::AlimentacionMonofasica | T::AlimentacionContinua => {
                    for b in &usados[ap] {
                        let p = match b.as_str() {
                            "L1" | "L" => Potencial::L1,
                            "L2" => Potencial::L2,
                            "L3" => Potencial::L3,
                            "N" => Potencial::N,
                            "+" => Potencial::Mas,
                            "-" => Potencial::Menos,
                            _ => Potencial::PE,
                        };
                        fuentes.push((borne(ap, b).expect("borne usado"), p));
                    }
                }
                T::Conmutador => {
                    for b in &usados[ap] {
                        if let Some(c) = Contacto::leer(b).filter(|c| c.clase == Clase::Na) {
                            let (x, y) = c.bornes();
                            if b == &x {
                                puente(ap, &x, &y, Conduccion::Posicion(ap, c.numero));
                            }
                        }
                    }
                }
                T::ConmutadorCruce => {
                    puente(ap, "1", "3", Conduccion::Nc(ap));
                    puente(ap, "2", "4", Conduccion::Nc(ap));
                    puente(ap, "1", "4", Conduccion::Na(ap));
                    puente(ap, "2", "3", Conduccion::Na(ap));
                }
                T::InterruptorTermomagnetico
                | T::InterruptorDiferencial
                | T::InterruptorDiferencialTermomagnetico => {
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
                T::Fusible => {
                    for (a, b) in POLOS {
                        puente(ap, a, b, Conduccion::Nc(ap));
                    }
                }
                T::ReleTermico => {
                    for (a, b) in POLOS {
                        puente(ap, a, b, Conduccion::Siempre);
                    }
                    puente(ap, "95", "96", Conduccion::Nc(ap));
                    puente(ap, "97", "98", Conduccion::Na(ap));
                }
                T::PulsadorNa | T::PulsadorNc | T::PulsadorEmergencia | T::Selector | T::Sensor => {
                    contactos_aux(&mut puente);
                }
                T::Contacto => {
                    // Sin aparato dueño: contactos que nunca se accionan.
                    for (a, b) in POLOS {
                        puente(ap, a, b, Conduccion::Na(ap));
                    }
                    contactos_aux(&mut puente);
                    let usado = |b: &str| usados[ap].contains(b);
                    let mut hechos = BTreeSet::new();
                    for b in &usados[ap] {
                        if let Some(c) = ContactoTemporizado::leer(b) {
                            if hechos.insert(c) {
                                let (x, y) = c.bornes(usado);
                                puente(ap, &x, &y, conduccion(c.clase, ap));
                            }
                        }
                    }
                }
                T::Contador => {
                    contactos_aux(&mut puente);
                    bobina(&mut cargas);
                    if let (Some(a), Some(b)) = (borne(ap, "R1"), borne(ap, "R2")) {
                        cargas.push(Carga {
                            a,
                            b,
                            aparato: ap,
                            reset: true,
                        });
                    }
                }
                T::Contactor | T::ReleAuxiliar | T::ReleImpulso => {
                    if aparato.tipo == T::Contactor {
                        for (a, b) in POLOS {
                            puente(ap, a, b, Conduccion::Na(ap));
                        }
                    }
                    contactos_aux(&mut puente);
                    bobina(&mut cargas);
                }
                T::TemporizadorConexion
                | T::TemporizadorDesconexion
                | T::TemporizadorConexionDesconexion
                | T::TemporizadorPulsoConexion
                | T::TemporizadorPulsoDesconexion
                | T::TemporizadorIntermitente
                | T::TemporizadorEstrellaTriangulo => {
                    let usado = |b: &str| usados[ap].contains(b);
                    let mut hechos = BTreeSet::new();
                    for b in &usados[ap] {
                        if let Some(c) = ContactoTemporizado::leer(b) {
                            if hechos.insert(c) {
                                let (x, y) = c.bornes(usado);
                                // El triángulo (NA) de un estrella-triángulo cierra con el gemelo.
                                let dueno = match (aparato.gemelo, c.clase) {
                                    (Some(g), Clase::Na) => g,
                                    _ => ap,
                                };
                                puente(ap, &x, &y, conduccion(c.clase, dueno));
                            }
                        }
                    }
                    bobina(&mut cargas);
                }
                T::LuzPiloto => {
                    if let (Some(a), Some(b)) = (borne(ap, "X1"), borne(ap, "X2")) {
                        cargas.push(Carga {
                            a,
                            b,
                            aparato: ap,
                            reset: false,
                        });
                    }
                }
                T::Borne => {
                    let lista: Vec<&String> = usados[ap].iter().collect();
                    for par in lista.windows(2) {
                        puente(ap, par[0], par[1], Conduccion::Siempre);
                    }
                }
                T::ReleFaltaFase | T::ReleSecuenciaFase => {
                    contactos_aux(&mut puente);
                    let fases = ["L1", "L2", "L3"].map(|b| borne(ap, b));
                    vigilancias.push((ap, fases));
                }
                T::EnclavamientoMecanico => {}
                T::MotorTrifasico3Bornes | T::MotorTrifasico6Bornes | T::MotorMonofasico => {
                    let ext = |b: &str| borne(ap, b).map_or(Extremo::Libre, Extremo::Borne);
                    let devanados = match aparato.tipo {
                        T::MotorTrifasico3Bornes => ["U1", "V1", "W1"]
                            .map(|b| (ext(b), Extremo::Centro))
                            .to_vec(),
                        T::MotorTrifasico6Bornes => [("U1", "U2"), ("V1", "V2"), ("W1", "W2")]
                            .map(|(a, b)| (ext(a), ext(b)))
                            .to_vec(),
                        _ => vec![(ext("U1"), ext("U2"))],
                    };
                    motores.push(Motor {
                        aparato: ap,
                        seis_bornes: aparato.tipo == T::MotorTrifasico6Bornes,
                        monofasico: aparato.tipo == T::MotorMonofasico,
                        devanados,
                    });
                }
            }
            if matches!(aparato.tipo, T::ReleTermico | T::Guardamotor) {
                let polos: Vec<usize> = ["1", "2", "3", "4", "5", "6"]
                    .into_iter()
                    .filter_map(|b| borne(ap, b))
                    .collect();
                polos_proteccion.push((ap, polos));
            }
        }

        // Bloques funcionales con entrada E, salida S y (contador) reset R.
        let mut entradas = Vec::new();
        let mut resets = Vec::new();
        let mut salidas = Vec::new();
        for (ap, aparato) in aparatos.iter().enumerate() {
            use TipoComponente as T;
            if !(aparato.es_temporizador() || matches!(aparato.tipo, T::ReleImpulso | T::Contador))
            {
                continue;
            }
            if let Some(e) = borne(ap, "E") {
                entradas.push((e, ap));
            }
            if let Some(r) = borne(ap, "R") {
                resets.push((r, ap));
            }
            if let Some(o) = borne(ap, "S") {
                salidas.push((o, ap));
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
            vigilancias,
            fuentes,
            entradas,
            resets,
            salidas,
            motores,
            polos_proteccion,
            variables: VARIABLES.map(|(_, v)| v),
            ahora: 0,
            cola: BinaryHeap::new(),
            orden: 0,
            potencial_borne: vec![0; bornes],
            raiz_borne: (0..bornes).collect(),
            cortos: Vec::new(),
            oscilacion: None,
            advertencias: Vec::new(),
        };
        sim.medir();
        sim.resolver();
        Ok(sim)
    }

    /// Tiempo de simulación transcurrido, en milisegundos.
    pub fn tiempo_ms(&self) -> u64 {
        self.ahora
    }

    /// Instante del próximo cambio agendado, si hay alguno.
    pub fn proximo_evento(&self) -> Option<u64> {
        let cola = self.cola.peek().map(|Reverse((t, ..))| *t);
        let disparo = self.proximo_disparo().map(|(t, _)| t);
        cola.into_iter().chain(disparo).min()
    }

    /// Próximo disparo por sobrecarga agendado: (instante, aparato).
    fn proximo_disparo(&self) -> Option<(u64, usize)> {
        self.aparatos
            .iter()
            .enumerate()
            .filter_map(|(i, a)| a.disparo_en.map(|t| (t, i)))
            .min()
    }

    /// Acciona o suelta los sensores que miden una variable, según su consigna y su histéresis.
    fn medir(&mut self) {
        for a in &mut self.aparatos {
            let Some((i, consigna, hist, baja)) = a.medicion else {
                continue;
            };
            let valor = self.variables[i];
            let (llego, volvio) = if baja {
                (valor <= consigna, valor >= consigna + hist)
            } else {
                (valor >= consigna, valor <= consigna - hist)
            };
            if !a.enclavado && llego {
                a.enclavado = true;
            } else if a.enclavado && volvio {
                a.enclavado = false;
            }
        }
    }

    /// Aplica una acción del usuario en el instante actual y recalcula.
    pub fn accionar(&mut self, accion: &Accion) -> Result<(), ErrorAccion> {
        use TipoComponente as T;
        if let Accion::FijarVariable { variable, valor } = accion {
            let i = VARIABLES
                .iter()
                .position(|(n, _)| n == variable)
                .filter(|_| valor.is_finite())
                .ok_or_else(|| ErrorAccion::VariableInexistente(variable.clone()))?;
            self.variables[i] = *valor;
            self.medir();
            self.resolver();
            return Ok(());
        }
        let (nombre, verbo) = match accion {
            Accion::Presionar { nombre } => (nombre, "presionar"),
            Accion::Soltar { nombre } => (nombre, "soltar"),
            Accion::Alternar { nombre } => (nombre, "accionar"),
            Accion::Disparar { nombre } => (nombre, "disparar"),
            Accion::Rearmar { nombre } => (nombre, "rearmar"),
            Accion::FijarVariable { .. } => unreachable!("se atendió arriba"),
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
        if let (Accion::Alternar { .. }, T::Sensor, Some((v, ..))) = (accion, a.tipo, a.medicion) {
            return Err(ErrorAccion::ComandadoPorVariable {
                nombre: nombre.clone(),
                variable: VARIABLES[v].0,
            });
        }
        match (accion, a.tipo) {
            (Accion::Presionar { .. }, T::PulsadorNa | T::PulsadorNc) => a.presionado = true,
            (Accion::Presionar { .. }, T::PulsadorEmergencia) => a.enclavado = true,
            (Accion::Soltar { .. }, T::PulsadorNa | T::PulsadorNc) => a.presionado = false,
            (Accion::Soltar { .. }, T::PulsadorEmergencia) => {}
            (Accion::Alternar { .. }, T::PulsadorEmergencia | T::Selector | T::Sensor) => {
                a.enclavado = !a.enclavado
            }
            (Accion::Alternar { .. }, T::ConmutadorCruce) => a.enclavado = !a.enclavado,
            (Accion::Alternar { .. }, T::Conmutador) => {
                // I-0-II da la vuelta por 0, I-II-III no tiene 0.
                let n = a.posiciones;
                a.posicion = if n <= 2 {
                    (a.posicion + 1) % (n + 1)
                } else if a.posicion >= n {
                    1
                } else {
                    a.posicion + 1
                };
            }
            (
                Accion::Alternar { .. },
                T::InterruptorTermomagnetico
                | T::InterruptorDiferencial
                | T::InterruptorDiferencialTermomagnetico
                | T::Guardamotor,
            ) => {
                if a.disparado {
                    // Rearmar y cerrar en un solo movimiento, como en la palanca real.
                    a.disparado = false;
                    a.motivo = None;
                    a.cerrado = true;
                } else {
                    a.cerrado = !a.cerrado;
                }
            }
            (
                Accion::Disparar { .. },
                T::ReleTermico
                | T::Fusible
                | T::Guardamotor
                | T::InterruptorTermomagnetico
                | T::InterruptorDiferencial
                | T::InterruptorDiferencialTermomagnetico,
            ) => {
                a.disparado = true;
                a.motivo = None;
                a.disparo_en = None;
            }
            (
                Accion::Rearmar { .. },
                T::ReleTermico
                | T::Fusible
                | T::Guardamotor
                | T::InterruptorTermomagnetico
                | T::InterruptorDiferencial
                | T::InterruptorDiferencialTermomagnetico,
            ) => {
                a.disparado = false;
                a.motivo = None;
            }
            _ => return Err(no_admite()),
        }
        // Una acción del usuario reinicia la detección de oscilación.
        if self.oscilacion.take().is_some() {
            for a in &mut self.aparatos {
                a.conmutaciones.clear();
            }
        }
        self.resolver();
        Ok(())
    }

    /// Avanza el tiempo `ms` milisegundos, aplicando en orden los cambios agendados.
    pub fn avanzar(&mut self, ms: u64) {
        let fin = self.ahora.saturating_add(ms);
        while self.oscilacion.is_none() {
            let evento = self.cola.peek().map(|&Reverse(e)| e);
            if let Some((t, p)) = self.proximo_disparo() {
                if t <= fin && evento.is_none_or(|(te, ..)| t <= te) {
                    self.ahora = t;
                    let a = &mut self.aparatos[p];
                    a.disparado = true;
                    a.motivo = Some(MotivoDisparo::FaltaDeFase);
                    a.disparo_en = None;
                    self.resolver();
                    continue;
                }
            }
            let Some((t, _, ap, generacion)) = evento else {
                break;
            };
            if t > fin {
                break;
            }
            self.cola.pop();
            self.ahora = t;
            let a = &self.aparatos[ap];
            let Some((objetivo, _)) = a.pendiente else {
                continue;
            };
            if a.generacion != generacion {
                continue; // evento cancelado o reemplazado
            }
            // Un contactor no cierra si su vinculado mecánico está cerrado.
            let bloqueado = objetivo && self.vinculado_cerrado(ap);
            let a = &mut self.aparatos[ap];
            a.pendiente = None;
            if bloqueado {
                a.bloqueado = true;
            } else {
                a.fijar_estado_temporal(objetivo, t);
                a.al_cumplirse(objetivo);
                if a.oscila() {
                    self.detener_por_oscilacion();
                    break;
                }
            }
            self.resolver();
        }
        self.ahora = fin;
    }

    /// Estado actual para la interfaz.
    pub fn estado(&self) -> EstadoSimulacion {
        let mut fallas = self.cortos.clone();
        fallas.extend(self.oscilacion.clone());
        EstadoSimulacion {
            tiempo_ms: self.ahora,
            dispositivos: self
                .aparatos
                .iter()
                .filter(|a| !a.es_gemelo)
                .map(|a| EstadoDispositivo {
                    nombre: a.nombre.clone(),
                    tipo: a.tipo,
                    activo: a.activo(),
                    energizado: a.energizado,
                    disparado: a.disparado,
                    bloqueado: a.bloqueado,
                    progreso: self.progreso(a),
                    motor: a.motor,
                    posicion: (a.posiciones > 0).then_some(a.posicion),
                    cuenta: (a.tipo == TipoComponente::Contador).then_some(a.cuenta),
                    total_ms: self
                        .tramo(a)
                        .map(|(t, _)| t.min(u64::from(u32::MAX)) as u32),
                    transcurrido_ms: self
                        .tramo(a)
                        .map(|(_, t)| t.min(u64::from(u32::MAX)) as u32),
                })
                .collect(),
            cables: self
                .cables
                .iter()
                .map(|(id, a, _)| EstadoCable {
                    id: id.clone(),
                    potenciales: Potencial::lista(self.potencial_borne[*a]),
                })
                .collect(),
            mensajes_fallas: fallas.iter().map(mensaje_falla).collect(),
            variables: VARIABLES
                .iter()
                .zip(self.variables)
                .map(|((n, _), valor)| EstadoVariable {
                    nombre: (*n).to_string(),
                    valor,
                })
                .collect(),
            mensajes_advertencias: self.advertencias.iter().map(mensaje_advertencia).collect(),
            fallas,
            advertencias: self.advertencias.clone(),
        }
    }

    /// Estado de un aparato por nombre (útil en pruebas).
    pub fn aparato(&self, nombre: &str) -> Option<EstadoDispositivo> {
        let est = self.estado();
        est.dispositivos.into_iter().find(|d| d.nombre == nombre)
    }

    /// Tramo de tiempo del temporizador: (duración del tramo, ms que lleva). Con un cambio agendado es el
    /// tramo que está corriendo; sin él, el tramo que correspondería al próximo cambio (cumplido o en cero).
    fn tramo(&self, a: &Aparato) -> Option<(u64, u64)> {
        if !a.es_temporizador() {
            return None;
        }
        let segundo = a.retardo2_ms.unwrap_or(a.retardo_ms);
        let (total, transcurrido) = match a.pendiente {
            Some((objetivo, fin)) => {
                // Cuánto dura el tramo que está corriendo.
                let total = match a.tipo {
                    TipoComponente::TemporizadorConexionDesconexion if !objetivo => segundo,
                    TipoComponente::TemporizadorIntermitente if objetivo => segundo,
                    TipoComponente::TemporizadorEstrellaTriangulo => a.retardo_ms + a.muerto_ms,
                    _ => a.retardo_ms,
                };
                (total, total.saturating_sub(fin.saturating_sub(self.ahora)))
            }
            None => {
                let total = match a.tipo {
                    TipoComponente::TemporizadorEstrellaTriangulo => a.retardo_ms + a.muerto_ms,
                    _ => a.retardo_ms,
                };
                (total, if a.temporizado { total } else { 0 })
            }
        };
        Some((total, transcurrido))
    }

    fn progreso(&self, a: &Aparato) -> Option<f32> {
        a.pendiente?;
        let (total, transcurrido) = self.tramo(a)?;
        if total == 0 {
            return Some(1.0);
        }
        Some((transcurrido as f32 / total as f32).clamp(0.0, 1.0))
    }

    fn vinculado_cerrado(&self, ap: usize) -> bool {
        self.aparatos[ap]
            .vinculados
            .iter()
            .any(|&v| self.aparatos[v].cerrado)
    }

    fn detener_por_oscilacion(&mut self) {
        let oscilan: Vec<String> = self
            .aparatos
            .iter()
            .filter(|a| a.oscila())
            .map(|a| a.nombre.clone())
            .collect();
        self.oscilacion = Some(Falla::Oscilacion {
            dispositivos: oscilan,
        });
        self.cancelar_pendientes();
    }

    fn cancelar_pendientes(&mut self) {
        self.cola.clear();
        for a in &mut self.aparatos {
            a.pendiente = None;
            a.generacion += 1;
        }
    }

    /// Recalcula el circuito en el instante actual y agenda los cambios con retardo.
    fn resolver(&mut self) {
        self.cortos.clear();

        for _ in 0..MAX_ITERACIONES {
            let (raiz, potencial) = self.calcular_potenciales();
            self.raiz_borne = raiz;
            self.potencial_borne = potencial;

            // Cortocircuito: dispara la protección más cercana, o se detiene todo.
            if self.potencial_borne.iter().any(|&m| es_corto(m)) {
                if let Some(p) = self.proteccion_para_corto() {
                    let a = &mut self.aparatos[p];
                    a.disparado = true;
                    a.motivo = Some(MotivoDisparo::Cortocircuito);
                    a.disparo_en = None;
                    continue;
                }
                self.detener_por_corto();
                return;
            }

            // Cargas energizadas.
            let mut energizado = vec![false; self.aparatos.len()];
            let mut reseteo = vec![false; self.aparatos.len()];
            let mut advertencias = Vec::new();
            for c in &self.cargas {
                let t = tension(self.potencial_borne[c.a], self.potencial_borne[c.b]);
                if c.reset {
                    reseteo[c.aparato] = t >= self.aparatos[c.aparato].tension_nominal;
                    continue;
                }
                let nominal = self.aparatos[c.aparato].tension_nominal;
                if t > 0 {
                    // Con menos tensión que la nominal la bobina no llega a cerrar.
                    energizado[c.aparato] = t >= nominal;
                    if t != nominal {
                        advertencias.push(Advertencia::TensionIncorrecta {
                            nombre: self.aparatos[c.aparato].nombre.clone(),
                            aplicada: t,
                            nominal,
                        });
                    }
                }
            }
            // Relés de fase: se activan con las tres fases presentes y, el de secuencia, en orden directo.
            for &(ap, bornes) in &self.vigilancias {
                let fases = bornes.map(|b| b.map_or(0, |b| self.potencial_borne[b] & 0b111));
                energizado[ap] = match self.aparatos[ap].tipo {
                    TipoComponente::ReleSecuenciaFase => secuencia_directa(fases),
                    _ => tres_fases(fases),
                };
            }
            // Bloques funcionales: se energizan con tensión en E; R pone en cero el contador.
            for &(e, ap) in &self.entradas {
                let m = self.potencial_borne[e];
                if m != 0 {
                    energizado[ap] = true;
                    self.aparatos[ap].memoria_pot = m;
                }
            }
            for &(r, ap) in &self.resets {
                if self.potencial_borne[r] != 0 {
                    reseteo[ap] = true;
                }
            }
            for i in 0..self.aparatos.len() {
                if let Some(g) = self.aparatos[i].gemelo {
                    energizado[g] = energizado[i];
                }
            }
            for (i, a) in self.aparatos.iter_mut().enumerate() {
                a.energizado = energizado[i];
                a.reseteo = reseteo[i];
                a.actualizar_memoria();
            }

            // Hacia dónde va cada aparato con retardo, y en cuánto tiempo.
            let mut planes = Vec::new();
            for (i, a) in self.aparatos.iter().enumerate() {
                if !a.es_temporal() {
                    continue;
                }
                use TipoComponente as T;
                let (objetivo, retardo) = match a.tipo {
                    T::Contador => {
                        planes.push((i, a.cuenta >= a.preseleccion, RETARDO_CIERRE_MS, false));
                        continue;
                    }
                    T::ReleImpulso => {
                        let objetivo = if a.toggle_pendiente {
                            !a.cerrado
                        } else {
                            a.cerrado
                        };
                        planes.push((i, objetivo, RETARDO_CIERRE_MS, false));
                        continue;
                    }
                    T::Contactor | T::ReleAuxiliar | T::ReleFaltaFase | T::ReleSecuenciaFase => {
                        let bloqueado = a.energizado && !a.cerrado && self.vinculado_cerrado(i);
                        let objetivo = a.energizado && !bloqueado;
                        let retardo = if objetivo {
                            RETARDO_CIERRE_MS
                        } else {
                            RETARDO_APERTURA_MS
                        };
                        planes.push((i, objetivo, retardo, bloqueado));
                        continue;
                    }
                    T::TemporizadorConexion | T::TemporizadorEstrellaTriangulo => {
                        (a.energizado, if a.energizado { a.retardo_ms } else { 0 })
                    }
                    T::TemporizadorConexionDesconexion => (
                        a.energizado,
                        if a.energizado {
                            a.retardo_ms
                        } else {
                            a.retardo2_ms.unwrap_or(a.retardo_ms)
                        },
                    ),
                    T::TemporizadorPulsoConexion => {
                        if !a.energizado || a.agotado {
                            (false, 0)
                        } else if a.temporizado {
                            (false, a.retardo_ms)
                        } else {
                            (true, 0)
                        }
                    }
                    T::TemporizadorPulsoDesconexion => {
                        if a.energizado || !a.visto || a.agotado {
                            (false, 0)
                        } else if a.temporizado {
                            (false, a.retardo_ms)
                        } else {
                            (true, 0)
                        }
                    }
                    T::TemporizadorIntermitente => {
                        if !a.energizado {
                            (false, 0)
                        } else if a.temporizado {
                            (false, a.retardo_ms)
                        } else if a.fase == 0 {
                            (true, 0)
                        } else {
                            (true, a.retardo2_ms.unwrap_or(a.retardo_ms))
                        }
                    }
                    T::TemporizadorDesconexion => {
                        (a.energizado, if a.energizado { 0 } else { a.retardo_ms })
                    }
                    _ => unreachable!("es_temporal filtra los demás tipos"),
                };
                planes.push((i, objetivo, retardo, false));
            }

            let mut hubo_cambio_inmediato = false;
            for (i, objetivo, retardo, bloqueado) in planes {
                self.aparatos[i].bloqueado = bloqueado;
                hubo_cambio_inmediato |= self.programar(i, objetivo, retardo);
            }

            if !hubo_cambio_inmediato {
                self.evaluar_motores(&mut advertencias);
                for a in &self.aparatos {
                    if a.bloqueado {
                        advertencias.push(Advertencia::Bloqueado {
                            nombre: a.nombre.clone(),
                        });
                    }
                    if let (true, Some(motivo)) = (a.disparado, a.motivo) {
                        advertencias.push(Advertencia::Disparo {
                            nombre: a.nombre.clone(),
                            motivo,
                        });
                    }
                }
                for a in &self.aparatos {
                    if a.tipo == TipoComponente::Contacto {
                        advertencias.push(Advertencia::ContactoSinAparato {
                            nombre: a.nombre.clone(),
                        });
                    }
                }
                self.advertencias = advertencias;
                return;
            }
            if self.aparatos.iter().any(Aparato::oscila) {
                self.detener_por_oscilacion();
                return;
            }
        }
        // Cambios inmediatos que nunca se estabilizan en el mismo instante.
        for a in &mut self.aparatos {
            if a.es_temporal() {
                a.conmutaciones.resize(MAX_CONMUTACIONES + 1, self.ahora);
            }
        }
        self.detener_por_oscilacion();
    }

    /// Nodo (raíz) y potenciales de cada borne con el estado actual de los contactos.
    fn calcular_potenciales(&self) -> (Vec<usize>, Vec<u8>) {
        let mut nodos = self.armar_nodos();
        let raiz: Vec<usize> = (0..self.bornes).map(|b| nodos.raiz(b)).collect();
        let mut mascara: HashMap<usize, u8> = HashMap::new();
        for &(b, p) in &self.fuentes {
            *mascara.entry(raiz[b]).or_default() |= p.bit();
        }
        // La salida de un bloque funcional activo da la tensión que traía su entrada.
        for &(o, ap) in &self.salidas {
            if self.aparatos[ap].activo() {
                *mascara.entry(raiz[o]).or_default() |= self.aparatos[ap].memoria_pot;
            }
        }
        let potencial = raiz
            .iter()
            .map(|r| mascara.get(r).copied().unwrap_or(0))
            .collect();
        (raiz, potencial)
    }

    /// Protección que corta el cortocircuito dejando más bornes con tensión,
    /// es decir, la más cercana a la falla. `None` si ninguna lo corta sola.
    fn proteccion_para_corto(&mut self) -> Option<usize> {
        use TipoComponente as T;
        let candidatas: Vec<usize> = (0..self.aparatos.len())
            .filter(|&i| {
                let a = &self.aparatos[i];
                match a.tipo {
                    T::Fusible => !a.disparado,
                    T::InterruptorTermomagnetico
                    | T::InterruptorDiferencialTermomagnetico
                    | T::Guardamotor => a.activo(),
                    _ => false,
                }
            })
            .collect();
        let mut mejor: Option<(usize, usize)> = None;
        for i in candidatas {
            self.aparatos[i].disparado = true;
            let (_, potencial) = self.calcular_potenciales();
            self.aparatos[i].disparado = false;
            if potencial.iter().any(|&m| es_corto(m)) {
                continue;
            }
            let con_tension = potencial.iter().filter(|&&m| m != 0).count();
            if mejor.is_none_or(|(_, n)| con_tension > n) {
                mejor = Some((i, con_tension));
            }
        }
        mejor.map(|(i, _)| i)
    }

    /// Cortocircuito sin protección que lo corte: se detiene la simulación.
    fn detener_por_corto(&mut self) {
        let mut raices: Vec<usize> = (0..self.bornes)
            .filter(|&b| es_corto(self.potencial_borne[b]))
            .map(|b| self.raiz_borne[b])
            .collect();
        raices.sort_unstable();
        raices.dedup();
        for r in raices {
            let mut potenciales = 0;
            let mut cables = Vec::new();
            for (id, a, _) in &self.cables {
                if self.raiz_borne[*a] == r {
                    potenciales |= self.potencial_borne[*a];
                    cables.push(id.clone());
                }
            }
            self.cortos.push(Falla::Cortocircuito {
                potenciales: Potencial::lista(potenciales),
                cables,
            });
        }
        for a in &mut self.aparatos {
            a.energizado = false;
            a.bloqueado = false;
            a.disparo_en = None;
            if a.motor.is_some() {
                a.motor = Some(EstadoMotor {
                    marcha: Marcha::Detenido,
                    conexion: None,
                });
            }
        }
        self.advertencias = Vec::new();
        self.cancelar_pendientes();
    }

    /// Calcula la marcha de cada motor y agenda el disparo de las protecciones
    /// de los motores en falta de fase.
    fn evaluar_motores(&mut self, advertencias: &mut Vec<Advertencia>) {
        let mut nodos_en_falta: Vec<usize> = Vec::new();
        for m in &self.motores {
            let (estado, tension_mono) = if m.monofasico {
                let (a, b) = m.devanados[0];
                let t = match (a, b) {
                    (Extremo::Borne(a), Extremo::Borne(b)) => {
                        tension(self.potencial_borne[a], self.potencial_borne[b])
                    }
                    _ => 0,
                };
                let marcha = if t > 0 {
                    Marcha::Horario
                } else {
                    Marcha::Detenido
                };
                let estado = EstadoMotor {
                    marcha,
                    conexion: None,
                };
                (estado, t)
            } else {
                (self.estado_trifasico(m), 0)
            };
            let nombre = &self.aparatos[m.aparato].nombre;
            if tension_mono > 0 && tension_mono != TENSION_NOMINAL {
                advertencias.push(Advertencia::TensionIncorrecta {
                    nombre: nombre.clone(),
                    aplicada: tension_mono,
                    nominal: TENSION_NOMINAL,
                });
            }
            if estado.marcha == Marcha::FaltaDeFase {
                advertencias.push(Advertencia::FaltaDeFase {
                    nombre: nombre.clone(),
                });
                for &(a, b) in &m.devanados {
                    for e in [a, b] {
                        if let Extremo::Borne(x) = e {
                            nodos_en_falta.push(self.raiz_borne[x]);
                        }
                    }
                }
            }
            let a = &mut self.aparatos[m.aparato];
            a.motor = Some(estado);
            a.energizado = estado.marcha != Marcha::Detenido;
        }

        let ahora = self.ahora;
        for (p, polos) in &self.polos_proteccion {
            let protege = polos
                .iter()
                .any(|&b| nodos_en_falta.contains(&self.raiz_borne[b]));
            let a = &mut self.aparatos[*p];
            let conduce = a.tipo == TipoComponente::ReleTermico || a.activo();
            if protege && conduce && !a.disparado {
                a.disparo_en.get_or_insert(ahora + RETARDO_FALTA_DE_FASE_MS);
            } else {
                a.disparo_en = None;
            }
        }
    }

    /// Marcha de un motor trifásico a partir de las tensiones de sus devanados.
    fn estado_trifasico(&self, m: &Motor) -> EstadoMotor {
        #[derive(Clone, Copy, PartialEq, Eq, Hash)]
        enum Clave {
            Nodo(usize),
            Centro,
        }
        let conocido = |e: Extremo| match e {
            Extremo::Borne(b) => fasor(self.potencial_borne[b]),
            _ => None,
        };
        // Extremos sin tensión de la red: nodos flotantes (como el centro de estrella).
        let flotante = |e: Extremo| match e {
            Extremo::Borne(b) if conocido(e).is_none() => Some(Clave::Nodo(self.raiz_borne[b])),
            Extremo::Centro => Some(Clave::Centro),
            _ => None,
        };
        // Un nodo flotante toma el promedio de los extremos opuestos que tienen tensión.
        let mut sumas: HashMap<Clave, (Fasor, f64)> = HashMap::new();
        for &(x, y) in &m.devanados {
            for (e, otro) in [(x, y), (y, x)] {
                if let (Some(k), Some(v)) = (flotante(e), conocido(otro)) {
                    let s = sumas.entry(k).or_insert(((0.0, 0.0), 0.0));
                    s.0 = (s.0 .0 + v.0, s.0 .1 + v.1);
                    s.1 += 1.0;
                }
            }
        }
        let valor = |e: Extremo| {
            conocido(e).or_else(|| {
                flotante(e)
                    .and_then(|k| sumas.get(&k))
                    .map(|&((x, y), n)| (x / n, y / n))
            })
        };
        let v: Vec<Fasor> = m
            .devanados
            .iter()
            .map(|&(x, y)| match (valor(x), valor(y)) {
                (Some(a), Some(b)) => (a.0 - b.0, a.1 - b.1),
                _ => (0.0, 0.0),
            })
            .collect();

        let modulo = |f: Fasor| f.0.hypot(f.1);
        if v.iter().all(|&f| modulo(f) < 0.05) {
            return EstadoMotor {
                marcha: Marcha::Detenido,
                conexion: None,
            };
        }
        // Componentes de secuencia directa e inversa.
        let directa = sumar(&[v[0], girar(v[1], 120.0), girar(v[2], 240.0)]);
        let inversa = sumar(&[v[0], girar(v[1], 240.0), girar(v[2], 120.0)]);
        let (d, i) = (modulo(directa), modulo(inversa));
        let marcha = if i < 0.1 * d {
            Marcha::Horario
        } else if d < 0.1 * i {
            Marcha::Antihorario
        } else {
            Marcha::FaltaDeFase
        };
        let girando = marcha != Marcha::FaltaDeFase;
        let conexion = (m.seis_bornes && girando).then(|| {
            // Devanado con tensión de fase (220 V) → estrella; de línea (380 V) → triángulo.
            let promedio = v.iter().map(|&f| modulo(f)).sum::<f64>() / 3.0;
            if promedio > 1.35 {
                ConexionMotor::Triangulo
            } else {
                ConexionMotor::Estrella
            }
        });
        EstadoMotor { marcha, conexion }
    }

    /// Lleva un aparato con retardo hacia `objetivo`. Devuelve `true` si cambió
    /// en este mismo instante (retardo cero).
    fn programar(&mut self, i: usize, objetivo: bool, retardo: u64) -> bool {
        let ahora = self.ahora;
        let a = &mut self.aparatos[i];
        if a.estado_temporal() == objetivo {
            if a.pendiente.take().is_some() {
                a.generacion += 1; // cancelar el cambio agendado
            }
            return false;
        }
        // Ya está en camino, salvo que ahora tenga que llegar antes de lo agendado.
        if matches!(a.pendiente, Some((o, fin)) if o == objetivo && fin <= ahora + retardo) {
            return false;
        }
        a.generacion += 1;
        if retardo == 0 {
            a.pendiente = None;
            a.fijar_estado_temporal(objetivo, ahora);
            return true;
        }
        let instante = ahora + retardo;
        a.pendiente = Some((objetivo, instante));
        self.orden += 1;
        self.cola
            .push(Reverse((instante, self.orden, i, a.generacion)));
        false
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
                Conduccion::Posicion(ap, n) => self.aparatos[ap].posicion == n,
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

/// ¿Cada borne tiene una fase sola y las tres son distintas? (L1, L2 y L3 en cualquier orden)
fn tres_fases(f: [u8; 3]) -> bool {
    f.iter().all(|m| m.count_ones() == 1) && (f[0] | f[1] | f[2]) == 0b111
}

/// ¿Las tres fases llegan en orden directo? L1-L2-L3, o su giro cíclico (L2-L3-L1, L3-L1-L2).
fn secuencia_directa(f: [u8; 3]) -> bool {
    let (l1, l2, l3) = (
        Potencial::L1.bit(),
        Potencial::L2.bit(),
        Potencial::L3.bit(),
    );
    f == [l1, l2, l3] || f == [l2, l3, l1] || f == [l3, l1, l2]
}

/// Tensión como fasor, con la tensión de fase como unidad.
type Fasor = (f64, f64);

/// Fasor de un nodo: L1 a 0°, L2 a −120°, L3 a 120°, N en cero. `None` si no hay red.
fn fasor(m: u8) -> Option<Fasor> {
    let s = 3f64.sqrt() / 2.0;
    if m & Potencial::L1.bit() != 0 {
        Some((1.0, 0.0))
    } else if m & Potencial::L2.bit() != 0 {
        Some((-0.5, -s))
    } else if m & Potencial::L3.bit() != 0 {
        Some((-0.5, s))
    } else if m & Potencial::N.bit() != 0 {
        Some((0.0, 0.0))
    } else {
        None
    }
}

fn girar(f: Fasor, grados: f64) -> Fasor {
    let (s, c) = grados.to_radians().sin_cos();
    (f.0 * c - f.1 * s, f.0 * s + f.1 * c)
}

fn sumar(fs: &[Fasor]) -> Fasor {
    fs.iter().fold((0.0, 0.0), |a, f| (a.0 + f.0, a.1 + f.1))
}

/// ¿La máscara de potenciales junta dos fuentes distintas?
fn es_corto(m: u8) -> bool {
    let vivos = m & 0b110_1111; // L1 L2 L3 N + −
    let tierra = m & Potencial::PE.bit() != 0;
    vivos.count_ones() >= 2 || (tierra && m & 0b0111 != 0)
}

/// Texto de una tensión: la de continua lleva "Vcc", las de alterna "V".
fn volts(t: u16) -> String {
    if t == TENSION_CONTINUA {
        format!("{t} Vcc")
    } else {
        format!("{t} V")
    }
}

/// Tensión entre dos nodos (0 si no hay tensión válida).
fn tension(a: u8, b: u8) -> u16 {
    let fa = a & 0b0111;
    let fb = b & 0b0111;
    let na = a & Potencial::N.bit() != 0;
    let nb = b & Potencial::N.bit() != 0;
    let continua = |x: u8, y: u8| x & Potencial::Mas.bit() != 0 && y & Potencial::Menos.bit() != 0;
    if continua(a, b) || continua(b, a) {
        TENSION_CONTINUA
    } else if (fa != 0 && nb) || (fb != 0 && na) {
        220
    } else if fa != 0 && fb != 0 && fa != fb {
        380
    } else {
        0
    }
}
