import { describe, expect, it } from 'vitest'
import { calculateEntryCost, calculateMonthlyCost, classifyMonthlyCost } from './financials'

describe('cálculos financeiros', () => {
  it('soma os custos mensais conhecidos', () => {
    expect(calculateMonthlyCost({ rent: 900, iptu: 50, condo: 100 })).toBe(1050)
  })

  it('não transforma valores ausentes em zero', () => {
    expect(calculateMonthlyCost({ rent: 900, iptu: null, condo: 100 })).toBeNull()
  })

  it('calcula entrada somente com os dados necessários', () => {
    expect(calculateEntryCost({
      rent: 900,
      iptu: 50,
      deposit: 2700,
      firstRent: 900,
      fireInsurance: 100,
      contractFees: 0,
    })).toBe(3750)
  })

  it('retorna entrada não informada quando aluguel ou IPTU são desconhecidos', () => {
    expect(calculateEntryCost({
      rent: null,
      iptu: 50,
      deposit: null,
      firstRent: null,
      fireInsurance: null,
      contractFees: null,
    })).toBeNull()
  })

  it('classifica corretamente as faixas financeiras', () => {
    expect(classifyMonthlyCost(1000)).toBe('Oportunidade')
    expect(classifyMonthlyCost(1100)).toBe('Próximo do orçamento')
    expect(classifyMonthlyCost(1101)).toBe('Acima do orçamento')
  })
})
