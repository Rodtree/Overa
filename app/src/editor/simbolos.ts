import type { TipoComponente } from '../motor-pkg/motor.js'

/** Lado de un cuadro de la grilla, en píxeles del lienzo. */
export const G = 20

export type Punto = { x: number; y: number }

/** Clases de sensor de contacto seco, cada una en versión NA y NC. */
export const CLASES_SENSOR = ['fc', 'presion', 'vacio', 'inductivo', 'capacitivo', 'magnetico', 'termostato', 'barrera'] as const
export type FormaSensor = `sensor_${(typeof CLASES_SENSOR)[number]}_${'na' | 'nc'}`
/** Cuerpo de un sensor: el accionamiento solo, sin contactos (los contactos son símbolos genéricos enlazados por nombre). */
export type FormaCuerpo = `cuerpo_${(typeof CLASES_SENSOR)[number]}`

/** Forma de dibujar un símbolo. El dibujo en sí está en `Dibujo.tsx`. */
export type Forma =
  | 'alimentacion'
  | 'polos_contacto'
  | 'polos_interruptor'
  | 'polos_fusible'
  | 'polos_termico'
  | 'polos_diferencial'
  | 'polos_dtm'
  | 'barrera_emisor'
  | 'conmutador_na'
  | 'conmutador_cruce'
  | 'fusible'
  | 'contacto_na'
  | 'contacto_nc'
  | 'pulsador_na'
  | 'pulsador_nc'
  | 'emergencia'
  | 'selector'
  | FormaSensor
  | FormaCuerpo
  | 'contactos_na'
  | 'contactos_nc'
  | 'termico_nc'
  | 'termico_na'
  | 'temporizado_nc'
  | 'temporizado_na'
  | 'bobina'
  | 'bobina_temporizada'
  | 'contador'
  | 'rele_fase'
  | `bloque_${string}`
  | 'piloto'
  | 'motor'
  | 'enclavamiento'
  | 'union'

export interface DefSimbolo {
  id: string
  rotulo: string
  categoria: string
  tipo: TipoComponente
  /** Letra de la designación: KM, S, F, Q… */
  prefijo: string
  forma: Forma
  /** Bornes por defecto, en el mismo orden que `posiciones`. */
  bornes: string[]
  /** Posición de cada borne, en cuadros de grilla, relativa al punto de anclaje. */
  posiciones: Punto[]
  /** Es parte de un aparato que ya existe (contacto, polos): toma la designación del último. */
  enlaza?: boolean
  /** Contacto auxiliar con numeración automática: NA → n3-n4, NC → n1-n2. */
  contacto?: 'na' | 'nc'
  /** No aparece en la paleta (el punto de unión se crea tocando un cable). */
  oculto?: boolean
  /** Rótulo dentro del símbolo (motores, alimentación). */
  texto?: string
}

const DOS = [
  { x: 0, y: 0 },
  { x: 0, y: 4 },
]
const TRIPOLAR = ['1', '2', '3', '4', '5', '6']
const POS_TRIPOLAR = [
  { x: 0, y: 0 },
  { x: 0, y: 4 },
  { x: 2, y: 0 },
  { x: 2, y: 4 },
  { x: 4, y: 0 },
  { x: 4, y: 4 },
]
/** Bornes y posiciones de un componente de `n` polos: 1-2, 3-4, 5-6, 7-8 (el cuarto es el neutro). */
const polos = (n: number) => ({
  bornes: Array.from({ length: 2 * n }, (_, i) => String(i + 1)),
  posiciones: Array.from({ length: n }, (_, i) => [
    { x: i * 2, y: 0 },
    { x: i * 2, y: 4 },
  ]).flat(),
})
const fila = (n: number, y = 0) => Array.from({ length: n }, (_, i) => ({ x: i * 2, y }))

/** Colores de luz piloto (IEC 60073) con su código IEC 60757. */
/** Colores de piloto: `tinte` apagado, `pleno` encendido. */
export const COLORES: Record<string, { codigo: string; tinte: string; pleno: string }> = {
  rojo: { codigo: 'RD', tinte: 'rgba(220, 38, 38, 0.35)', pleno: '#ef4444' },
  verde: { codigo: 'GN', tinte: 'rgba(22, 163, 74, 0.35)', pleno: '#22c55e' },
  amarillo: { codigo: 'YE', tinte: 'rgba(234, 179, 8, 0.45)', pleno: '#facc15' },
  azul: { codigo: 'BU', tinte: 'rgba(37, 99, 235, 0.35)', pleno: '#3b82f6' },
  blanco: { codigo: 'WH', tinte: 'rgba(148, 163, 184, 0.25)', pleno: '#f8fafc' },
}

