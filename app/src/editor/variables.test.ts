import { describe, expect, it } from 'vitest'
import { leerNumero, medirVariable, numero, sensorManual, sensorMedido, variableSugerida } from './variables'

describe('variables', () => {
  it('cada sensor propone su variable', () => {
    expect(variableSugerida('sensor_termostato_na')).toBe('temperatura')
    expect(variableSugerida('sensor_presostato_nc')).toBe('presion')
    expect(variableSugerida('sensor_vacuostato_na')).toBe('vacio')
    expect(variableSugerida('sensor_barrera_na')).toBe('luz')
    expect(variableSugerida('sensor_inductivo_na')).toBe('distancia')
  })
  it('un sensor es medido solo con variable conocida y consigna', () => {
    expect(sensorMedido(undefined)).toBe(false)
    expect(sensorMedido({ variable: 'temperatura' })).toBe(false)
    expect(sensorMedido({ variable: 'humedad', consigna: 5 })).toBe(false)
    expect(sensorMedido({ variable: 'temperatura', consigna: 60 })).toBe(true)
  })
  it('medir una variable propone consigna, sentido e histéresis y conserva el resto', () => {
    const p = medirVariable({ rpm: 1450 }, 'distancia')
    expect(p).toMatchObject({ rpm: 1450, variable: 'distancia', consigna: 10, sentido: 'baja', histeresis: 2 })
  })
  it('volver a manual saca solo lo del sensor', () => {
    const p = sensorManual({ variable: 'temperatura', consigna: 60, histeresis: 2, sentido: 'sube', rpm: 900 })
    expect(p).toEqual({ rpm: 900 })
  })
  it('lee y muestra números con coma', () => {
    expect(leerNumero('1,5')).toBe(1.5)
    expect(leerNumero(' 60 ')).toBe(60)
    expect(leerNumero('')).toBeNull()
    expect(leerNumero('abc')).toBeNull()
    expect(numero(0.6)).toBe('0,6')
    expect(numero(60)).toBe('60')
  })
})
