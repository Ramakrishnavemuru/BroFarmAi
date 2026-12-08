import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, ArrowUpRight, CloudSun, Microscope, Search, Sparkles, Sprout } from 'lucide-react'
import { Button } from '../components/ui/button'
import { tools } from '../lib/tools'

const highlights = [
  { id: 'crop-planning', kicker: 'PLAN THE SEASON', headline: 'Turn your next season into a clear plan.', body: 'Work through crop selection, growing conditions, and the steps ahead.', icon: Sprout },
  { id: 'weather', kicker: 'READ THE CONDITIONS', headline: 'Know the forecast before heading out.', body: 'Look up current weather and the coming days for your city.', icon: CloudSun },
  { id: 'disease-detection', kicker: 'CARE FOR YOUR CROPS', headline: 'Check a leaf for disease.', body: 'Upload a leaf photo and review the local model’s top matches.', icon: Microscope },
]

export default function Home() {
  const navigate = useNavigate()
  const [active, setActive] = useState(0)
  const [search, setSearch] = useState('')
  const current = highlights[active]
  const tool = tools.find(item => item.id === current.id)!
  const Icon = current.icon
  const submit = (event: FormEvent) => {
    event.preventDefault()
    navigate(`/dashboard${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`)
  }
  return <>
    <section className="bf-home-hero">
      <div className="bf-home-copy">
        <span className="bf-badge"><Sparkles size={15}/> YOUR FARMING WORKSPACE</span>
        <h1>Grow smarter.<br/><em>Farm better.</em></h1>
        <p>BroFarmAi brings your planning, weather, crop care, market, and community tools together. Start with the work that matters today.</p>
        <form className="bf-hero-search" onSubmit={submit}><Search size={19}/><input aria-label="Search farm tools" value={search} onChange={event => setSearch(event.target.value)} placeholder="What are you working on?"/><button type="submit" aria-label="Search tools"><ArrowRight size={20}/></button></form>
        <div className="bf-hero-actions"><Button asChild><Link to="/dashboard">Explore all tools <ArrowRight size={17}/></Link></Button><Button asChild variant="secondary"><Link to="/register">Create an account</Link></Button></div>
        <div className="bf-hero-meta"><span><strong>{tools.length}</strong> farm tools listed</span><i/><span>Built around real farming workflows</span></div>
      </div>
      <div className="bf-hero-visual"><img src="/media/hero-agricultural.jpg" alt="Farmers in an agricultural field"/><div className="bf-visual-card"><span className="bf-visual-icon"><Sprout size={24}/></span><div><strong>From question to action</strong><small>Find the right tool in a few clicks.</small></div></div></div>
    </section>
    <section className="bf-discover" aria-labelledby="discover-title"><div className="bf-section-head"><div><span className="eyebrow">START WHERE YOU ARE</span><h2 id="discover-title">What do you need today?</h2><p>Pick a focus and go straight to the tool that helps.</p></div><Link to="/dashboard" className="text-link">See every tool <ArrowUpRight size={17}/></Link></div>
      <div className="bf-discover-grid"><div className="bf-focus-list" role="tablist" aria-label="Farm priorities">{highlights.map((item,index) => { const TabIcon = item.icon; return <button key={item.id} type="button" role="tab" aria-selected={active === index} className={`bf-focus-tab ${active === index ? 'selected' : ''}`} onClick={() => setActive(index)}><span><TabIcon size={22}/></span><span><strong>{item.kicker}</strong><small>{item.headline}</small></span><ArrowUpRight size={18}/></button> })}</div>
      <div className="bf-focus-panel" role="tabpanel"><AnimatePresence mode="wait"><motion.div key={current.id} initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:.22}} className="bf-focus-content"><span className="bf-focus-icon"><Icon size={26}/></span><span className="eyebrow">{current.kicker}</span><h3>{current.headline}</h3><p>{current.body}</p>{tool.react ? <Button asChild><Link to={tool.href}>Open {tool.label.toLowerCase()} <ArrowRight size={17}/></Link></Button> : <Button asChild><a href={tool.href}>Open {tool.label.toLowerCase()} <ArrowRight size={17}/></a></Button>}</motion.div></AnimatePresence>{tool.image && <img className="bf-focus-image" src={tool.image} alt="" loading="lazy"/>}</div></div>
    </section>
  </>
}
