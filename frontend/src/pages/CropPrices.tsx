import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, ExternalLink, MapPin, RefreshCw, TrendingUp } from 'lucide-react'
import { Button } from '../components/ui/button'

type Choice = { id: number; name: string }
type Market = Choice & { state_id: number }
type Options = { states: Choice[]; commodities: Choice[]; markets: Market[] }
type Price = { variety: string; unit: string; date: string; modal_price: number; history: { date: string; modal_price: number }[] }
type Report = { source: string; source_url: string; fetched_at: string; state: string; market: string; commodity: string; latest_reported_date: string | null; prices: Price[] }

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  const body = await response.json().catch(() => null) as unknown
  if (!response.ok) throw new Error(body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' ? body.error : 'Market prices are unavailable. Please try again.')
  return body as T
}

function dateLabel(value: string) {
  return new Date(value + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const money = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

export default function CropPrices() {
  const [stateId, setStateId] = useState('32')
  const [marketId, setMarketId] = useState('1868')
  const [commodityId, setCommodityId] = useState('65')
  const [refresh, setRefresh] = useState(0)
  const options = useQuery({ queryKey: ['market-options'], queryFn: () => getJson<Options>('/api/market/options'), staleTime: 60 * 60_000, retry: false })
  const markets = options.data?.markets.filter(market => String(market.state_id) === stateId).sort((a, b) => a.name.localeCompare(b.name)) || []
  const selectedMarketValid = markets.some(market => String(market.id) === marketId)
  const selectedCommodityValid = options.data?.commodities.some(commodity => String(commodity.id) === commodityId)
  const report = useQuery({
    queryKey: ['market-prices', stateId, marketId, commodityId, refresh],
    queryFn: () => getJson<Report>(`/api/market/prices?state_id=${stateId}&market_id=${marketId}&commodity_id=${commodityId}`),
    enabled: Boolean(options.data && stateId && selectedMarketValid && selectedCommodityValid),
    staleTime: 5 * 60_000,
    retry: false,
  })

  return <>
    <Link className="text-link bf-back" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
    <header className="page-heading"><span className="eyebrow">MARKET & NETWORK</span><h1>Crop prices</h1><p>Compare the latest reported wholesale mandi prices across India.</p></header>
    <section className="bf-feature-panel bf-market-panel">
      <div className="bf-market-heading"><div><h2>Find a mandi price</h2><p>Select a state, market, and commodity. Prices are reported daily by mandis.</p></div><TrendingUp size={28} /></div>
      {options.isPending && <p className="loading-panel" role="status">Loading Indian markets…</p>}
      {options.error && <p className="error-panel" role="alert">{options.error.message}</p>}
      {options.data && <div className="bf-market-filters">
        <label className="bf-field"><span>State or union territory</span><select value={stateId} onChange={event => { const next = event.target.value; setStateId(next); setMarketId('') }}><option value="">Choose a state</option>{options.data.states.map(state => <option key={state.id} value={state.id}>{state.name}</option>)}</select></label>
        <label className="bf-field"><span>Mandi</span><select value={marketId} onChange={event => setMarketId(event.target.value)} disabled={!stateId}><option value="">Choose a mandi</option>{markets.map(market => <option key={market.id} value={market.id}>{market.name}</option>)}</select></label>
        <label className="bf-field"><span>Commodity</span><select value={commodityId} onChange={event => setCommodityId(event.target.value)}><option value="">Choose a commodity</option>{options.data.commodities.map(commodity => <option key={commodity.id} value={commodity.id}>{commodity.name}</option>)}</select></label>
        <Button type="button" className="bf-market-refresh" disabled={!selectedMarketValid || !selectedCommodityValid || report.isFetching} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16} />Refresh prices</Button>
      </div>}
    </section>
    {report.isPending && options.data && selectedMarketValid && selectedCommodityValid && <p className="loading-panel" role="status">Loading reported prices…</p>}
    {report.error && <p className="error-panel" role="alert">{report.error.message}</p>}
    {report.data && <section className="bf-market-results" aria-live="polite">
      <div className="bf-market-summary"><div><span className="eyebrow">LATEST REPORTED</span><h2>{report.data.commodity} in {report.data.market}</h2><p><MapPin size={16} />{report.data.state}{report.data.latest_reported_date ? ` · ${dateLabel(report.data.latest_reported_date)}` : ''}</p></div><a href={report.data.source_url} target="_blank" rel="noopener noreferrer">AGMARKNET source <ExternalLink size={15} /></a></div>
      {report.data.prices.length ? <div className="bf-market-price-grid">{report.data.prices.map(price => <article className="bf-market-price-card" key={price.variety}>
        <span className="bf-market-variety">{price.variety}</span>
        <span className="bf-market-modal-label">Latest modal price</span>
        <strong>₹{money.format(price.modal_price)}</strong>
        <span className="bf-market-price-unit">{price.unit.replace(/^Rs\.\//i, 'per ')}</span>
        <span className="bf-market-date">Reported {dateLabel(price.date)}</span>
        <div className="bf-market-history"><span>Recent reports</span><div>{price.history.map(day => <span key={day.date} title={dateLabel(day.date)}><small>{new Date(day.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small><b>₹{money.format(day.modal_price)}</b></span>)}</div></div>
      </article>)}</div> : <div className="bf-feature-panel bf-market-empty">No price was reported for this mandi and commodity during the past week. Choose another combination.</div>}
      <p className="bf-fine-print">Source: {report.data.source}. These are mandi modal prices from recent daily reports, not real-time trade quotes. Check the reported date before making a sale decision.</p>
    </section>}
  </>
}
