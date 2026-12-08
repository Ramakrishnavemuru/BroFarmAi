import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MapPin, Search, Wind, Droplets } from 'lucide-react'
import { Button } from '../components/ui/button'

type Condition = { description: string; icon: string }
type Current = {
  name: string
  sys: { country: string }
  main: { temp: number; feels_like: number; humidity: number }
  weather: Condition[]
  wind: { speed: number }
}
type ForecastDay = { dt: number; main: { temp: number }; weather: Condition[] }
type Forecast = { list: ForecastDay[] }
type Location = { name: string; state: string; country: string; lat: number; lon: number }
type WeatherTarget = { city: string; lat?: number; lon?: number }

async function weather<T>(path: 'current' | 'forecast', target: WeatherTarget): Promise<T> {
  const params = new URLSearchParams(target.lat === undefined || target.lon === undefined
    ? { city: target.city }
    : { lat: String(target.lat), lon: String(target.lon) })
  const response = await fetch(`/api/weather/${path}?${params}`)
  if (!response.ok) {
    const body = await response.json().catch(() => ({ error: 'Weather service is unavailable.' })) as { error: string }
    throw new Error(body.error)
  }
  return response.json() as Promise<T>
}

async function searchLocations(query: string): Promise<Location[]> {
  const response = await fetch(`/api/weather/locations?q=${encodeURIComponent(query)}`)
  if (!response.ok) throw new Error('City suggestions are unavailable. You can still search by name.')
  const body = await response.json() as { locations: Location[] }
  return body.locations
}

function weatherArtwork(icon = '03d') {
  const code = icon.slice(0, 2)
  const night = icon.endsWith('n')
  if (code === '01') return night ? 'moon' : 'sun'
  if (code === '02') return night ? 'moon' : 'partly-cloudy'
  if (code === '09' || code === '10') return 'rain'
  if (code === '11') return 'storm'
  if (code === '13') return 'snow'
  return 'clouds'
}

function WeatherImage({ condition, className = '' }: { condition?: Condition; className?: string }) {
  const artwork = weatherArtwork(condition?.icon)
  return <img
    className={`weather-artwork ${className}`.trim()}
    src={`/media/weather/${artwork}.webp`}
    alt={condition ? `${condition.description} weather illustration` : 'Cloudy weather illustration'}
    width="120"
    height="80"
  />
}

