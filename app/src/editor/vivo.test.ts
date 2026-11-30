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
  })
  it('fusible y térmico se disparan y, disparados, se rearman', () => {
    expect(accionAlTocar('fusible', disp())).toEqual({ tocar: 'disparar' })
    expect(accionAlTocar('rele_termico', disp(true))).toEqual({ tocar: 'rearmar' })
  })
  it('termomagnética y guardamotor se abren y cierran; disparados, se rearman', () => {
    expect(accionAlTocar('interruptor_termomagnetico', disp())).toEqual({ tocar: 'alternar' })
    expect(accionAlTocar('guardamotor', disp(true))).toEqual({ tocar: 'rearmar' })
  })
  it('contactores, bobinas y pilotos no se accionan a mano', () => {
    expect(accionAlTocar('contactor', disp())).toBeNull()
    expect(accionAlTocar('luz_piloto', disp())).toBeNull()
    expect(accionAlTocar('motor_trifasico3_bornes', disp())).toBeNull()
  })
})
