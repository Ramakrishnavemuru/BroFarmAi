import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Eye, LayoutGrid, Search, SlidersHorizontal, Sparkles, Star, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/button'
import { categories, tools, type FarmTool, type ToolCategory } from '../lib/tools'

const FAVORITES_KEY = 'brofarmai-favorite-tools'
const RECENT_KEY = 'brofarmai-recent-tools'

function savedIds(key: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(value) ? value.filter(item => typeof item === 'string') : []
  } catch {
    return []
  }
}

function ToolCard({ tool, favorite, onFavorite, onOpen, onPreview }: {
  tool: FarmTool
  favorite: boolean
  onFavorite: () => void
  onOpen: () => void
  onPreview: () => void
}) {
  const Icon = tool.icon
  return <article className="bf-tool-card">
    <div className="bf-tool-media">
      <button type="button" className="bf-tool-media-trigger" onClick={onPreview} aria-label={'Preview ' + tool.label} aria-haspopup="dialog" aria-controls="bf-tool-preview">
        <img src={tool.image} alt="" loading="lazy" decoding="async"/>
        <span className="bf-tool-image-shade" aria-hidden="true"/>
        <span className="bf-tool-preview-hint"><Eye size={15}/> Quick view</span>
      </button>
      <span className="bf-tool-icon" aria-hidden="true"><Icon size={22}/></span>
      <button
        type="button"
        className={'bf-favorite ' + (favorite ? 'is-favorite' : '')}
        onClick={onFavorite}
        aria-label={(favorite ? 'Remove ' : 'Add ') + tool.label + (favorite ? ' from favorites' : ' to favorites')}
        aria-pressed={favorite}
      ><Star size={18} fill={favorite ? 'currentColor' : 'none'}/></button>
    </div>
    <Link to={tool.href} onClick={onOpen} className="bf-tool-link">
      <span className="bf-tool-category">{tool.category}</span>
      <h3>{tool.label}</h3>
      <p>{tool.detail}</p>
      <span className="bf-tool-open">Open tool <ArrowUpRight size={15}/></span>
    </Link>
  </article>
}

function ToolPreview({ tool, favorite, onFavorite, onOpen, onClose }: {
  tool: FarmTool | null
  favorite: boolean
  onFavorite: () => void
  onOpen: () => void
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (tool && !dialog.open) dialog.showModal()
    if (!tool && dialog.open) dialog.close()
  }, [tool])
  const Icon = tool?.icon
  return <dialog
    ref={dialogRef}
    id="bf-tool-preview"
    className="bf-tool-dialog"
    aria-label={tool ? tool.label + ' preview' : 'Tool preview'}
    onClose={onClose}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}
  >
    {tool && <>
      <div className="bf-tool-dialog-media"><img src={tool.image} alt={tool.imageAlt}/><button type="button" onClick={onClose} aria-label="Close preview"><X size={20}/></button></div>
      <div className="bf-tool-dialog-content">
        <span className="bf-tool-category">{tool.category}</span>
        <div className="bf-tool-dialog-heading">{Icon && <span className="bf-tool-icon"><Icon size={23}/></span>}<h2>{tool.label}</h2></div>
        <p>{tool.detail}</p>
        <div className="bf-tool-dialog-actions">
          <Button asChild><Link to={tool.href} onClick={onOpen}>Open tool <ArrowUpRight size={16}/></Link></Button>
          <Button variant="secondary" onClick={onFavorite} aria-pressed={favorite}><Star size={16} fill={favorite ? 'currentColor' : 'none'}/>{favorite ? 'Saved' : 'Save tool'}</Button>
        </div>
      </div>
    </>}
  </dialog>
}