/** Velocidad de chapa de un motor si no se indica otra: 4 polos a 50 Hz. */
export const RPM_POR_DEFECTO = 1450

/** Color de un piloto encendido sin color elegido. */
export const PLENO_SIN_COLOR = '#fde68a'

export const SIMBOLOS: DefSimbolo[] = [
  // Alimentación
  {
    id: 'red_trifasica',
    rotulo: 'Red trifásica 3×380/220 V',
    categoria: 'Alimentación',
    tipo: 'alimentacion_trifasica',
    prefijo: 'RED',
    forma: 'alimentacion',
    bornes: ['L1', 'L2', 'L3', 'N', 'PE'],
    posiciones: fila(5, 2),
    texto: '3~ 380/220 V',
  },
  {
    id: 'red_monofasica',
    rotulo: 'Red monofásica 220 V',
    categoria: 'Alimentación',
    tipo: 'alimentacion_monofasica',
    prefijo: 'RED',
    forma: 'alimentacion',
    bornes: ['L', 'N', 'PE'],
    posiciones: fila(3, 2),
    texto: '1~ 220 V',
  },
  {
    id: 'fuente_continua',
    rotulo: 'Fuente de continua 24 Vcc',
    categoria: 'Alimentación',
    tipo: 'alimentacion_continua',
    prefijo: 'G',
    forma: 'alimentacion',
    bornes: ['+', '-'],
    posiciones: fila(2, 2),
    texto: '24 Vcc',
  },
  // Protecciones
  {
    id: 'termomagnetica',
    rotulo: 'Termomagnética tripolar',
    categoria: 'Protecciones',
    tipo: 'interruptor_termomagnetico',
    prefijo: 'Q',
    forma: 'polos_interruptor',
    bornes: TRIPOLAR,
    posiciones: POS_TRIPOLAR,
  },
  {
    id: 'guardamotor',
    rotulo: 'Guardamotor',
    categoria: 'Protecciones',
    tipo: 'guardamotor',
    prefijo: 'Q',
    forma: 'polos_interruptor',
    bornes: TRIPOLAR,
    posiciones: POS_TRIPOLAR,
  },
  {
    id: 'guardamotor_na',
    rotulo: 'Guardamotor: contacto NA',
    categoria: 'Protecciones',
    tipo: 'guardamotor',
    prefijo: 'Q',
    forma: 'contacto_na',
    bornes: ['13', '14'],
    posiciones: DOS,
    enlaza: true,
    contacto: 'na',
  },
  {
    id: 'guardamotor_nc',
    rotulo: 'Guardamotor: contacto NC',
    categoria: 'Protecciones',
    tipo: 'guardamotor',
    prefijo: 'Q',
    forma: 'contacto_nc',
    bornes: ['21', '22'],
    posiciones: DOS,
    enlaza: true,
    contacto: 'nc',
  },
  {
    id: 'fusible',
    rotulo: 'Fusible',
    categoria: 'Protecciones',
    tipo: 'fusible',
    prefijo: 'F',
    forma: 'fusible',
    bornes: ['1', '2'],
    posiciones: DOS,
  },
  {
    id: 'fusible_tripolar',
    rotulo: 'Fusibles tripolares',
    categoria: 'Protecciones',
    tipo: 'fusible',
    prefijo: 'F',
    forma: 'polos_fusible',
    bornes: TRIPOLAR,
    posiciones: POS_TRIPOLAR,
  },
  {
    id: 'termico_polos',
    rotulo: 'Relé térmico (polos)',
    categoria: 'Protecciones',
    tipo: 'rele_termico',
    prefijo: 'F',
    forma: 'polos_termico',
    bornes: TRIPOLAR,
    posiciones: POS_TRIPOLAR,
  },
  {
    id: 'termico_nc',
    rotulo: 'Relé térmico 95-96 (NC)',
    categoria: 'Protecciones',
    tipo: 'rele_termico',
    prefijo: 'F',
    forma: 'termico_nc',
    bornes: ['95', '96'],
    posiciones: DOS,
    enlaza: true,
  },
  {
    id: 'termico_na',
    rotulo: 'Relé térmico 97-98 (NA)',
    categoria: 'Protecciones',
    tipo: 'rele_termico',
    prefijo: 'F',
    forma: 'termico_na',
    bornes: ['97', '98'],
    posiciones: DOS,
    enlaza: true,
  },
  // Mando
  {
    id: 'pulsador_na',
    rotulo: 'Pulsador NA (marcha)',
    categoria: 'Mando',
    tipo: 'pulsador_na',
    prefijo: 'S',
    forma: 'pulsador_na',
    bornes: ['13', '14'],
    posiciones: DOS,
  },
  {
    id: 'pulsador_nc',
    rotulo: 'Pulsador NC (parada)',
    categoria: 'Mando',
    tipo: 'pulsador_nc',
    prefijo: 'S',
    forma: 'pulsador_nc',
    bornes: ['11', '12'],
    posiciones: DOS,
  },
  {
    id: 'emergencia',
    rotulo: 'Seta de emergencia',
    categoria: 'Mando',
    tipo: 'pulsador_emergencia',
    prefijo: 'S',
    forma: 'emergencia',
    bornes: ['11', '12'],
    posiciones: DOS,
  },
  {
    id: 'selector',
    rotulo: 'Selector con retención',
    categoria: 'Mando',
    tipo: 'selector',
    prefijo: 'S',
    forma: 'selector',
    bornes: ['13', '14'],
    posiciones: DOS,
  },
  // Contactores y relés
  {
    id: 'contactor_bobina',
    rotulo: 'Contactor: bobina',
    categoria: 'Contactores y relés',
    tipo: 'contactor',
    prefijo: 'KM',
    forma: 'bobina',
    bornes: ['A1', 'A2'],
    posiciones: DOS,
  },
  {
    id: 'contactor_polos',
    rotulo: 'Contactor: polos',
    categoria: 'Contactores y relés',
    tipo: 'contactor',
    prefijo: 'KM',
    forma: 'polos_contacto',
    bornes: TRIPOLAR,
    posiciones: POS_TRIPOLAR,
    enlaza: true,
  },
  {
    id: 'contactor_na',
    rotulo: 'Contactor: contacto NA',
    categoria: 'Contactores y relés',
    tipo: 'contactor',
    prefijo: 'KM',
    forma: 'contacto_na',
    bornes: ['13', '14'],
    posiciones: DOS,
    enlaza: true,
    contacto: 'na',
  },
  {
    id: 'contactor_nc',
    rotulo: 'Contactor: contacto NC',
    categoria: 'Contactores y relés',
    tipo: 'contactor',
    prefijo: 'KM',
    forma: 'contacto_nc',
    bornes: ['21', '22'],
    posiciones: DOS,
    enlaza: true,
    contacto: 'nc',
  },
  {
    id: 'rele_bobina',
    rotulo: 'Relé auxiliar: bobina',
    categoria: 'Contactores y relés',
    tipo: 'rele_auxiliar',
    prefijo: 'KA',
    forma: 'bobina',
    bornes: ['A1', 'A2'],
    posiciones: DOS,
  },
  {
    id: 'rele_na',
    rotulo: 'Relé auxiliar: contacto NA',
    categoria: 'Contactores y relés',
    tipo: 'rele_auxiliar',
    prefijo: 'KA',
    forma: 'contacto_na',
    bornes: ['13', '14'],
    posiciones: DOS,
    enlaza: true,
    contacto: 'na',
  },
  {
    id: 'rele_nc',
    rotulo: 'Relé auxiliar: contacto NC',
    categoria: 'Contactores y relés',
    tipo: 'rele_auxiliar',
    prefijo: 'KA',
    forma: 'contacto_nc',
    bornes: ['21', '22'],
    posiciones: DOS,
    enlaza: true,
    contacto: 'nc',
  },
  {
    id: 'enclavamiento',
    rotulo: 'Enclavamiento mecánico',
    categoria: 'Contactores y relés',
    tipo: 'enclavamiento_mecanico',
    prefijo: 'EM',
    forma: 'enclavamiento',
    bornes: [],
    posiciones: [],
  },
  {
    id: 'union',
    rotulo: 'Punto de unión',
    categoria: 'Cables',
    tipo: 'borne',
    prefijo: 'X',
    forma: 'union',
    bornes: ['1'],
    posiciones: [{ x: 0, y: 0 }],
    oculto: true,
  },
  // Temporizadores
  {
    id: 'tcon_bobina',
    rotulo: 'Temporizador a la conexión: bobina',
    categoria: 'Temporizadores',
    tipo: 'temporizador_conexion',
    prefijo: 'KT',
    forma: 'bobina_temporizada',
    bornes: ['A1', 'A2'],
    posiciones: DOS,
  },
  {
    id: 'tcon_nc',
    rotulo: 'Temporizador a la conexión: 55-56 (NC)',
    categoria: 'Temporizadores',
    tipo: 'temporizador_conexion',
    prefijo: 'KT',
    forma: 'temporizado_nc',
    bornes: ['55', '56'],
    posiciones: DOS,
    enlaza: true,
  },
  {
    id: 'tcon_na',
    rotulo: 'Temporizador a la conexión: 67-68 (NA)',
    categoria: 'Temporizadores',
    tipo: 'temporizador_conexion',
    prefijo: 'KT',
    forma: 'temporizado_na',
    bornes: ['67', '68'],
    posiciones: DOS,
    enlaza: true,
  },
  {
    id: 'tdes_bobina',
    rotulo: 'Temporizador a la desconexión: bobina',
    categoria: 'Temporizadores',
    tipo: 'temporizador_desconexion',
    prefijo: 'KT',
    forma: 'bobina_temporizada',
    bornes: ['A1', 'A2'],
    posiciones: DOS,
  },
  {
    id: 'tdes_nc',
    rotulo: 'Temporizador a la desconexión: 55-56 (NC)',
    categoria: 'Temporizadores',
    tipo: 'temporizador_desconexion',
    prefijo: 'KT',
    forma: 'temporizado_nc',
    bornes: ['55', '56'],
    posiciones: DOS,
    enlaza: true,
  },
  {
    id: 'tdes_na',
    rotulo: 'Temporizador a la desconexión: 67-68 (NA)',
    categoria: 'Temporizadores',
    tipo: 'temporizador_desconexion',
    prefijo: 'KT',
    forma: 'temporizado_na',
    bornes: ['67', '68'],
    posiciones: DOS,
    enlaza: true,
  },
  // Otros temporizadores (los contactos son contactos genéricos con la misma designación)
  ...(
    [
      ['tcd', 'conexion_desconexion', 'Temporizador a la conexión-desconexión: bobina'],
      ['tpc', 'pulso_conexion', 'Temporizador de pulso a la conexión: bobina'],
      ['tpd', 'pulso_desconexion', 'Temporizador de pulso a la desconexión: bobina'],
      ['tint', 'intermitente', 'Temporizador intermitente: bobina'],
      ['tyd', 'estrella_triangulo', 'Temporizador estrella-triángulo: bobina'],
    ] as const
  ).map(
    ([id, tipo, rotulo]): DefSimbolo => ({
      id: `${id}_bobina`,
      rotulo,
      categoria: 'Temporizadores',
      tipo: `temporizador_${tipo}`,
      prefijo: 'KT',
      forma: 'bobina_temporizada',
      bornes: ['A1', 'A2'],
      posiciones: DOS,
    }),
  ),
  // Bloques funcionales: entrada E (izquierda) y salida S (derecha), con el gráfico de tiempos adentro.
  ...(
    [
      ['ton', 'temporizador_conexion', 'KT', 'Temporizador a la conexión (bloque)'],
      ['tof', 'temporizador_desconexion', 'KT', 'Temporizador a la desconexión (bloque)'],
      ['tonof', 'temporizador_conexion_desconexion', 'KT', 'Temporizador a la conexión-desconexión (bloque)'],
      ['tpc', 'temporizador_pulso_conexion', 'KT', 'Temporizador de pulso a la conexión (bloque)'],
      ['tpd', 'temporizador_pulso_desconexion', 'KT', 'Temporizador de pulso a la desconexión (bloque)'],
      ['tint', 'temporizador_intermitente', 'KT', 'Temporizador intermitente (bloque)'],
      ['imp', 'rele_impulso', 'KA', 'Relé de impulsos (bloque)'],
    ] as const
  ).map(
    ([id, tipo, prefijo, rotulo]): DefSimbolo => ({
      id: `bloque_${id}`,
      rotulo,
      categoria: 'Temporizadores',
      tipo,
      prefijo,
      forma: `bloque_${id}`,
      bornes: ['E', 'S'],
      posiciones: [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
      ],
    }),
  ),
  {
    id: 'bloque_contador',
    rotulo: 'Contador de pulsos (bloque)',
    categoria: 'Temporizadores',
    tipo: 'contador',
    prefijo: 'KC',
    forma: 'bloque_contador',
    bornes: ['E', 'R', 'S'],
    posiciones: [
      { x: 0, y: 0 },
      { x: 0, y: 2 },
      { x: 4, y: 0 },
    ],
  },
  {
    id: 'contador_bobina',
    rotulo: 'Contador de pulsos',
    categoria: 'Temporizadores',
    tipo: 'contador',
    prefijo: 'KC',
    forma: 'contador',
    bornes: ['A1', 'A2', 'R1', 'R2'],
    posiciones: [
      { x: 0, y: 0 },
      { x: 0, y: 4 },
      { x: 2, y: 0 },
      { x: 2, y: 4 },
    ],
  },
  {
    id: 'rele_impulsos_bobina',
    rotulo: 'Relé de impulsos (telerruptor): bobina',
    categoria: 'Contactores y relés',
    tipo: 'rele_impulso',
    prefijo: 'KA',
    forma: 'bobina',
    bornes: ['A1', 'A2'],
    posiciones: DOS,
  },
  {
    id: 'rele_falta_fase',
    rotulo: 'Relé de falta de fase',
    categoria: 'Contactores y relés',
    tipo: 'rele_falta_fase',
    prefijo: 'KF',
    forma: 'rele_fase',
    bornes: ['L1', 'L2', 'L3'],
    posiciones: fila(3),
  },
  {
    id: 'rele_secuencia_fase',
    rotulo: 'Relé de secuencia de fase',
    categoria: 'Contactores y relés',
    tipo: 'rele_secuencia_fase',
    prefijo: 'KS',
    forma: 'rele_fase',
    bornes: ['L1', 'L2', 'L3'],
    posiciones: fila(3),
  },
  // Señalización
  {
    id: 'piloto',
    rotulo: 'Luz piloto',
    categoria: 'Señalización',
    tipo: 'luz_piloto',
    prefijo: 'H',
    forma: 'piloto',
    bornes: ['X1', 'X2'],
    posiciones: DOS,
  },
  // Motores
  {
    id: 'motor3',
    rotulo: 'Motor trifásico (3 bornes)',
    categoria: 'Motores',
    tipo: 'motor_trifasico3_bornes',
    prefijo: 'M',
    forma: 'motor',
    bornes: ['U1', 'V1', 'W1', 'PE'],
    posiciones: fila(4),
    texto: 'M 3~',
  },
  {
    id: 'motor6',
    rotulo: 'Motor trifásico (6 bornes)',
    categoria: 'Motores',
    tipo: 'motor_trifasico6_bornes',
    prefijo: 'M',
    forma: 'motor',
    bornes: ['U1', 'V1', 'W1', 'PE', 'U2', 'V2', 'W2'],
    posiciones: [...fila(4), ...fila(3, 6)],
    texto: 'M 3~',
  },
  {
    id: 'motor1',
    rotulo: 'Motor monofásico',
    categoria: 'Motores',
    tipo: 'motor_monofasico',
    prefijo: 'M',
    forma: 'motor',
    bornes: ['U1', 'U2', 'PE'],
    posiciones: fila(3),
    texto: 'M 1~',
  },
]

