import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Leaf, Sprout } from 'lucide-react'
import { Button } from '../components/ui/button'
import { askAi } from '../lib/aiApi'
import guides from '../data/guides.json'

function Heading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="page-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></header>
}
function Panel({ children, title }: { children: ReactNode; title?: string }) {
  return <section className="bf-feature-panel">{title && <h2>{title}</h2>}{children}</section>
}
function Field({ label, name, type = 'number', min, max, step, required = true, placeholder }: { label: string; name: string; type?: string; min?: number; max?: number; step?: number; required?: boolean; placeholder?: string }) {
  return <label className="bf-field"><span>{label}</span><input name={name} type={type} min={min} max={max} step={step || 'any'} required={required} placeholder={placeholder}/></label>
}
function Select({ label, name, options }: { label: string; name: string; options: string[] }) {
  return <label className="bf-field"><span>{label}</span><select name={name} required><option value="">Choose {label.toLowerCase()}</option>{options.map(option => <option key={option} value={option.toLowerCase()}>{option}</option>)}</select></label>
}
function Back() { return <Link className="text-link bf-back" to="/dashboard"><ArrowLeft size={16}/> Back to dashboard</Link> }
function values(event: FormEvent<HTMLFormElement>) {
  const form = new FormData(event.currentTarget)
  return Object.fromEntries(form.entries()) as Record<string, string>
}
const soils = ['Loamy', 'Clay', 'Sandy', 'Silty', 'Peaty']
const seasons = ['Spring', 'Summer', 'Fall', 'Winter', 'Monsoon']
type Crop = { name: string; reason: string; suitability?: number }
function cropMatches(data: Record<string, string>): Crop[] {
  const ph = Number(data.soil_ph), rain = Number(data.rainfall), temp = Number(data.temperature)
  const crops: Crop[] = []
  const add = (test: boolean, name: string, reason: string, suitability: number) => { if (test) crops.push({ name, reason, suitability }) }
  add(temp >= 15 && temp <= 25 && rain >= 400 && rain <= 800, 'Wheat', 'Moderate temperature and rainfall', 85)
  add(rain >= 1000 && temp >= 20, 'Rice', 'High rainfall and warm conditions', 90)
  add(temp >= 20 && temp <= 35 && rain >= 500 && rain <= 1000, 'Corn', 'Warm conditions and moderate rainfall', 88)
  add(temp >= 18 && data.season === 'summer', 'Tomatoes', 'Warm season crop', 82)
  add(ph >= 6 && ph <= 7, 'Soybeans', 'Suitable soil pH for this adaptable legume', 78)
  add(temp >= 25 && rain <= 800, 'Cotton', 'Warm and relatively dry conditions', 75)
  add(rain >= 1000 && temp >= 20, 'Sugarcane', 'Tropical warmth and plentiful rainfall', 80)
  add(rain <= 500 || temp >= 25, 'Millets', 'Tolerant of dry or hot conditions', 72)
  add(data.soil_type === 'loamy' || data.soil_type === 'silty', 'Pulses', 'Suitable soil texture', 76)
  add(temp >= 15 && temp <= 25 && ['spring', 'fall'].includes(data.season), 'Potatoes', 'Cool growing season', 79)
  return crops.sort((a, b) => (b.suitability || 0) - (a.suitability || 0)).slice(0, 6)
}
export function SoilHealth() {
  const [data, setData] = useState<Record<string, string> | null>(null)
  const n = Number(data?.nitrogen), p = Number(data?.phosphorus), k = Number(data?.potassium), ph = Number(data?.soil_ph), rain = Number(data?.rainfall)
  const notes = data ? [
    ph < 5.5 || ph > 8 ? 'Soil pH needs amendment.' : ph < 6 || ph > 7.5 ? 'Soil pH is slightly outside the preferred range.' : 'Soil pH is in a generally suitable range.',
    n < 40 ? 'Nitrogen is below the original tool threshold; review a soil test before applying nitrogen.' : 'Nitrogen meets the original tool threshold.',
    p < 25 ? 'Phosphorus is below the original tool threshold.' : 'Phosphorus meets the original tool threshold.',
    k < 35 ? 'Potassium is below the original tool threshold.' : 'Potassium meets the original tool threshold.',
    rain < 500 ? 'Low rainfall: consider efficient irrigation and drought-tolerant crops.' : rain > 1500 ? 'High rainfall: check drainage and waterlogging risk.' : 'Rainfall is in the moderate range.'
  ] : []
  return <><Back/><Heading eyebrow="FIELD HEALTH" title="Soil health" description="Review pH, nutrients, and rainfall against the original advisory thresholds."/><div className="bf-feature-layout"><Panel title="Soil readings"><form className="bf-feature-form" onSubmit={event => { event.preventDefault(); setData(values(event)) }}><Field label="Soil pH" name="soil_ph" min={0} max={14}/><Field label="Rainfall (mm)" name="rainfall" min={0} max={3000}/><Field label="Temperature (°C)" name="temperature" min={-10} max={50}/><Field label="Nitrogen (kg/ha)" name="nitrogen" min={0} max={500}/><Field label="Phosphorus (kg/ha)" name="phosphorus" min={0} max={500}/><Field label="Potassium (kg/ha)" name="potassium" min={0} max={500}/><Select label="Soil type" name="soil_type" options={soils}/><Select label="Season" name="season" options={seasons}/><Button type="submit">Analyze soil <ArrowRight size={16}/></Button></form></Panel><Panel title="Analysis">{data ? <><ul className="bf-advice-list">{notes.map(note => <li key={note}><CheckCircle2 size={17}/>{note}</li>)}</ul><h3>Matching crops</h3><div className="bf-chip-row">{cropMatches(data).map(crop => <span key={crop.name}>{crop.name}</span>)}</div><p className="bf-fine-print">Use local soil testing and agronomic advice before changing fertilizer rates.</p></> : <p className="bf-muted">Enter measured soil values to see an analysis.</p>}</Panel></div></>
}
const calendar = [
  ['Wheat',11,3],['Rice',6,10],['Maize',5,9],['Barley',11,4],['Sugarcane',2,12],['Cotton',6,11],
  ['Groundnut',6,10],['Soybean',6,9],['Pulses',10,3],['Mustard',10,2],['Sunflower',1,4],['Jute',3,7]
] as const
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
export function CropCalendar() {
  const [filter, setFilter] = useState('all')
  const visible = calendar.filter(([crop]) => filter === 'all' || crop === filter)
  const phase = (month: number, sow: number, harvest: number) => {
    if (month === sow) return 'Sow'
    if (month === harvest) return 'Harvest'
    return sow <= harvest ? month > sow && month < harvest ? 'Grow' : '' : month > sow || month < harvest ? 'Grow' : ''
  }
  return <><Back/><Heading eyebrow="PLANNING" title="Crop calendar" description="Explore the sowing and harvesting windows recorded in the original calendar."/><Panel><label className="bf-field bf-filter"><span>Crop</span><select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All crops</option>{calendar.map(([crop]) => <option key={crop}>{crop}</option>)}</select></label><div className="bf-calendar-scroll"><table className="bf-calendar"><thead><tr><th>Crop</th>{months.map(month => <th key={month}>{month}</th>)}</tr></thead><tbody>{visible.map(([crop,sow,harvest]) => <tr key={crop}><th>{crop}</th>{months.map((month,index) => { const label = phase(index + 1,sow,harvest); return <td key={month} className={label ? 'phase-' + label.toLowerCase() : ''} title={label ? crop + ' · ' + label + ' · ' + month : undefined}>{label === 'Sow' ? '🌱' : label === 'Harvest' ? '🌾' : label === 'Grow' ? '●' : ''}<span className="sr-only">{label}</span></td> })}</tr>)}</tbody></table></div><p className="bf-fine-print">Seasonal windows vary by region and variety.</p></Panel></>
}
export function CropPlanning() {
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setAnswer('')
    const data = values(event)
    const prompt = 'Farm conditions: ' + Object.entries(data).map(([key,value]) => key + ': ' + value).join(', ') + '. Recommend a crop and a practical seasonal cultivation plan.'
    try {
      setAnswer(await askAi('/api/planning', prompt, 'Crop planning'))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Planning service failed.') } finally { setBusy(false) }
  }
  return <><Back/><Heading eyebrow="PLANNING" title="Crop planning" description="Send your growing conditions to the existing server-side agricultural AI service."/><div className="bf-feature-layout"><Panel title="Farm conditions"><form className="bf-feature-form" onSubmit={submit}><Field label="Soil pH" name="pH" min={0} max={14}/><Field label="Temperature (°C)" name="Temperature" min={-10} max={50}/><Field label="Rainfall (mm)" name="Rainfall" min={0} max={3000}/><Select label="Soil type" name="Soil_Type" options={soils}/><Select label="Season" name="Season" options={seasons}/><Select label="Market demand" name="Market_Demand" options={['Low','Medium','High']}/><Select label="Fertilizer used" name="Fertilizer_Used" options={['None','Organic','Chemical','Both']}/><Select label="Pest issue" name="Pest_Issue" options={['None','Low','Medium','High']}/><Select label="Irrigation method" name="Irrigation_Method" options={['Rainfed','Drip','Sprinkler','Flood']}/><Button type="submit" disabled={busy}>{busy ? 'Generating plan…' : 'Get farming plan'}</Button></form></Panel><Panel title="Your plan">{error && <p className="error-panel" role="alert">{error}</p>}{answer ? <div className="bf-ai-answer">{answer}</div> : !error && <p className="bf-muted">Your personalized plan will appear here.</p>}</Panel></div></>
}
export function Loan() {
  const [assessment,setAssessment] = useState('')
  return <><Back/><Heading eyebrow="MARKET & NETWORK" title="Loan eligibility guide" description="Review basic eligibility factors before applying with a lender."/><div className="bf-feature-layout"><Panel title="Your details"><form className="bf-feature-form" onSubmit={event => {event.preventDefault(); const data=values(event); const age=Number(data.age), income=Number(data.annualIncome), amount=Number(data.loanAmount); setAssessment(age < 18 || age > 80 ? 'Age falls outside the form’s eligible range.' : income < 50000 ? 'Annual income is below the original form threshold.' : amount > income * 5 ? 'Requested amount is high relative to stated annual income. Contact a lender for an individual assessment.' : 'Basic form thresholds are met. Only a bank or lender can confirm eligibility and terms.')}}><Field label="Full name" name="fullName" type="text"/><Field label="Age" name="age" min={18} max={80}/><Field label="Phone" name="phone" type="tel"/><Field label="Farm size (acres)" name="farmSize" min={0.5}/><Field label="Farming experience (years)" name="farmingExperience" min={1}/><Field label="Annual income (₹)" name="annualIncome" min={50000}/><Field label="Requested loan (₹)" name="loanAmount" min={10000}/><Select label="Land ownership" name="landOwnership" options={['Owned','Leased','Shared']}/><Button type="submit">Review factors</Button></form></Panel><Panel title="Assessment">{assessment ? <p className="bf-ai-answer">{assessment}</p> : <p className="bf-muted">Complete the form for a preliminary guide.</p>}<p className="bf-fine-print">This is an informational guide, not a credit decision or offer.</p></Panel></div></>
}
export function About() {
  return <><Back/><Heading eyebrow="ABOUT" title="Farming decisions, made clearer." description="BroFarmAi brings field tools, guidance, and community features into one accessible workspace."/><div className="bf-guide-grid"><Panel title="Plan"><CalendarDays size={25}/><p>Compare crops, track seasonal windows, and organize field work.</p></Panel><Panel title="Protect"><Leaf size={25}/><p>Review weather, soil conditions, and leaf images before acting.</p></Panel><Panel title="Connect"><Sprout size={25}/><p>Find other growers, dealers, and useful agricultural information.</p></Panel></div></>
}
export function Guide({ kind }: { kind:'organic'|'plantation' }) {
  const guide=guides[kind]
  const title=kind==='organic'?'Organic farming':'Plantation guide'
  return <><Back/><Heading eyebrow="GUIDES" title={title} description="Explore the complete guidance carried over from the original BroFarmAi page."/><div className="bf-feature-panel bf-article">{guide.blocks.map((block,index)=> {
    if(block.kind==='h2') return <h2 key={index}>{block.text}</h2>
    if(block.kind==='h3'||block.kind==='h4') return <h3 key={index}>{block.text}</h3>
    if(block.kind==='li') return <p className="bf-article-list" key={index}>• {block.text}</p>
    return <p key={index}>{block.text}</p>
  })}{guide.links.length>0&&<><h2>Further reading</h2><div className="bf-reference-list">{guide.links.map(link=><a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label} ↗</a>)}</div></>}</div></>
}
