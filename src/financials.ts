export type MonthlyCosts = {
  rent: number | null
  iptu: number | null
  condo: number | null
  fireInsurance?: number | null
  otherRecurring?: number | null
}

export function calculateMonthlyCost(costs: MonthlyCosts): number | null {
  const values = [costs.rent, costs.iptu, costs.condo, costs.fireInsurance ?? 0, costs.otherRecurring ?? 0]
  if (values.slice(0, 3).some((value) => value === null)) return null
  return values.reduce<number>((total, value) => total + (value ?? 0), 0)
}

export function calculateEntryCost(input: {
  rent: number | null
  iptu: number | null
  deposit: number | null
  firstRent: number | null
  fireInsurance: number | null
  contractFees: number | null
}): number | null {
  if (input.rent === null || input.iptu === null) return null
  return (input.deposit ?? 0)
    + (input.firstRent ?? input.rent)
    + input.iptu
    + (input.fireInsurance ?? 0)
    + (input.contractFees ?? 0)
}

export function classifyMonthlyCost(cost: number | null): 'Oportunidade' | 'Próximo do orçamento' | 'Acima do orçamento' | 'Custo não informado' {
  if (cost === null) return 'Custo não informado'
  if (cost <= 1000) return 'Oportunidade'
  if (cost <= 1100) return 'Próximo do orçamento'
  return 'Acima do orçamento'
}
