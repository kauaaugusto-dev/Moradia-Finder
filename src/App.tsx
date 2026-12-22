import { useMemo, useState } from 'react'
import {
  Bell, Building2, ChevronDown, Heart, House, LayoutDashboard, Map,
  MapPin, Menu, Plus, Search, Settings, SlidersHorizontal, Wallet,
  X, ExternalLink, BedDouble, Bath, CarFront, CalendarDays,
  CheckCircle2, Clock3, Trash2, Download, FileText, GripVertical, UserRound, LogIn,
} from 'lucide-react'
import { useAuth } from './lib/auth'
import { saveExportHistoryToSupabase, saveFavoriteToSupabase, savePropertyToSupabase, saveSearchToSupabase } from './lib/propertyRepository'
import { searchRealProperties, type RealProperty, type SearchDiagnostic } from './lib/propertySearch'
import {
  exportCsv, exportExcel, exportJson, exportPdf, exportFields,
  type ExportField,
} from './exportUtils'
import './App.css'

type Property = {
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
  image?: string
  deposit?: number | null
  firstRent?: number | null
  pets?: boolean
  ownerDirect?: boolean
  description?: string
}

const STORAGE_KEY = 'moradia-finder-properties'
const EXPORT_HISTORY_KEY = 'moradia-finder-export-history'
const EXPORT_MODELS_KEY = 'moradia-finder-export-models'
const ALERTS_KEY = 'moradia-finder-alerts'

type ExportHistory = {
  id: number
  name: string
  format: string
  count: number
  date: string
  model: string
}

function readProperties(): Property[] {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value ? JSON.parse(value) : []
  } catch {
    return []
  }
}

const money = (value: number | null | undefined) =>
  value === null || value === undefined
    ? 'Não informado'
    : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value)

function monthlyCost(property: Property) {
  if (property.rent === null || property.iptu === null || property.condo === null) return null
  return property.rent + property.iptu + property.condo
}

function hashId(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index++) {
    hash = ((hash << 5) - hash + value.charCodeAt(index)) | 0
  }
  return Math.abs(hash)
}

function budgetClass(property: Property) {
  const cost = monthlyCost(property)
  if (cost === null) return { label: 'Custo não informado', className: 'near' }
  if (cost <= 1000) return { label: 'Oportunidade', className: 'opportunity' }
  if (cost <= 1100) return { label: 'Próximo do orçamento', className: 'near' }
  return { label: 'Acima do orçamento', className: 'over' }
}