// Variantes de 1, 2 y 4 polos (las de 3 ya existen), y diferenciales de 2 y 4 polos.
const NOMBRE_POLOS: Record<number, string> = { 1: 'unipolar', 2: 'bipolar', 4: 'tetrapolar' }
for (const n of [1, 2, 4]) {
  const p = polos(n)
  SIMBOLOS.push({
    id: `termomagnetica_${n}p`,
    rotulo: `Termomagnética ${NOMBRE_POLOS[n]}`,
    categoria: 'Protecciones',
    tipo: 'interruptor_termomagnetico',
    prefijo: 'Q',
    forma: 'polos_interruptor',
    ...p,
  })
  if (n > 1)
    SIMBOLOS.push({
      id: `fusible_${n}p`,
      rotulo: `Fusibles ${NOMBRE_POLOS[n]}es`,
      categoria: 'Protecciones',
      tipo: 'fusible',
      prefijo: 'F',
      forma: 'polos_fusible',
      ...p,
    })
  if (n > 1)
    SIMBOLOS.push({
      id: `dtm_${n}p`,
      rotulo: `Diferencial termomagnético ${NOMBRE_POLOS[n]}`,
      categoria: 'Protecciones',
      tipo: 'interruptor_diferencial_termomagnetico',
      prefijo: 'Q',
      forma: 'polos_dtm',
      ...p,
    })
  if (n > 1)
    SIMBOLOS.push({
      id: `diferencial_${n}p`,
      rotulo: `Interruptor diferencial ${NOMBRE_POLOS[n]}`,
      categoria: 'Protecciones',
      tipo: 'interruptor_diferencial',
      prefijo: 'Q',
      forma: 'polos_diferencial',
      ...p,
    })
  SIMBOLOS.push({
    id: `contactor_polos_${n}p`,
    rotulo: `Contactor: polos (${NOMBRE_POLOS[n]})`,
    categoria: 'Contactores y relés',
    tipo: 'contactor',
    prefijo: 'KM',
    forma: 'polos_contacto',
    enlaza: true,
    ...p,
  })
}

