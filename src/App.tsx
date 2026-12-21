import { useMemo, useState } from 'react'
import {
  Bell, Building2, ChevronDown, Heart, House, LayoutDashboard, Map,
  MapPin, Menu, Plus, Search, Settings, SlidersHorizontal, Wallet,
  X, ExternalLink, BedDouble, Bath, CarFront, CalendarDays,
  CheckCircle2, Clock3, Trash2,
} from 'lucide-react'
import './App.css'

type Property = {
  id: number
  title: string
  city: string
  neighborhood: string
  type: string
  rent: number
  iptu: number
  condo: number
  rooms: number
  bathrooms: number
  parking: number
  distance: number
  source: string
  sourceUrl: string
  verifiedAt: string
  image?: string
  deposit?: number
  firstRent?: number
  pets?: boolean
  ownerDirect?: boolean
  description?: string
}

const STORAGE_KEY = 'moradia-finder-properties'

function readProperties(): Property[] {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value ? JSON.parse(value) : []
  } catch {
    return []
  }
}

const money = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value)

function monthlyCost(property: Property) {
  return property.rent + property.iptu + property.condo
}

function budgetClass(property: Property) {
  const cost = monthlyCost(property)
  if (cost <= 1000) return { label: 'Oportunidade', className: 'opportunity' }
  if (cost <= 1100) return { label: 'Próximo do orçamento', className: 'near' }
  return { label: 'Acima do orçamento', className: 'over' }
}

function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [properties, setProperties] = useState<Property[]>(readProperties)
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [favorites, setFavorites] = useState<number[]>([])
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('')
  const [maxMonthly, setMaxMonthly] = useState(1100)
  const [minRooms, setMinRooms] = useState(1)
  const [sort, setSort] = useState('monthly')

  const saveProperties = (next: Property[]) => {
    setProperties(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  const filtered = useMemo(() => {
    const list = properties.filter((property) => {
      const text = `${property.title} ${property.city} ${property.neighborhood}`.toLowerCase()
      return (!search || text.includes(search.toLowerCase()))
        && (!city || property.city === city)
        && monthlyCost(property) <= maxMonthly
        && property.rooms >= minRooms
    })
    return [...list].sort((a, b) => {
      if (sort === 'distance') return a.distance - b.distance
      if (sort === 'rooms') return b.rooms - a.rooms
      if (sort === 'recent') return b.id - a.id
      return monthlyCost(a) - monthlyCost(b)
    })
  }, [properties, search, city, maxMonthly, minRooms, sort])

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Busca', icon: Search },
    { label: 'Resultados', icon: Building2 },
    { label: 'Mapa', icon: Map },
    { label: 'Favoritos', icon: Heart },
    { label: 'Alertas', icon: Bell },
    { label: 'Configurações', icon: Settings },
  ]

  const cityOptions = [...new Set(properties.map((property) => property.city))]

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
        <div className="profile">
          <div className="avatar">KA</div>
          <div><strong>Kauã Augusto</strong><span>Plano pessoal</span></div>
          <ChevronDown size={16} />
        </div>
      </aside>

      {mobileNav && <button className="nav-backdrop" aria-label="Fechar menu" onClick={() => setMobileNav(false)} />}

      <main>
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMobileNav(true)} aria-label="Abrir menu"><Menu size={20} /></button>
          <div className="location"><MapPin size={17} /><span>Piracaia, SP</span></div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Notificações"><Bell size={19} /><i /></button>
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
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por cidade, bairro ou imóvel" />
                </div>
                <button className="select-button"><MapPin size={16} /> Piracaia e região <ChevronDown size={15} /></button>
                <button className="select-button"><Wallet size={16} /> Até R$ 1.000 <ChevronDown size={15} /></button>
                <button className="search-button" onClick={() => setActivePage('Resultados')}>Buscar imóveis</button>
              </section>

              <section className="stats-grid">
                <StatCard icon={<Building2 />} label="Imóveis encontrados" value={properties.length.toString()} detail="Nenhum dado fictício" color="blue" />
                <StatCard icon={<CheckCircle2 />} label="Dentro do orçamento" value={properties.filter((p) => monthlyCost(p) <= 1000).length.toString()} detail="Custo mensal até R$ 1.000" color="green" />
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
            <section className="filters">
              <label>Cidade
                <select value={city} onChange={(event) => setCity(event.target.value)}>
                  <option value="">Todas as cidades</option>
                  {cityOptions.map((option) => <option key={option}>{option}</option>)}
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
                  <option value="distance">Mais próximo</option>
                  <option value="rooms">Mais quartos</option>
                  <option value="recent">Mais recente</option>
                </select>
              </label>
              <button className="clear-button" onClick={() => { setCity(''); setMaxMonthly(5000); setMinRooms(1); setSearch('') }}>Limpar filtros</button>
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
          ) : (
            <section className="properties-grid">
              {filtered.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  favorite={favorites.includes(property.id)}
                  onFavorite={() => setFavorites((current) => current.includes(property.id) ? current.filter((id) => id !== property.id) : [...current, property.id])}
                  onOpen={() => setSelectedProperty(property)}
                />
              ))}
              {filtered.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><Building2 size={29} /></div>
                  <h3>Nenhum imóvel registrado</h3>
                  <p>Adicione um anúncio real ou cadastre um link encontrado externamente. Não exibiremos dados inventados.</p>
                  <button className="primary-button" onClick={() => setShowAdd(true)}><Plus size={17} /> Registrar imóvel real</button>
                  <div className="source-links">
                    {['OLX', 'Viva Real', 'ZAP', 'QuintoAndar', 'Imovelweb'].map((source) => (
                      <a key={source} href={`https://www.google.com/search?q=${encodeURIComponent(`${source} aluguel Piracaia SP`)}`} target="_blank" rel="noreferrer">
                        {source} <ExternalLink size={13} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {showAdd && <AddPropertyModal onClose={() => setShowAdd(false)} onSave={(property) => { saveProperties([property, ...properties]); setShowAdd(false) }} />}
      {selectedProperty && <PropertyModal property={selectedProperty} onClose={() => setSelectedProperty(null)} onDelete={() => { saveProperties(properties.filter((p) => p.id !== selectedProperty.id)); setSelectedProperty(null) }} />}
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

function PropertyCard({ property, favorite, onFavorite, onOpen }: { property: Property, favorite: boolean, onFavorite: () => void, onOpen: () => void }) {
  const status = budgetClass(property)
  return (
    <article className="property-card">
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
          <div><small>Custo mensal</small><strong>{money(monthlyCost(property))}</strong></div>
          <span className="source"><Clock3 size={12} /> {property.source}</span>
        </div>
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
      rent: Number(form.rent) || 0,
      iptu: Number(form.iptu) || 0,
      condo: Number(form.condo) || 0,
      rooms: Number(form.rooms),
      bathrooms: Number(form.bathrooms),
      parking: Number(form.parking),
      distance: Number(form.distance) || 0,
      source: form.source || 'Origem não informada',
      sourceUrl: form.sourceUrl,
      verifiedAt: new Date().toLocaleDateString('pt-BR'),
      image: form.image || undefined,
      deposit: form.deposit ? Number(form.deposit) : undefined,
      firstRent: form.firstRent ? Number(form.firstRent) : undefined,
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
  const entry = (property.deposit || 0) + (property.firstRent || property.rent) + property.iptu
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
