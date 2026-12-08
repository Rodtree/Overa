import { describe, expect, it } from 'vitest'
import type { EstadoDispositivo } from './Dibujo'
import { accionAlTocar, clasePotencial } from './vivo'

const disp = (disparado = false): EstadoDispositivo => ({
  nombre: 'X',
  tipo: 'fusible',
  activo: disparado,
  energizado: false,
  disparado,
  bloqueado: false,
})

describe('clasePotencial', () => {
  it('sin tensión no tiene clase', () => {
    expect(clasePotencial([])).toBe('')
    expect(clasePotencial(undefined)).toBe('')
  })
  it('un potencial da su color', () => {
    expect(clasePotencial(['L1'])).toBe('pot-l1')
    expect(clasePotencial(['N'])).toBe('pot-n')
    expect(clasePotencial(['Mas'])).toBe('pot-mas')
    expect(clasePotencial(['Menos'])).toBe('pot-menos')
  })
  it('dos potenciales juntos son un cortocircuito', () => {
    expect(clasePotencial(['L1', 'N'])).toBe('pot-corto')
  })
})

describe('accionAlTocar', () => {
  it('los pulsadores se presionan al tocar y se sueltan al levantar el dedo', () => {
    expect(accionAlTocar('pulsador_na', disp())).toEqual({ tocar: 'presionar', soltar: 'soltar' })
    expect(accionAlTocar('pulsador_nc', disp())).toEqual({ tocar: 'presionar', soltar: 'soltar' })
  })
  it('la seta y el selector se alternan', () => {
    expect(accionAlTocar('pulsador_emergencia', disp())).toEqual({ tocar: 'alternar' })
    expect(accionAlTocar('selector', disp())).toEqual({ tocar: 'alternar' })
    expect(accionAlTocar('sensor', disp())).toEqual({ tocar: 'alternar' })
    expect(accionAlTocar('conmutador', disp())).toEqual({ tocar: 'alternar' })
    expect(accionAlTocar('conmutador_cruce', disp())).toEqual({ tocar: 'alternar' })
  })
  it('el fusible se dispara y, disparado, se rearma', () => {
    expect(accionAlTocar('fusible', disp())).toEqual({ tocar: 'disparar' })
    expect(accionAlTocar('fusible', disp(true))).toEqual({ tocar: 'rearmar' })
  })
  it('el relé térmico se dispara y, disparado, se rearma', () => {
    expect(accionAlTocar('rele_termico', disp())).toEqual({ tocar: 'disparar' })
    expect(accionAlTocar('rele_termico', disp(true))).toEqual({ tocar: 'rearmar' })
  })
  it('la termomagnética se alterna y, disparada, se rearma', () => {
    expect(accionAlTocar('interruptor_termomagnetico', disp())).toEqual({ tocar: 'alternar' })
    expect(accionAlTocar('interruptor_termomagnetico', disp(true))).toEqual({ tocar: 'rearmar' })
  })
  it('el guardamotor se alterna y, disparado, se rearma', () => {
    expect(accionAlTocar('guardamotor', disp())).toEqual({ tocar: 'alternar' })
    expect(accionAlTocar('guardamotor', disp(true))).toEqual({ tocar: 'rearmar' })
  })
  it('las fuentes, bobinas, temporizadores, enclavamientos, pilotos, motores y bornes no se accionan a mano', () => {
    const tipos = [
      'alimentacion_trifasica',
      'alimentacion_monofasica',
      'alimentacion_continua',
      'contactor',
      'rele_auxiliar',
      'temporizador_conexion',
      'temporizador_desconexion',
      'temporizador_conexion_desconexion',
      'temporizador_pulso_conexion',
      'temporizador_pulso_desconexion',
      'temporizador_intermitente',
      'temporizador_estrella_triangulo',
      'rele_impulso',
      'rele_falta_fase',
      'rele_secuencia_fase',
      'contador',
      'enclavamiento_mecanico',
      'luz_piloto',
      'motor_trifasico3_bornes',
      'motor_trifasico6_bornes',
      'motor_monofasico',
      'borne',
    ] as const
    for (const tipo of tipos) expect(accionAlTocar(tipo, disp())).toBeNull()
  })
})

describe('accionAlTocar: interruptor diferencial', () => {
  it('la palanca lo abre y lo rearma; el botón de prueba lo dispara', () => {
    expect(accionAlTocar('interruptor_diferencial', disp())).toEqual({ tocar: 'alternar' })
    expect(accionAlTocar('interruptor_diferencial', disp(true))).toEqual({ tocar: 'rearmar' })
    expect(accionAlTocar('interruptor_diferencial', disp(), 'prueba')).toEqual({ tocar: 'disparar' })
  })
})