// Conmutadores: un contacto NA por posición (13-14 en I, 23-24 en II, 33-34 en III), todos con la misma designación.
SIMBOLOS.push(
  {
    id: 'conmutador_na',
    rotulo: 'Conmutador de posiciones: contacto (I-0-II, I-II-III)',
    categoria: 'Mando',
    tipo: 'conmutador',
    prefijo: 'S',
    forma: 'conmutador_na',
    bornes: ['13', '14'],
    posiciones: DOS,
    enlaza: true,
    contacto: 'na',
  },
  {
    id: 'conmutador_cruce',
    rotulo: 'Conmutador de cruce',
    categoria: 'Mando',
    tipo: 'conmutador_cruce',
    prefijo: 'S',
    forma: 'conmutador_cruce',
    bornes: ['1', '2', '3', '4'],
    posiciones: [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 4 },
      { x: 2, y: 4 },
    ],
  },
)

// Emisor de la barrera fotoeléctrica: una carga de dos bornes (se alimenta como un piloto).
SIMBOLOS.push({
  id: 'barrera_emisor',
  rotulo: 'Barrera fotoeléctrica (emisor)',
  categoria: 'Sensores',
  tipo: 'luz_piloto',
  prefijo: 'B',
  forma: 'barrera_emisor',
  bornes: ['X1', 'X2'],
  posiciones: DOS,
})

