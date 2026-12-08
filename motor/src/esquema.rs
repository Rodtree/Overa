//! Formato del esquema: lo que la interfaz dibuja y guarda, y lo que el motor simula.
//!
//! Es el mismo formato que se guarda en archivo (JSON). Cualquier cambio acá
//! regenera los tipos de TypeScript de la interfaz, así nunca quedan desfasados.

use serde::{Deserialize, Serialize};
use tsify::Tsify;

/// Versión actual del formato de archivo. Si cambia, se agrega una migración.
pub const VERSION_FORMATO: u32 = 1;

/// Un esquema completo: componentes y cables.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct Esquema {
    pub version: u32,
    #[serde(default)]
    pub titulo: String,
    pub componentes: Vec<Componente>,
    pub cables: Vec<Cable>,
}

/// Un aparato colocado en el lienzo.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct Componente {
    /// Identificador interno único (no lo ve el usuario).
    pub id: String,
    pub tipo: TipoComponente,
    /// Designación visible: KM1, S0, F1… Los símbolos de un mismo aparato
    /// (bobina, polos, contactos) comparten este nombre.
    pub nombre: String,
    /// Hoja del esquema. Por ahora todo va en la 1 (un solo lienzo).
    #[serde(default = "hoja_por_defecto")]
    pub hoja: u32,
    pub x: f64,
    pub y: f64,
    /// Rotación en grados: 0, 90, 180 o 270.
    #[serde(default)]
    pub rotacion: u16,
    /// Ajustes propios del aparato (tiempo de un temporizador, contactores
    /// vinculados por un enclavamiento…). Opcional en el archivo.
    #[serde(default, skip_serializing_if = "Parametros::es_vacio")]
    pub parametros: Parametros,
    /// Cómo se dibuja en el lienzo (bobina, contacto NA, polos…). El motor no lo usa.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub simbolo: Option<String>,
    /// Bornes que muestra este símbolo, por ejemplo `["13", "14"]`. El motor no lo usa.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[tsify(optional)]
    pub bornes: Vec<String>,
}

/// Ajustes opcionales de un aparato.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct Parametros {
    /// Tiempo de un temporizador, en milisegundos.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub retardo_ms: Option<u32>,
    /// Segundo tiempo de los temporizadores que tienen dos (desconexión, tiempo apagado del intermitente), en milisegundos.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub retardo2_ms: Option<u32>,
    /// Cantidad de pulsos a la que conmuta un contador (10 por defecto).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub cuenta: Option<u32>,
    /// Tiempo muerto del temporizador estrella-triángulo, en milisegundos (100 por defecto).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub muerto_ms: Option<u32>,
    /// Designaciones de los dos contactores que vincula un enclavamiento mecánico.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[tsify(optional)]
    pub vincula: Vec<String>,
    /// Tensión nominal de una bobina o piloto, en volts: 220 (alterna, por defecto) o 24 (continua).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub tension_nominal: Option<u16>,
    /// Color de una luz piloto (rojo, verde, amarillo, azul, blanco). Solo lo usa el dibujo.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub color: Option<String>,
    /// Velocidad nominal de un motor (rpm de chapa). Solo la muestra el dibujo mientras gira.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub rpm: Option<u16>,
    /// Color con que el usuario quiere ver el símbolo en el editor (`#rrggbb`). Solo lo usa el dibujo.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub color_dibujo: Option<String>,
    /// Sensor: variable global que mide (`temperatura`, `presion`, `vacio`, `nivel`, `luz`, `distancia`).
    /// Con `variable` y `consigna` el sensor se acciona solo; sin ellas se acciona tocándolo.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub variable: Option<String>,
    /// Sensor: valor de la variable al que se acciona (en la unidad de la variable).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub consigna: Option<f64>,
    /// Sensor: cuánto tiene que volver la variable para soltarse (0 por defecto).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub histeresis: Option<f64>,
    /// Sensor: `sube` (se acciona al llegar o pasar la consigna, por defecto) o `baja` (al llegar o bajar de ella).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[tsify(optional)]
    pub sentido: Option<String>,
}

impl Parametros {
    pub fn es_vacio(&self) -> bool {
        self.retardo_ms.is_none()
            && self.retardo2_ms.is_none()
            && self.cuenta.is_none()
            && self.muerto_ms.is_none()
            && self.vincula.is_empty()
            && self.tension_nominal.is_none()
            && self.color.is_none()
            && self.rpm.is_none()
            && self.color_dibujo.is_none()
            && self.variable.is_none()
            && self.consigna.is_none()
            && self.histeresis.is_none()
            && self.sentido.is_none()
    }
}

fn hoja_por_defecto() -> u32 {
    1
}