export default function Weather() {
  const [input, setInput] = useState('')
  const [target, setTarget] = useState<WeatherTarget>({ city: 'New Delhi' })
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [debouncedInput, setDebouncedInput] = useState('')
  const searchWrap = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedInput(input.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [input])
  const locations = useQuery({
    queryKey: ['weather-locations', debouncedInput],
    queryFn: () => searchLocations(debouncedInput),
    enabled: open && debouncedInput.length >= 2,
    staleTime: 10 * 60_000,
    retry: false,
  })
  const suggestions = debouncedInput === input.trim() ? locations.data || [] : []
  const showSuggestions = open && input.trim().length >= 2
  const chooseLocation = (place: Location) => {
    const label = [place.name, place.state, place.country].filter(Boolean).join(', ')
    setInput(label)
    setTarget({ city: label, lat: place.lat, lon: place.lon })
    setOpen(false)
    setActiveIndex(-1)
  }
  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') { setOpen(false); setActiveIndex(-1); return }
    if (!showSuggestions || !suggestions.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex(index => (index + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(index => index <= 0 ? suggestions.length - 1 : index - 1)
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault()
      chooseLocation(suggestions[activeIndex])
    }
  }
  const current = useQuery({ queryKey: ['weather', target], queryFn: () => weather<Current>('current', target), staleTime: 5 * 60_000 })
  const forecast = useQuery({ queryKey: ['forecast', target], queryFn: () => weather<Forecast>('forecast', target), staleTime: 5 * 60_000 })
  const days = Object.values((forecast.data?.list || []).reduce<Record<string, ForecastDay>>((grouped, item) => {
    const date = new Date(item.dt * 1000).toLocaleDateString('en-CA')
    const prior = grouped[date]
    if (!prior || Math.abs(new Date(item.dt * 1000).getHours() - 12) < Math.abs(new Date(prior.dt * 1000).getHours() - 12)) grouped[date] = item
    return grouped
  }, {})).slice(0, 5)

  return <>
    <div className="page-heading">
      <span className="eyebrow">FIELD CONDITIONS</span>
      <h1>Weather outlook</h1>
      <p>Plan your work with current conditions and the coming days.</p>
    </div>
    <div className="weather-search-wrap" ref={searchWrap} onBlur={event => {
      if (!searchWrap.current?.contains(event.relatedTarget)) setOpen(false)
    }}>
      <form className="search-form" onSubmit={event => {
        event.preventDefault()
        if (input.trim()) { setTarget(input.trim() === target.city ? target : { city: input.trim() }); setOpen(false); setActiveIndex(-1) }
      }}>
        <label htmlFor="city-search" className="sr-only">Search city</label>
        <Search size={19} />
        <input id="city-search" value={input} onChange={event => { setInput(event.target.value); setOpen(true); setActiveIndex(-1) }} onFocus={() => setOpen(true)} onKeyDown={onSearchKeyDown} placeholder="Search a city" autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={showSuggestions} aria-controls="city-suggestions" aria-activedescendant={activeIndex >= 0 && suggestions[activeIndex] ? `city-suggestion-${activeIndex}` : undefined} />
        <Button type="submit">Search</Button>
      </form>
      {showSuggestions && <div className="weather-suggestions" id="city-suggestions" role="listbox" aria-label="Suggested cities">
        {debouncedInput !== input.trim() || locations.isPending ? <div className="weather-suggestion-note" role="status">Searching places…</div>
          : locations.isError ? <div className="weather-suggestion-note" role="status">City suggestions are unavailable. You can still search by name.</div>
          : suggestions.length ? suggestions.map((place, index) => <button key={`${place.lat},${place.lon}`} id={`city-suggestion-${index}`} type="button" role="option" aria-selected={activeIndex === index} className={`weather-suggestion${activeIndex === index ? ' active' : ''}`} onMouseDown={event => event.preventDefault()} onClick={() => chooseLocation(place)}><MapPin size={16} /><span><strong>{place.name}</strong><small>{[place.state, place.country].filter(Boolean).join(', ')}</small></span></button>)
            : <div className="weather-suggestion-note" role="status">No matching places found. Try another name.</div>}
      </div>}
    </div>
    {current.isPending && <div className="loading-panel" role="status">Loading weather…</div>}
    {current.error && <div className="error-panel" role="alert">{current.error.message}</div>}
    {current.data && <>
      <div className="weather-current">
        <div>
          <span className="weather-location"><MapPin size={17} />{current.data.name}, {current.data.sys.country}</span>
          <div className="weather-temp">{Math.round(current.data.main.temp)}<span>°C</span></div>
          <p className="weather-description">{current.data.weather[0]?.description}</p>
          <p>Feels like {Math.round(current.data.main.feels_like)}°C</p>
        </div>
        <WeatherImage condition={current.data.weather[0]} className="weather-current-artwork" />
      </div>
      <div className="weather-metrics">
        <div><Droplets /><span>Humidity</span><strong>{current.data.main.humidity}%</strong></div>
        <div><Wind /><span>Wind speed</span><strong>{current.data.wind.speed} m/s</strong></div>
      </div>
    </>}
    <div className="section-heading forecast-heading"><div><span className="eyebrow">UPCOMING</span><h2>Short forecast</h2></div></div>
    {forecast.isPending && <div className="loading-panel" role="status">Loading forecast…</div>}
    {forecast.error && <div className="error-panel" role="alert">{forecast.error.message}</div>}
    {days.length > 0 && <div className="forecast-grid">{days.map(day => <div className="forecast-card" key={day.dt}>
      <strong>{new Date(day.dt * 1000).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</strong>
      <WeatherImage condition={day.weather[0]} />
      <span>{Math.round(day.main.temp)}°C</span>
      <small>{day.weather[0]?.description}</small>
    </div>)}</div>}
  </>
}