// Sensores: todos son el mismo tipo del motor (contacto seco que queda accionado).
const SENSORES: { clase: (typeof CLASES_SENSOR)[number]; rotulo: string; prefijo: string }[] = [
  { clase: 'fc', rotulo: 'Final de carrera', prefijo: 'S' },
  { clase: 'presion', rotulo: 'Presostato', prefijo: 'B' },
  { clase: 'vacio', rotulo: 'Vacuostato', prefijo: 'B' },
  { clase: 'inductivo', rotulo: 'Detector inductivo', prefijo: 'B' },
  { clase: 'capacitivo', rotulo: 'Detector capacitivo', prefijo: 'B' },
  { clase: 'magnetico', rotulo: 'Detector magnético', prefijo: 'B' },
  { clase: 'termostato', rotulo: 'Termostato', prefijo: 'B' },
  { clase: 'barrera', rotulo: 'Barrera fotoeléctrica (receptor)', prefijo: 'B' },
]
for (const s of SENSORES) {
  for (const nc of [false, true]) {
    SIMBOLOS.push({
      id: `sensor_${s.clase}_${nc ? 'nc' : 'na'}`,
      rotulo: s.rotulo,
      // El NC se elige en Propiedades; en la paleta hay uno por sensor.
      oculto: nc,
      categoria: 'Sensores',
      tipo: 'sensor',
      prefijo: s.prefijo,
      forma: `sensor_${s.clase}_${nc ? 'nc' : 'na'}`,
      bornes: nc ? ['11', '12'] : ['13', '14'],
      posiciones: DOS,
    })
  }
}