function App() {
  const { user, loading, signOut } = useAuth()
  const [activePage, setActivePage] = useState('Dashboard')
  const [properties, setProperties] = useState<Property[]>(readProperties)
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [favorites, setFavorites] = useState<number[]>([])
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('Piracaia')
  const [maxMonthly, setMaxMonthly] = useState(1000)
  const [minRooms, setMinRooms] = useState(1)
  const [sort, setSort] = useState('monthly')
  const [showExport, setShowExport] = useState(false)
  const [showAuth, setShowAuth] = useState(false)
  const [compareIds, setCompareIds] = useState<number[]>([])
  const [alerts, setAlerts] = useState<Array<{ id: number, title: string, city: string, maxRent: number }>>(() => {
    try { return JSON.parse(localStorage.getItem(ALERTS_KEY) || '[]') } catch { return [] }
  })
  const [realProperties, setRealProperties] = useState<RealProperty[]>([])
  const [searchDiagnostics, setSearchDiagnostics] = useState<SearchDiagnostic[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [searchPerformed, setSearchPerformed] = useState(false)
  const [selectedExportIds, setSelectedExportIds] = useState<number[]>([])
  const [exportHistory, setExportHistory] = useState<ExportHistory[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(EXPORT_HISTORY_KEY) || '[]')
    } catch {
      return []
    }
  })

  const saveProperties = (next: Property[]) => {
    setProperties(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    if (user) {
      const newest = next.find((property) => !properties.some((existing) => existing.id === property.id))
      if (newest) void savePropertyToSupabase({
        userId: user.id,
        title: newest.title,
        city: newest.city,
        neighborhood: newest.neighborhood,
        type: newest.type,
        description: newest.description || '',
        source: newest.source,
        sourceUrl: newest.sourceUrl,
        rent: newest.rent,
        iptu: newest.iptu,
        condo: newest.condo,
        deposit: newest.deposit ?? null,
        rooms: newest.rooms,
        bathrooms: newest.bathrooms,
        parking: newest.parking,
        verifiedAt: newest.verifiedAt,
      })
    }
  }

  const filtered = useMemo(() => {
    const combinedProperties: Property[] = [
      ...properties,
      ...realProperties.map((property): Property => ({
        id: hashId(property.id),
        title: property.title,
        city: property.city,
        neighborhood: property.neighborhood,
        type: property.type,
        rent: property.rent,
        iptu: property.iptu,
        condo: property.condo,
        rooms: property.rooms,
        bathrooms: property.bathrooms,
        parking: property.parking,
        distance: property.distance,
        source: property.source,
        sourceUrl: property.sourceUrl,
        verifiedAt: property.verifiedAt,
        image: property.image || undefined,
        deposit: property.deposit,
        description: property.description,
      })),
    ]
    const list = combinedProperties.filter((property) => {
      const text = `${property.title} ${property.city} ${property.neighborhood}`.toLowerCase()
      const cost = monthlyCost(property)
      return (!search || text.includes(search.toLowerCase()))
        && (!city || property.city === city)
        && (cost === null ? maxMonthly >= 5000 : cost <= maxMonthly)
        && (property.rooms === null || property.rooms >= minRooms)
    })
    return [...list].sort((a, b) => {
      if (sort === 'distance') return a.distance - b.distance
      if (sort === 'rooms') return (b.rooms ?? 0) - (a.rooms ?? 0)
      if (sort === 'recent') return b.id - a.id
      const aCost = monthlyCost(a)
      const bCost = monthlyCost(b)
      if (sort === 'highest') {
        if (aCost === null) return 1
        if (bCost === null) return -1
        return bCost - aCost
      }
      if (aCost === null) return 1
      if (bCost === null) return -1
      return aCost - bCost
    })
  }, [properties, realProperties, search, city, maxMonthly, minRooms, sort])

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Busca', icon: Search },
    { label: 'Resultados', icon: Building2 },
    { label: 'Mapa', icon: Map },
    { label: 'Comparador', icon: Building2 },
    { label: 'Favoritos', icon: Heart },
    { label: 'Alertas', icon: Bell },
    { label: 'Minhas exportações', icon: FileText },
    { label: 'Perfil', icon: UserRound },
    { label: 'Configurações', icon: Settings },
  ]

  const cityOptions = [...new Set(properties.map((property) => property.city))]
  const executeRealSearch = async () => {
    setSearchLoading(true)
    setSearchError('')
    setSearchPerformed(true)
    setSearchDiagnostics([])
    try {
      const result = await searchRealProperties({
        cities: [
          city || 'Piracaia',
          'Bom Jesus dos Perdões',
          'Atibaia',
          'Nazaré Paulista',
          'Joanópolis',
          'Bragança Paulista',
        ],
        maxRent: maxMonthly,
        minRooms,
      })
      setSearchDiagnostics(result.diagnostics)
      setRealProperties(result.properties)
      if (user) {
        for (const property of result.properties) {
          void savePropertyToSupabase({
            userId: user.id,
            title: property.title,
            city: property.city,
            neighborhood: property.neighborhood,
            type: property.type,
            description: property.description,
            source: property.source,
            sourceUrl: property.sourceUrl,
            rent: property.rent,
            iptu: property.iptu,
            condo: property.condo,
            deposit: property.deposit,
            rooms: property.rooms,
            bathrooms: property.bathrooms,
            parking: property.parking,
            verifiedAt: property.verifiedAt,
          })
        }
      }
      if (user) void saveSearchToSupabase({
        userId: user.id,
        filters: { city, maxRent: maxMonthly, minRooms, sources: result.diagnostics.map((item) => item.source) },
      })
      if (result.error) setSearchError(result.error)
      if (result.configured === false && !result.error) {
        setSearchError('Pesquisa automática não configurada no backend.')
      }
    } catch (error) {
      setRealProperties([])
      setSearchError(error instanceof Error ? error.message : 'Falha desconhecida ao executar a pesquisa.')
    } finally {
      setSearchLoading(false)
    }
  }
  const visibleProperties = activePage === 'Favoritos'
    ? filtered.filter((property) => favorites.includes(property.id))
    : filtered

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><House size={21} strokeWidth={2.4} /></div>
          <div>
            <strong>MORADIA</strong>
            <span>FINDER</span>
          </div>
        </div>
        <nav>
          {navItems.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={activePage === label ? 'active' : ''}
              onClick={() => { setActivePage(label); setMobileNav(false) }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <button className="profile profile-button" onClick={() => setActivePage('Perfil')}>
          <div className="avatar">KA</div>
          <div><strong>{user?.user_metadata?.full_name || user?.email || 'Usuário local'}</strong><span>{loading ? 'Verificando sessão' : user ? 'Conta conectada' : 'Plano pessoal'}</span></div>
          <ChevronDown size={16} />
        </button>
      </aside>

      {mobileNav && <button className="nav-backdrop" aria-label="Fechar menu" onClick={() => setMobileNav(false)} />}

      <main>
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMobileNav(true)} aria-label="Abrir menu"><Menu size={20} /></button>
          <div className="location"><MapPin size={17} /><span>Piracaia, SP</span></div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Notificações"><Bell size={19} /><i /></button>
            {loading ? null : user ? (
              <button className="outline-button" onClick={() => setActivePage('Perfil')}><UserRound size={16} /> Conta</button>
            ) : (
              <button className="outline-button" onClick={() => setShowAuth(true)}><LogIn size={16} /> Entrar</button>
            )}
            <button className="primary-button" onClick={() => setShowAdd(true)}><Plus size={17} /> Adicionar imóvel</button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">VISÃO GERAL</span>
              <h1>{activePage === 'Dashboard' ? 'Sua próxima moradia' : activePage}</h1>
            </div>
            <button className="outline-button"><SlidersHorizontal size={16} /> Personalizar busca</button>
          </div>

          {activePage === 'Dashboard' && (
            <>
              <section className="search-panel">
                <div className="search-field">
                  <Search size={18} />
                  <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Cidade, bairro ou imóvel" />
                </div>
                <select className="select-button" value={city} onChange={(event) => setCity(event.target.value)}>
                  {['Piracaia', 'Bom Jesus dos Perdões', 'Atibaia', 'Nazaré Paulista', 'Joanópolis', 'Bragança Paulista'].map((option) => <option key={option}>{option}</option>)}
                </select>
                <select className="select-button" value={maxMonthly} onChange={(event) => setMaxMonthly(Number(event.target.value))}>
                  <option value={1000}>Até R$ 1.000</option>
                  <option value={1100}>Até R$ 1.100</option>
                  <option value={5000}>Sem limite</option>
                </select>
                <button className="search-button" onClick={async () => { await executeRealSearch(); setActivePage('Resultados') }} disabled={searchLoading}>
                  {searchLoading ? 'Pesquisando...' : 'Buscar imóveis reais'}
                </button>
              </section>
              {searchError && <div className="search-error"><strong>Pesquisa não concluída</strong><p>{searchError}</p></div>}

              <section className="stats-grid">
                <StatCard icon={<Building2 />} label="Imóveis encontrados" value={properties.length.toString()} detail="Nenhum dado fictício" color="blue" />
                <StatCard icon={<CheckCircle2 />} label="Dentro do orçamento" value={properties.filter((p) => { const cost = monthlyCost(p); return cost !== null && cost <= 1000 }).length.toString()} detail="Custo mensal até R$ 1.000" color="green" />
                <StatCard icon={<Wallet />} label="Entrada disponível" value="R$ 5.000" detail="Orçamento definido" color="amber" />
                <StatCard icon={<Heart />} label="Favoritos" value={favorites.length.toString()} detail="Lista pessoal" color="rose" />
              </section>

              <div className="section-head">
                <div><h2>Oportunidades recentes</h2><p>{filtered.length} imóveis registrados nesta sessão</p></div>
                <button className="text-button" onClick={() => setActivePage('Resultados')}>Ver todos <ChevronDown size={15} /></button>
              </div>
            </>
          )}

          {(activePage === 'Busca' || activePage === 'Resultados') && (
            <>
            <section className="filters">
              <label>Cidade
                <select value={city} onChange={(event) => setCity(event.target.value)}>
                  <option value="">Todas as cidades</option>
                  {['Piracaia', 'Bom Jesus dos Perdões', 'Atibaia', 'Nazaré Paulista', 'Joanópolis', 'Bragança Paulista', ...cityOptions].filter((option, index, all) => all.indexOf(option) === index).map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label>Custo mensal
                <select value={maxMonthly} onChange={(event) => setMaxMonthly(Number(event.target.value))}>
                  <option value={1000}>Até R$ 1.000</option>
                  <option value={1100}>Até R$ 1.100</option>
                  <option value={5000}>Todos os valores</option>
                </select>
              </label>
              <label>Quartos
                <select value={minRooms} onChange={(event) => setMinRooms(Number(event.target.value))}>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}
                </select>
              </label>
              <label>Ordenar por
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="monthly">Menor custo mensal</option>
                  <option value="highest">Maior custo mensal</option>
                  <option value="distance">Mais próximo</option>
                  <option value="rooms">Mais quartos</option>
                  <option value="recent">Mais recente</option>
                </select>
              </label>
              <button className="clear-button" onClick={() => { setCity(''); setMaxMonthly(5000); setMinRooms(1); setSearch('') }}>Limpar filtros</button>
            </section>
            <div className="real-search-actions">
              <button className="primary-button" onClick={executeRealSearch} disabled={searchLoading}>
                <Search size={16} /> {searchLoading ? 'Consultando fontes...' : 'Pesquisar imóveis reais'}
              </button>
              <span>{realProperties.length} anúncio{realProperties.length === 1 ? '' : 's'} real{realProperties.length === 1 ? '' : 'is'} nesta pesquisa</span>
            </div>
            {searchError && <div className="search-error"><strong>Falha da busca externa</strong><p>{searchError}</p></div>}
            {searchPerformed && (
              <details className="search-diagnostics" open>
                <summary>Diagnóstico da busca</summary>
                {searchDiagnostics.length === 0 ? (
                  <p>Nenhuma fonte foi consultada. Verifique a configuração do backend.</p>
                ) : (
                  <div className="diagnostic-list">
                    {searchDiagnostics.map((diagnostic) => (
                      <div className="diagnostic-row" key={diagnostic.source}>
                        <span className={`diagnostic-status ${diagnostic.status}`}>{diagnostic.status === 'responded' ? 'Respondeu' : 'Indisponível'}</span>
                        <strong>{diagnostic.source}</strong>
                        <span>{diagnostic.count} anúncios</span>
                        <span>{diagnostic.elapsedMs} ms</span>
                        {diagnostic.error && <small>{diagnostic.error}</small>}
                        <a href={diagnostic.searchUrl} target="_blank" rel="noreferrer">Pesquisa externa <ExternalLink size={12} /></a>
                      </div>
                    ))}
                  </div>
                )}
              </details>
            )}
            </>
          )}

          {(activePage === 'Resultados' || activePage === 'Favoritos') && (
            <div className="export-toolbar">
              <div>
                <strong>{activePage === 'Favoritos' ? favorites.length : filtered.length}</strong>
                <span> {activePage === 'Favoritos' ? 'favoritos disponíveis' : 'imóveis encontrados'}</span>
                {selectedExportIds.length > 0 && <b>{selectedExportIds.length} selecionados</b>}
              </div>
              <button className="primary-button" onClick={() => setShowExport(true)} disabled={(activePage === 'Favoritos' ? favorites.length : filtered.length) === 0}>
                <Download size={16} /> Exportar imóveis
              </button>
            </div>
          )}

          {activePage === 'Minhas exportações' && (
            <section className="export-history">
              {exportHistory.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><FileText size={29} /></div>
                  <h3>Nenhuma exportação ainda</h3>
                  <p>Os arquivos gerados serão registrados aqui nesta sessão.</p>
                </div>
              ) : exportHistory.map((item) => (
                <article className="history-row" key={item.id}>
                  <div className="history-icon"><FileText size={18} /></div>
                  <div className="history-main"><strong>{item.name}</strong><span>{item.model} · {item.format}</span></div>
                  <div className="history-meta"><strong>{item.count}</strong><span>imóveis</span></div>
                  <time>{item.date}</time>
                </article>
              ))}
            </section>
          )}

          {activePage === 'Perfil' && (
            <section className="profile-page">
              <div className="profile-card">
                <div className="avatar profile-avatar">{user?.email?.slice(0, 2).toUpperCase() || 'KA'}</div>
                <div>
                  <span className="eyebrow">PERFIL</span>
                  <h2>{user?.user_metadata?.full_name || user?.email || 'Usuário local'}</h2>
                  <p>{user?.email || 'Configure o Supabase para ativar a conta.'}</p>
                </div>
                {user ? (
                  <button className="outline-button" onClick={signOut}>Sair</button>
                ) : (
                  <button className="primary-button" onClick={() => setShowAuth(true)}><LogIn size={16} /> Entrar ou cadastrar</button>
                )}
              </div>
            </section>
          )}

          {activePage === 'Comparador' && (
            <section className="comparator-page">
              {compareIds.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon"><Building2 size={29} /></div>
                  <h3>Selecione imóveis para comparar</h3>
                  <p>Use o botão Comparar nos cards dos resultados ou favoritos.</p>
                  <button className="primary-button" onClick={() => setActivePage('Resultados')}>Ir para resultados</button>
                </div>
              ) : (
                <div className="comparison-table">
                  <table>
                    <thead><tr><th>Característica</th>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <th key={property.id}>{property.title}<button onClick={() => setCompareIds((current) => current.filter((id) => id !== property.id))}><X size={14} /></button></th>)}</tr></thead>
                    <tbody>
                      <tr><td>Cidade</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{property.city}</td>)}</tr>
                      <tr><td>Bairro</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{property.neighborhood}</td>)}</tr>
                      <tr><td>Aluguel</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{money(property.rent)}</td>)}</tr>
                      <tr><td>Custo mensal</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{money(monthlyCost(property))}</td>)}</tr>
                      <tr><td>Caução</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{money(property.deposit)}</td>)}</tr>
                      <tr><td>Quartos</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{property.rooms}</td>)}</tr>
                      <tr><td>Banheiros</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{property.bathrooms}</td>)}</tr>
                      <tr><td>Garagem</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{property.parking}</td>)}</tr>
                      <tr><td>Fonte</td>{properties.filter((property) => compareIds.includes(property.id)).map((property) => <td key={property.id}>{property.sourceUrl ? <a href={property.sourceUrl} target="_blank" rel="noreferrer">Abrir anúncio</a> : 'Não informado'}</td>)}</tr>
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activePage === 'Alertas' && (
            <section className="alerts-page">
              <div className="alerts-toolbar">
                <div><h2>Alertas de busca</h2><p>{alerts.length} alerta{alerts.length === 1 ? '' : 's'} configurado{alerts.length === 1 ? '' : 's'}</p></div>
                <button className="primary-button" onClick={() => {
                  const next = [{ id: Date.now(), title: 'Novos imóveis em Piracaia', city: 'Piracaia', maxRent: 1000 }, ...alerts]
                  setAlerts(next)
                  localStorage.setItem(ALERTS_KEY, JSON.stringify(next))
                }}><Plus size={16} /> Novo alerta</button>
              </div>
              {alerts.length === 0 ? (
                <div className="empty-state"><div className="empty-icon"><Bell size={29} /></div><h3>Nenhum alerta configurado</h3><p>Crie um alerta para acompanhar novas oportunidades.</p></div>
              ) : alerts.map((alert) => (
                <article className="history-row" key={alert.id}>
                  <div className="history-icon"><Bell size={18} /></div>
                  <div className="history-main"><strong>{alert.title}</strong><span>{alert.city} · aluguel até R$ {alert.maxRent}</span></div>
                  <div />
                  <button className="outline-button" onClick={() => {
                    const next = alerts.filter((item) => item.id !== alert.id)
                    setAlerts(next)
                    localStorage.setItem(ALERTS_KEY, JSON.stringify(next))
                  }}><Trash2 size={15} /> Remover</button>
                </article>
              ))}
            </section>
          )}

          {activePage === 'Mapa' ? (
            <section className="map-placeholder">
              <div className="map-grid" />
              <div className="empty-map">
                <MapPin size={28} />
                <h3>Mapa aguardando imóveis</h3>
                <p>Adicione um anúncio com localização para visualizar o ponto no mapa.</p>
                <button className="primary-button" onClick={() => setShowAdd(true)}><Plus size={17} /> Adicionar imóvel</button>
              </div>
            </section>
          ) : !['Minhas exportações', 'Perfil', 'Comparador', 'Alertas'].includes(activePage) ? (
            <section className="properties-grid">
              {visibleProperties.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  favorite={favorites.includes(property.id)}
                  onFavorite={() => setFavorites((current) => {
                    const isFavorite = !current.includes(property.id)
                    if (user) void saveFavoriteToSupabase(user.id, property.id, isFavorite)
                    return isFavorite ? [...current, property.id] : current.filter((id) => id !== property.id)
                  })}
                  onOpen={() => setSelectedProperty(property)}
                  exportSelected={selectedExportIds.includes(property.id)}
                  onExportSelect={() => setSelectedExportIds((current) => current.includes(property.id) ? current.filter((id) => id !== property.id) : [...current, property.id])}
                  compareSelected={compareIds.includes(property.id)}
                  onCompare={() => setCompareIds((current) => current.includes(property.id)
                    ? current.filter((id) => id !== property.id)
                    : current.length < 5 ? [...current, property.id] : current)}
                />
              ))}
              {filtered.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><Building2 size={29} /></div>
                  <h3>{searchPerformed ? 'Nenhum anúncio real encontrado' : 'Nenhum imóvel registrado'}</h3>
                  <p>{searchPerformed
                    ? 'A pesquisa não encontrou resultados nas fontes consultadas. Confira o diagnóstico ou use uma pesquisa externa abaixo.'
                    : 'Adicione um anúncio real ou cadastre um link encontrado externamente. Não exibiremos dados inventados.'}</p>
                  <button className="primary-button" onClick={() => setShowAdd(true)}><Plus size={17} /> Registrar imóvel real</button>
                  <div className="source-links">
                    {[
                      ['OLX', `https://www.olx.com.br/imoveis/aluguel/estado-sp?q=${encodeURIComponent(city || 'Piracaia')}`],
                      ['Viva Real', `https://www.vivareal.com.br/aluguel/sp/${encodeURIComponent((city || 'Piracaia').toLowerCase())}/`],
                      ['ZAP', `https://www.zapimoveis.com.br/aluguel/sp+${encodeURIComponent((city || 'Piracaia').toLowerCase())}/`],
                      ['QuintoAndar', `https://www.quintoandar.com.br/alugar/imovel/${encodeURIComponent((city || 'Piracaia').toLowerCase())}-sp-brasil`],
                      ['Imovelweb', `https://www.imovelweb.com.br/imoveis-aluguel-${encodeURIComponent((city || 'Piracaia').toLowerCase())}-sp.html`],
                    ].map(([source, link]) => (
                      <a key={source} href={link} target="_blank" rel="noreferrer">
                        {source} <ExternalLink size={13} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </section>
          ) : null}
        </div>
      </main>

      {showAdd && <AddPropertyModal onClose={() => setShowAdd(false)} onSave={(property) => { saveProperties([property, ...properties]); setShowAdd(false) }} />}
      {selectedProperty && <PropertyModal property={selectedProperty} onClose={() => setSelectedProperty(null)} onDelete={() => { saveProperties(properties.filter((p) => p.id !== selectedProperty.id)); setSelectedProperty(null) }} />}
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
      {showExport && (
        <ExportModal
          properties={properties}
          filteredProperties={activePage === 'Favoritos' ? visibleProperties : filtered}
          favoriteIds={favorites}
          selectedIds={selectedExportIds}
          filters={`Cidade: ${city || 'Todas'} · Custo máximo: ${maxMonthly >= 5000 ? 'Sem limite' : money(maxMonthly)} · Mínimo de quartos: ${minRooms}`}
          onClose={() => setShowExport(false)}
          onComplete={(item) => {
            const next = [item, ...exportHistory]
            setExportHistory(next)
            localStorage.setItem(EXPORT_HISTORY_KEY, JSON.stringify(next))
            if (user) void saveExportHistoryToSupabase({
              userId: user.id,
              fileName: item.name,
              format: item.format,
              propertyCount: item.count,
              modelName: item.model,
              filters: { cidade: city || 'Todas', custo_maximo: maxMonthly >= 5000 ? 'Sem limite' : String(maxMonthly), quartos_minimos: String(minRooms) },
              fields: [],
            })
            setShowExport(false)
          }}
        />
      )}
    </div>
  )
}