/// Catálogo de la etapa 1. El compilador obliga a contemplar cada tipo
/// en todo el motor: si se agrega uno y falta su comportamiento, no compila.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "snake_case")]
pub enum TipoComponente {
    /// Contacto genérico (NA o NC, de 1 a 4 polos). No es un aparato: se enlaza por designación
    /// con el aparato dueño (contactor, relé, sensor, temporizador…) y actúa según ese aparato.
    /// Sin dueño avisa y queda sin accionar (NA abierto, NC cerrado).
    Contacto,
    AlimentacionTrifasica,
    AlimentacionMonofasica,
    /// Fuente de continua de 24 V, bornes "+" y "-".
    AlimentacionContinua,
    InterruptorTermomagnetico,
    /// Interruptor diferencial de 2 o 4 polos (1-2, 3-4, 5-6, 7-8). Se rearma a mano y se dispara con
    /// la acción `Disparar` (botón de prueba: simula una fuga a tierra). No protege contra cortocircuitos.
    InterruptorDiferencial,
    /// Diferencial + termomagnética en un solo aparato (2 o 4 polos): dispara por sobrecorriente,
    /// por cortocircuito (como la termomagnética) y con `Disparar` (botón de prueba de fuga).
    InterruptorDiferencialTermomagnetico,
    Fusible,
    Guardamotor,
    ReleTermico,
    PulsadorNa,
    PulsadorNc,
    PulsadorEmergencia,
    Selector,
    /// Final de carrera, presostato, vacuostato o detector: contacto seco que se acciona a mano y
    /// queda accionado hasta alternarlo de nuevo. Sus bornes son 13-14 (NA) o 11-12 (NC), como el selector.
    Sensor,
    /// Conmutador de varias posiciones: el contacto NA `n3-n4` cierra en la posición `n`.
    /// Con contactos hasta el 2 es I-0-II (empieza en 0); con 3 es I-II-III (empieza en I).
    Conmutador,
    /// Conmutador de cruce (inversor intermedio): en reposo une 1-3 y 2-4; accionado, 1-4 y 2-3.
    ConmutadorCruce,
    Contactor,
    ReleAuxiliar,
    TemporizadorConexion,
    TemporizadorDesconexion,
    /// Retarda tanto al energizar (`retardoMs`) como al desenergizar (`retardo2Ms`).
    TemporizadorConexionDesconexion,
    /// Al energizar cierra el contacto durante `retardoMs` y vuelve a abrir aunque siga energizado.
    TemporizadorPulsoConexion,
    /// Al desenergizar cierra el contacto durante `retardoMs` y vuelve a abrir.
    TemporizadorPulsoDesconexion,
    /// Con tensión alterna el contacto: cerrado `retardoMs`, abierto `retardo2Ms` (igual a `retardoMs` si falta).
    TemporizadorIntermitente,
    /// Un solo temporizador para estrella-triángulo: el NC (55-56, estrella) abre a `retardoMs` y el NA
    /// (67-68, triángulo) cierra `muertoMs` después.
    TemporizadorEstrellaTriangulo,
    /// Contador de pulsos: cuenta las energizaciones de A1-A2 y se pone en cero con R1-R2.
    /// Sus contactos (13-14 NA, 11-12 NC) conmutan al llegar a `cuenta`.
    Contador,
    /// Relé de impulsos (telerruptor): cada pulso en la bobina alterna sus contactos.
    ReleImpulso,
    /// Relé de falta de fase: vigila L1, L2 y L3. Con las tres fases presentes (en cualquier orden)
    /// se activa; si falta una, se desactiva. Sus contactos son auxiliares (11-12 NC, 13-14 NA).
    ReleFaltaFase,
    /// Relé de secuencia de fase: vigila L1, L2 y L3. Solo se activa con las tres fases presentes y en
    /// el orden directo (L1-L2-L3, o su giro cíclico); con la secuencia invertida o sin una fase, se desactiva.
    ReleSecuenciaFase,
    EnclavamientoMecanico,
    LuzPiloto,
    MotorTrifasico3Bornes,
    MotorTrifasico6Bornes,
    MotorMonofasico,
    Borne,
}

/// Un cable entre dos bornes.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct Cable {
    pub id: String,
    pub desde: PuntoConexion,
    pub hasta: PuntoConexion,
    /// Puntos de quiebre del recorrido, en píxeles del lienzo. El motor no los usa.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    #[tsify(optional)]
    pub puntos: Vec<Punto>,
}

/// Un punto del lienzo, en píxeles.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize, Tsify)]
pub struct Punto {
    pub x: f64,
    pub y: f64,
}

/// Un borne concreto de un componente, por ejemplo KM1 → "A1".
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize, Tsify)]
#[serde(rename_all = "camelCase")]
pub struct PuntoConexion {
    /// `id` del componente.
    pub componente: String,
    /// Rótulo del borne según norma: "A1", "13", "95", "L1", "U1"…
    pub borne: String,
}