// Cuerpos de sensor: el accionamiento solo. Se tocan para accionarlos; sus contactos son genéricos.
for (const s of SENSORES) {
  SIMBOLOS.push({
    id: `sensor_${s.clase}`,
    rotulo: s.rotulo,
    categoria: 'Sensores',
    tipo: 'sensor',
    prefijo: s.prefijo,
    forma: `cuerpo_${s.clase}`,
    bornes: [],
    posiciones: [],
    oculto: true,
  })
}

// Contactos genéricos: NA o NC de 1 a 4 polos. Se enlazan por designación con el aparato dueño
// (contactor, relé, sensor, temporizador, térmico…) y la numeración la decide ese aparato.
for (const nc of [false, true]) {
  for (const n of [1, 2, 3, 4]) {
    SIMBOLOS.push({
      id: `contacto_${nc ? 'nc' : 'na'}_${n}p`,
      rotulo: `Contacto ${nc ? 'NC' : 'NA'} de ${n} ${n === 1 ? 'polo' : 'polos'}`,
      categoria: 'Contactos',
      tipo: 'contacto',
      prefijo: 'K',
      forma: nc ? 'contactos_nc' : 'contactos_na',
      bornes: Array.from({ length: n }, (_, i) => [`${i + 1}${nc ? 1 : 3}`, `${i + 1}${nc ? 2 : 4}`]).flat(),
      posiciones: polos(n).posiciones,
      enlaza: true,
      contacto: nc ? 'nc' : 'na',
    })
  }
}