function ExportModal({ properties, filteredProperties, favoriteIds, selectedIds, filters, onClose, onComplete }: {
  properties: Property[]
  filteredProperties: Property[]
  favoriteIds: number[]
  selectedIds: number[]
  filters: string
  onClose: () => void
  onComplete: (item: ExportHistory) => void
}) {
  const [scope, setScope] = useState(selectedIds.length ? 'selected' : 'filtered')
  const [format, setFormat] = useState('xlsx')
  const [modelName, setModelName] = useState('Lista completa de imóveis')
  const [fields, setFields] = useState<ExportField[]>(exportFields.slice(0, 12))
  const [savedModels, setSavedModels] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(EXPORT_MODELS_KEY) || '["Lista completa de imóveis","Imóveis dentro do orçamento","Favoritos"]')
    } catch {
      return ['Lista completa de imóveis', 'Imóveis dentro do orçamento', 'Favoritos']
    }
  })

  const scopeProperties = useMemo(() => {
    if (scope === 'all') return properties
    if (scope === 'selected') return properties.filter((property) => selectedIds.includes(property.id))
    if (scope === 'favorites') return properties.filter((property) => favoriteIds.includes(property.id))
    if (scope === 'city') return filteredProperties
    if (scope === 'budget') return properties.filter((property) => { const cost = monthlyCost(property); return cost !== null && cost <= 1000 })
    if (scope === 'entry') return properties.filter((property) => {
      if (property.rent === null || property.iptu === null) return false
      return (property.deposit ?? 0) + property.rent + property.iptu <= 5000
    })
    return filteredProperties
  }, [scope, properties, filteredProperties, favoriteIds, selectedIds])

  const toggleField = (field: ExportField) => {
    setFields((current) => current.some((item) => item.key === field.key)
      ? current.filter((item) => item.key !== field.key)
      : [...current, field])
  }

  const moveField = (index: number, direction: -1 | 1) => {
    setFields((current) => {
      const nextIndex = index + direction
      if (nextIndex < 0 || nextIndex >= current.length) return current
      const copy = [...current]
      ;[copy[index], copy[nextIndex]] = [copy[nextIndex], copy[index]]
      return copy
    })
  }

  const saveModel = () => {
    const name = modelName.trim()
    if (!name) return
    const next = [...savedModels.filter((item) => item !== name), name]
    setSavedModels(next)
    localStorage.setItem(EXPORT_MODELS_KEY, JSON.stringify(next))
  }

  const generate = async () => {
    if (!scopeProperties.length || !fields.length) return
    const stamp = new Date().toISOString().slice(0, 10)
    const filenameBase = `moradia-finder-${stamp}`
    const extension = format === 'excel' ? 'xlsx' : format
    const filename = `${filenameBase}.${extension}`

    if (format === 'csv') exportCsv(scopeProperties, fields, filename)
    if (format === 'json') exportJson(scopeProperties, fields, filename)
    if (format === 'excel') await exportExcel(scopeProperties, fields, filename)
    if (format === 'pdf') exportPdf(scopeProperties, fields, filename, filters)

    onComplete({
      id: Date.now(),
      name: filename,
      format: format === 'excel' ? 'Excel (.xlsx)' : format === 'pdf' ? 'PDF' : format === 'json' ? 'JSON' : 'CSV',
      count: scopeProperties.length,
      date: new Date().toLocaleString('pt-BR'),
      model: modelName,
    })
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal export-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div><span className="eyebrow">EXPORTAÇÃO DE DADOS</span><h2>Exportar imóveis</h2></div>
          <button className="icon-button" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="export-layout">
          <section className="export-options">
            <label>Registros
              <select value={scope} onChange={(event) => setScope(event.target.value)}>
                <option value="filtered">Resultados filtrados</option>
                <option value="selected" disabled={!selectedIds.length}>Somente selecionados</option>
                <option value="favorites">Favoritos</option>
                <option value="city">Imóveis filtrados por cidade</option>
                <option value="budget">Dentro do orçamento</option>
                <option value="entry">Entrada até R$ 5.000</option>
                <option value="all">Todos os imóveis</option>
              </select>
            </label>
            <label>Formato
              <select value={format} onChange={(event) => setFormat(event.target.value)}>
                <option value="xlsx">Excel (.xlsx)</option>
                <option value="pdf">PDF</option>
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </select>
            </label>
            <label>Modelo
              <div className="model-row">
                <select value={modelName} onChange={(event) => setModelName(event.target.value)}>
                  {savedModels.map((model) => <option key={model}>{model}</option>)}
                  <option value="Modelo personalizado">Modelo personalizado</option>
                </select>
                <button type="button" className="outline-button" onClick={saveModel}>Salvar modelo</button>
              </div>
            </label>
          </section>

          <section className="field-selector">
            <div className="field-column">
              <h3>Campos disponíveis</h3>
              <div className="field-list">
                {exportFields.map((field) => (
                  <label key={field.key} className={fields.some((item) => item.key === field.key) ? 'checked' : ''}>
                    <input type="checkbox" checked={fields.some((item) => item.key === field.key)} onChange={() => toggleField(field)} />
                    {field.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="field-column">
              <h3>Colunas selecionadas</h3>
              <div className="field-list selected-fields">
                {fields.map((field, index) => (
                  <div key={field.key}>
                    <GripVertical size={15} />
                    <span>{field.label}</span>
                    <button type="button" onClick={() => moveField(index, -1)} disabled={index === 0}>↑</button>
                    <button type="button" onClick={() => moveField(index, 1)} disabled={index === fields.length - 1}>↓</button>
                  </div>
                ))}
                {!fields.length && <p>Nenhum campo selecionado.</p>}
              </div>
            </div>
          </section>

          <section className="export-preview">
            <div className="preview-head"><div><span>Prévia</span><strong>{scopeProperties.length} imóvel{scopeProperties.length === 1 ? '' : 'eis'} selecionado{scopeProperties.length === 1 ? '' : 's'}</strong></div><span>{fields.length} campos</span></div>
            {scopeProperties.length ? (
              <div className="preview-table">
                <table>
                  <thead><tr>{fields.slice(0, 6).map((field) => <th key={field.key}>{field.label}</th>)}</tr></thead>
                  <tbody>{scopeProperties.slice(0, 4).map((property) => <tr key={property.id}>{fields.slice(0, 6).map((field) => <td key={field.key}>{field.getValue(property)}</td>)}</tr>)}</tbody>
                </table>
              </div>
            ) : <p className="preview-empty">Nenhum imóvel corresponde a esta seleção.</p>}
          </section>
        </div>
        <div className="modal-actions export-actions">
          <button type="button" className="outline-button" onClick={onClose}>Cancelar</button>
          <button type="button" className="primary-button" onClick={generate} disabled={!scopeProperties.length || !fields.length}><Download size={16} /> Gerar e baixar</button>
        </div>
      </div>
    </div>
  )
}

function AuthModal({ onClose }: { onClose: () => void }) {
  const { signIn, signUp, resetPassword } = useAuth()
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    const result = mode === 'signup'
      ? await signUp(email, password, fullName)
      : mode === 'reset'
        ? await resetPassword(email)
        : await signIn(email, password)
    setLoading(false)
    if (result.error) setError(result.error)
    else if (mode === 'reset') setMessage('Confira seu e-mail para redefinir a senha.')
    else if (mode === 'signup') setMessage('Cadastro realizado. Confirme o e-mail, se solicitado.')
    else onClose()
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal auth-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div><span className="eyebrow">CONTA MORADIA FINDER</span><h2>{mode === 'signup' ? 'Criar conta' : mode === 'reset' ? 'Recuperar senha' : 'Entrar'}</h2></div>
          <button className="icon-button" onClick={onClose}><X size={20} /></button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          {mode === 'signup' && <label>Nome completo<input required value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>}
          <label>E-mail<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          {mode !== 'reset' && <label>Senha<input required type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
          {error && <p className="auth-error">{error}</p>}
          {message && <p className="auth-message">{message}</p>}
          <button className="primary-button" type="submit" disabled={loading}>
            {loading ? 'Processando...' : mode === 'signup' ? 'Cadastrar' : mode === 'reset' ? 'Enviar recuperação' : 'Entrar'}
          </button>
          <div className="auth-links">
            {mode !== 'login' && <button type="button" onClick={() => { setMode('login'); setError(''); setMessage('') }}>Entrar</button>}
            {mode !== 'signup' && <button type="button" onClick={() => { setMode('signup'); setError(''); setMessage('') }}>Criar conta</button>}
            {mode !== 'reset' && <button type="button" onClick={() => { setMode('reset'); setError(''); setMessage('') }}>Esqueci minha senha</button>}
          </div>
        </form>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, detail, color }: { icon: React.ReactNode, label: string, value: string, detail: string, color: string }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${color}`}>{icon}</div>
      <div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
    </article>
  )
}

function PropertyCard({ property, favorite, onFavorite, onOpen, exportSelected, onExportSelect, compareSelected, onCompare }: { property: Property, favorite: boolean, onFavorite: () => void, onOpen: () => void, exportSelected?: boolean, onExportSelect?: () => void, compareSelected?: boolean, onCompare?: () => void }) {
  const status = budgetClass(property)
  const cost = monthlyCost(property)
  return (
    <article className="property-card">
      {onExportSelect && (
        <label className="export-select" title="Selecionar imóvel">
          <input type="checkbox" checked={exportSelected} onChange={onExportSelect} />
        </label>
      )}
      <button className="card-image" onClick={onOpen} aria-label={`Abrir ${property.title}`}>
        {property.image ? <img src={property.image} alt={property.title} /> : <div className="image-placeholder"><House size={32} /><span>Foto não informada</span></div>}
        <span className={`status-badge ${status.className}`}>{status.label}</span>
        <button className={`favorite-button ${favorite ? 'favorite' : ''}`} onClick={(event) => { event.stopPropagation(); onFavorite() }} aria-label="Favoritar">
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      </button>
      <div className="property-body">
        <button className="property-title" onClick={onOpen}>{property.title}</button>
        <p className="property-location"><MapPin size={14} /> {property.neighborhood}, {property.city}</p>
        <div className="price-row"><strong>{money(property.rent)}</strong><span>/ mês</span></div>
        <div className="features">
          <span><BedDouble size={15} /> {property.rooms} quarto{property.rooms !== 1 ? 's' : ''}</span>
          <span><Bath size={15} /> {property.bathrooms}</span>
          <span><CarFront size={15} /> {property.parking}</span>
        </div>
        <div className="card-footer">
          <div><small>Custo mensal</small><strong>{money(cost)}</strong></div>
          <span className="source"><Clock3 size={12} /> {property.source}</span>
        </div>
        {onCompare && (
          <button className={`compare-card-button ${compareSelected ? 'selected' : ''}`} onClick={onCompare}>
            {compareSelected ? 'Remover da comparação' : 'Adicionar à comparação'}
          </button>
        )}
      </div>
    </article>
  )
}

function AddPropertyModal({ onClose, onSave }: { onClose: () => void, onSave: (property: Property) => void }) {
  const [form, setForm] = useState({
    title: '', city: 'Piracaia', neighborhood: '', type: 'Casa', rent: '', iptu: '', condo: '',
    rooms: '1', bathrooms: '1', parking: '0', distance: '', source: '', sourceUrl: '',
    deposit: '', firstRent: '', pets: false, ownerDirect: false, description: '', image: '',
  })
  const set = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }))
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    onSave({
      id: Date.now(),
      title: form.title,
      city: form.city,
      neighborhood: form.neighborhood || 'Não informado',
      type: form.type,
      rent: form.rent === '' ? null : Number(form.rent),
      iptu: form.iptu === '' ? null : Number(form.iptu),
      condo: form.condo === '' ? null : Number(form.condo),
      rooms: Number(form.rooms),
      bathrooms: Number(form.bathrooms),
      parking: Number(form.parking),
      distance: Number(form.distance) || 0,
      source: form.source || 'Origem não informada',
      sourceUrl: form.sourceUrl,
      verifiedAt: new Date().toLocaleDateString('pt-BR'),
      image: form.image || undefined,
      deposit: form.deposit === '' ? null : Number(form.deposit),
      firstRent: form.firstRent === '' ? null : Number(form.firstRent),
      pets: form.pets,
      ownerDirect: form.ownerDirect,
      description: form.description,
    })
  }
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal add-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-head"><div><span className="eyebrow">CADASTRO MANUAL</span><h2>Registrar imóvel real</h2></div><button className="icon-button" onClick={onClose}><X size={20} /></button></div>
        <form onSubmit={submit}>
          <div className="form-grid">
            <label className="full">Título do anúncio<input required value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Ex.: Casa com 1 quarto" /></label>
            <label>Cidade<select value={form.city} onChange={(e) => set('city', e.target.value)}>{['Piracaia', 'Bom Jesus dos Perdões', 'Atibaia', 'Nazaré Paulista', 'Joanópolis', 'Bragança Paulista'].map((city) => <option key={city}>{city}</option>)}</select></label>
            <label>Bairro<input value={form.neighborhood} onChange={(e) => set('neighborhood', e.target.value)} placeholder="Bairro" /></label>
            <label>Tipo<select value={form.type} onChange={(e) => set('type', e.target.value)}>{['Casa', 'Apartamento', 'Kitnet', 'Edícula', 'Sobrado', 'Quarto'].map((type) => <option key={type}>{type}</option>)}</select></label>
            <label>Aluguel mensal (R$)<input required type="number" min="0" value={form.rent} onChange={(e) => set('rent', e.target.value)} /></label>
            <label>IPTU mensal (R$)<input type="number" min="0" value={form.iptu} onChange={(e) => set('iptu', e.target.value)} placeholder="Não informado" /></label>
            <label>Condomínio (R$)<input type="number" min="0" value={form.condo} onChange={(e) => set('condo', e.target.value)} placeholder="Não informado" /></label>
            <label>Caução (R$)<input type="number" min="0" value={form.deposit} onChange={(e) => set('deposit', e.target.value)} placeholder="Não informado" /></label>
            <label>Quartos<input type="number" min="0" value={form.rooms} onChange={(e) => set('rooms', e.target.value)} /></label>
            <label>Banheiros<input type="number" min="0" value={form.bathrooms} onChange={(e) => set('bathrooms', e.target.value)} /></label>
            <label>Vagas<input type="number" min="0" value={form.parking} onChange={(e) => set('parking', e.target.value)} /></label>
            <label>Distância de Piracaia (km)<input type="number" min="0" value={form.distance} onChange={(e) => set('distance', e.target.value)} /></label>
            <label>Fonte<input value={form.source} onChange={(e) => set('source', e.target.value)} placeholder="OLX, imobiliária..." /></label>
            <label>Link do anúncio<input type="url" value={form.sourceUrl} onChange={(e) => set('sourceUrl', e.target.value)} placeholder="https://" /></label>
            <label>URL da foto<input type="url" value={form.image} onChange={(e) => set('image', e.target.value)} placeholder="URL pública" /></label>
            <label className="full">Descrição<textarea value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Cole apenas dados publicados no anúncio" /></label>
          </div>
          <div className="checks">
            <label><input type="checkbox" checked={form.ownerDirect} onChange={(e) => set('ownerDirect', e.target.checked)} /> Direto com proprietário</label>
            <label><input type="checkbox" checked={form.pets} onChange={(e) => set('pets', e.target.checked)} /> Aceita animais</label>
          </div>
          <div className="modal-actions"><button type="button" className="outline-button" onClick={onClose}>Cancelar</button><button type="submit" className="primary-button">Salvar imóvel</button></div>
        </form>
      </div>
    </div>
  )
}

function PropertyModal({ property, onClose, onDelete }: { property: Property, onClose: () => void, onDelete: () => void }) {
  const status = budgetClass(property)
  const cost = monthlyCost(property)
  const entry = property.rent !== null && property.iptu !== null
    ? (property.deposit ?? 0) + (property.firstRent ?? property.rent) + property.iptu
    : null
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal detail-modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <div className="detail-image">
          {property.image ? <img src={property.image} alt={property.title} /> : <div className="image-placeholder"><House size={38} /><span>Foto não informada</span></div>}
          <button className="icon-button close-image" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="detail-content">
          <span className={`status-badge ${status.className}`}>{status.label}</span>
          <h2>{property.title}</h2>
          <p className="property-location"><MapPin size={15} /> {property.neighborhood}, {property.city} · {property.distance} km de Piracaia</p>
          <div className="detail-stats">
            <div><BedDouble /><span>{property.rooms} quartos</span></div>
            <div><Bath /><span>{property.bathrooms} banheiros</span></div>
            <div><CarFront /><span>{property.parking} vagas</span></div>
          </div>
          <div className="cost-grid">
            <div><span>Custo mensal</span><strong>{money(cost)}</strong></div>
            <div><span>Entrada estimada</span><strong>{money(entry)}</strong></div>
            <div><span>Caução</span><strong>{property.deposit ? money(property.deposit) : 'Não informado'}</strong></div>
          </div>
          <p className="verification"><CalendarDays size={14} /> Última verificação: {property.verifiedAt}</p>
          {property.description && <p className="description">{property.description}</p>}
          <div className="detail-actions">
            {property.sourceUrl && <a className="primary-button" href={property.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Abrir anúncio</a>}
            <button className="outline-button" onClick={onDelete}><Trash2 size={16} /> Remover registro</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
