import writeXlsxFile, { type Row } from 'write-excel-file/browser'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

export type ExportProperty = {
  id: number
  title: string
  city: string
  neighborhood: string
  type: string
  rent: number | null
  iptu: number | null
  condo: number | null
  rooms: number | null
  bathrooms: number | null
  parking: number | null
  distance: number
  source: string
  sourceUrl: string
  verifiedAt: string
  deposit?: number | null
  description?: string
}

export type ExportField = {
  key: string
  label: string
  getValue: (property: ExportProperty) => string
}

const notInformed = 'Não informado'
const money = (value?: number | null) =>
  value === undefined || value === null ? notInformed : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

const monthlyCost = (property: ExportProperty) => {
  if (property.rent === null || property.iptu === null || property.condo === null) return null
  return property.rent + property.iptu + property.condo
}

const entryCost = (property: ExportProperty) => {
  if (property.rent === null || property.iptu === null) return null
  return (property.deposit ?? 0) + property.rent + property.iptu
}

export const exportFields: ExportField[] = [
  { key: 'title', label: 'Nome do imóvel', getValue: (p) => p.title || notInformed },
  { key: 'type', label: 'Tipo', getValue: (p) => p.type || notInformed },
  { key: 'city', label: 'Cidade', getValue: (p) => p.city || notInformed },
  { key: 'neighborhood', label: 'Bairro', getValue: (p) => p.neighborhood || notInformed },
  { key: 'address', label: 'Endereço público', getValue: () => notInformed },
  { key: 'rent', label: 'Aluguel', getValue: (p) => money(p.rent) },
  { key: 'iptu', label: 'IPTU', getValue: (p) => money(p.iptu) },
  { key: 'condo', label: 'Condomínio', getValue: (p) => money(p.condo) },
  { key: 'fireInsurance', label: 'Seguro incêndio', getValue: () => notInformed },
  { key: 'deposit', label: 'Caução', getValue: (p) => money(p.deposit) },
  { key: 'guarantees', label: 'Garantias', getValue: () => notInformed },
  { key: 'monthlyCost', label: 'Custo mensal', getValue: (p) => money(monthlyCost(p)) },
  { key: 'entryCost', label: 'Custo inicial', getValue: (p) => money(entryCost(p)) },
  { key: 'rooms', label: 'Quartos', getValue: (p) => p.rooms ? String(p.rooms) : notInformed },
  { key: 'bathrooms', label: 'Banheiros', getValue: (p) => p.bathrooms ? String(p.bathrooms) : notInformed },
  { key: 'parking', label: 'Garagem', getValue: (p) => p.parking ? String(p.parking) : 'Não informado' },
  { key: 'area', label: 'Metragem', getValue: () => notInformed },
  { key: 'contact', label: 'Contato comercial', getValue: () => notInformed },
  { key: 'whatsapp', label: 'WhatsApp', getValue: () => notInformed },
  { key: 'agency', label: 'Imobiliária', getValue: () => notInformed },
  { key: 'sourceUrl', label: 'Link original', getValue: (p) => p.sourceUrl || notInformed },
  { key: 'publishedAt', label: 'Data da publicação', getValue: () => notInformed },
  { key: 'verifiedAt', label: 'Última atualização', getValue: (p) => p.verifiedAt || notInformed },
  { key: 'status', label: 'Status', getValue: (p) => {
    const cost = monthlyCost(p)
    return cost === null ? 'Custo não informado' : cost <= 1000 ? 'Oportunidade' : cost <= 1100 ? 'Próximo do orçamento' : 'Acima do orçamento'
  } },
  { key: 'source', label: 'Fonte', getValue: (p) => p.source || notInformed },
  { key: 'observations', label: 'Observações pessoais', getValue: (p) => p.description || notInformed },
]

export function downloadBlob(content: BlobPart, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function exportCsv(properties: ExportProperty[], fields: ExportField[], filename: string) {
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`
  const lines = [
    fields.map((field) => escape(field.label)).join(','),
    ...properties.map((property) => fields.map((field) => escape(field.getValue(property))).join(',')),
  ]
  downloadBlob(`\uFEFF${lines.join('\r\n')}`, filename, 'text/csv;charset=utf-8')
}

export function exportJson(properties: ExportProperty[], fields: ExportField[], filename: string) {
  const data = properties.map((property) =>
    Object.fromEntries(fields.map((field) => [field.key, field.getValue(property)])),
  )
  downloadBlob(JSON.stringify(data, null, 2), filename, 'application/json')
}

export async function exportExcel(properties: ExportProperty[], fields: ExportField[], filename: string) {
  const rows: Row[] = [
    fields.map((field) => ({ value: field.label, type: String })),
    ...properties.map((property) =>
      fields.map((field) => ({ value: field.getValue(property), type: String })),
    ),
  ]
  await writeXlsxFile(rows, { sheet: 'Imoveis', columns: fields.map(() => ({ width: 22 })) }).toFile(filename)
}

export function exportPdf(properties: ExportProperty[], fields: ExportField[], filename: string, filters: string) {
  const document = new jsPDF({ orientation: fields.length > 8 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' })
  document.setFontSize(18)
  document.setTextColor(91, 103, 216)
  document.text('MORADIA FINDER', 14, 16)
  document.setFontSize(9)
  document.setTextColor(100, 112, 132)
  document.text(`Data da exportação: ${new Date().toLocaleString('pt-BR')}`, 14, 23)
  document.text(`Filtros: ${filters}`, 14, 28)
  document.text(`Quantidade de imóveis: ${properties.length}`, 14, 33)

  autoTable(document, {
    startY: 38,
    head: [fields.map((field) => field.label)],
    body: properties.map((property) => fields.map((field) => field.getValue(property))),
    styles: { fontSize: 7, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [91, 103, 216], textColor: 255 },
    alternateRowStyles: { fillColor: [247, 248, 251] },
  })
  document.save(filename)
}