// Los símbolos de contacto sueltos por aparato quedan para abrir esquemas viejos, pero ya no están en la paleta.
const FORMAS_SUELTAS: Forma[] = ['contacto_na', 'contacto_nc', 'termico_na', 'termico_nc', 'temporizado_na', 'temporizado_nc']
for (const d of SIMBOLOS) if (FORMAS_SUELTAS.includes(d.forma)) d.oculto = true

const POR_ID = new Map(SIMBOLOS.map((s) => [s.id, s]))

export function simbolo(id: string | undefined): DefSimbolo | undefined {
  return id ? POR_ID.get(id) : undefined
}

export const CATEGORIAS = [...new Set(SIMBOLOS.filter((s) => !s.oculto).map((s) => s.categoria))]

/** Gira un punto 90° por cada cuarto de vuelta, en sentido horario (y hacia abajo). */
export function girar(p: Punto, rotacion: number): Punto {
  let { x, y } = p
  for (let i = 0; i < ((rotacion / 90) % 4 + 4) % 4; i++) [x, y] = [-y, x]
  return { x, y }
}

/** Caja que encierra los bornes de un símbolo, en cuadros, sin girar. */
const CON_MANDO: Forma[] = ['pulsador_na', 'pulsador_nc', 'emergencia', 'selector', 'termico_nc', 'termico_na', 'temporizado_nc', 'temporizado_na', 'polos_diferencial', 'polos_dtm', 'conmutador_na', 'conmutador_cruce']

export function caja(def: DefSimbolo) {
  if (def.forma === 'enclavamiento') return { x: -1, y: -1, w: 2, h: 2 }
  if (def.forma === 'union') return { x: -0.5, y: -0.5, w: 1, h: 1 }
  if (def.forma.startsWith('cuerpo_')) return { x: -2.5, y: 1, w: 2.5, h: 2 }
  if (def.forma === 'rele_fase') return { x: -1, y: 0, w: 6, h: 3 }
  if (def.forma === 'bloque_contador') return { x: -0.5, y: -1.5, w: 5, h: 4 }
  if (def.forma.startsWith('bloque_')) return { x: -0.5, y: -1.5, w: 5, h: 3 }
  const xs = def.posiciones.map((p) => p.x)
  const ys = def.posiciones.map((p) => p.y)
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const y0 = Math.min(...ys)
  const y1 = Math.max(...ys)
  if (def.forma === 'alimentacion') return { x: x0 - 1, y: 0, w: x1 - x0 + 2, h: 2 }
  if (def.forma === 'motor') {
    const h = y1 > 0 ? y1 : 6
    return { x: x0 - 1, y: 0, w: Math.max(x1 - x0, 4) + 2, h }
  }
  // Con accionamiento a la izquierda: la designación va más afuera para no pisarlo.
  if (def.forma === 'polos_interruptor' || CON_MANDO.includes(def.forma) || def.forma.startsWith('sensor_')) return { x: x0 - 2, y: y0, w: x1 - x0 + 3, h: y1 - y0 }
  return { x: x0 - 1, y: y0, w: x1 - x0 + 2, h: y1 - y0 }
}

export const ajustar = (v: number) => Math.round(v / G) * G