export default function Dashboard() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const [category, setCategory] = useState<ToolCategory | 'All'>('All')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [favorites, setFavorites] = useState<string[]>(() => savedIds(FAVORITES_KEY))
  const [recent, setRecent] = useState<string[]>(() => savedIds(RECENT_KEY))
  const [preview, setPreview] = useState<FarmTool | null>(null)

  const filtered = useMemo(() => tools.filter(tool => {
    const matchesQuery = (tool.label + ' ' + tool.detail + ' ' + tool.category).toLowerCase().includes(query.trim().toLowerCase())
    return matchesQuery && (category === 'All' || tool.category === category) && (!favoritesOnly || favorites.includes(tool.id))
  }), [category, favorites, favoritesOnly, query])
  const recentTools = recent.map(id => tools.find(tool => tool.id === id)).filter((tool): tool is FarmTool => Boolean(tool)).slice(0, 3)
  const spotlight = filtered[0] || tools[0]

  const toggleFavorite = (id: string) => setFavorites(current => {
    const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id]
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next))
    return next
  })
  const recordOpen = (id: string) => setRecent(current => {
    const next = [id, ...current.filter(item => item !== id)].slice(0, 5)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    return next
  })
  const clear = () => { setParams({}); setCategory('All'); setFavoritesOnly(false) }

  return <>
    <header className="bf-dashboard-hero">
      <div><span className="bf-badge"><Sparkles size={15}/> YOUR FARMING WORKSPACE</span><h1>{user ? 'Good to see you, ' + user.username + '.' : 'Your farm, all in one place.'}</h1><p>Explore visual tools for planning, field health, markets, and community. Preview a tool or open it to get started.</p><div className="bf-dashboard-stats"><span><strong>{tools.length}</strong> useful tools</span><span><strong>{favorites.length}</strong> saved favorites</span></div></div>
      <div className="bf-dashboard-art"><img key={spotlight.image} src={spotlight.image} alt=""/><button type="button" onClick={() => setPreview(spotlight)} aria-haspopup="dialog" aria-controls="bf-tool-preview"><Eye size={15}/> Preview {spotlight.label}</button></div>
    </header>
    {recentTools.length > 0 && <section className="bf-recent" aria-label="Recently opened tools"><div className="bf-recent-title"><span>Recently opened</span><ArrowRight size={16}/></div>{recentTools.map(tool => { const Icon = tool.icon; return <Link key={tool.id} to={tool.href} onClick={() => recordOpen(tool.id)}><Icon size={18}/>{tool.label}</Link> })}</section>}
    <section className="bf-explorer" aria-labelledby="explore-heading">
      <div className="bf-section-head"><div><span className="eyebrow">EXPLORE</span><h2 id="explore-heading">Find your next tool</h2><p>Choose a category, search by task, or view your saved tools.</p></div><span className="bf-result-count"><LayoutGrid size={17}/>{filtered.length} of {tools.length} tools</span></div>
      <div className="bf-explorer-controls"><div className="bf-search"><Search size={19}/><input aria-label="Search tools" value={query} onChange={event => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })} placeholder="Search tools, tasks, or categories"/>{query && <button type="button" onClick={() => setParams({})} aria-label="Clear search"><X size={17}/></button>}</div><button type="button" className={'bf-favorites-filter ' + (favoritesOnly ? 'selected' : '')} aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(!favoritesOnly)}><Star size={17} fill={favoritesOnly ? 'currentColor' : 'none'}/> Favorites</button></div>
      <div className="bf-category-tabs" role="group" aria-label="Filter tools by category"><SlidersHorizontal size={16}/>{(['All', ...categories] as const).map(item => <button key={item} type="button" className={category === item ? 'selected' : ''} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div>
      {filtered.length ? <div className="bf-tool-grid">{filtered.map(tool => <ToolCard key={tool.id} tool={tool} favorite={favorites.includes(tool.id)} onFavorite={() => toggleFavorite(tool.id)} onOpen={() => recordOpen(tool.id)} onPreview={() => setPreview(tool)}/>)}</div> : <div className="bf-empty"><Search size={29}/><h3>No tools match this view</h3><p>Try another search or category, or clear your filters.</p><button onClick={clear}>Clear filters <ArrowRight size={16}/></button></div>}
    </section>
    <ToolPreview tool={preview} favorite={preview ? favorites.includes(preview.id) : false} onFavorite={() => { if (preview) toggleFavorite(preview.id) }} onOpen={() => { if (preview) recordOpen(preview.id); setPreview(null) }} onClose={() => setPreview(null)}/>
  </>
}
