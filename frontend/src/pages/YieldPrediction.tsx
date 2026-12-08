import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, Info, LoaderCircle } from 'lucide-react'
import { Button } from '../components/ui/button'

type Options = { Region: string[]; Crop: string[]; Season: string[]; 'Soil Type': string[] }
type Prediction = { success: true; estimated_yield: number; yield_unit: string; unit_note: string; warnings: string[] }
type ApiError = { success: false; error: string; field_errors?: Record<string, string> }

const numericFields = [
  { name: 'Year', label: 'Year', placeholder: 'e.g. 2012', min: 1900, max: 2100, step: 1 },
  { name: 'Temperature', label: 'Temperature', placeholder: 'e.g. 29', min: -50, max: 70 },
  { name: 'Rainfall', label: 'Rainfall', placeholder: 'e.g. 900', min: 0 },
  { name: 'Humidity', label: 'Humidity (%)', placeholder: 'e.g. 65', min: 0, max: 100 },
  { name: 'pH', label: 'Soil pH', placeholder: 'e.g. 6.5', min: 0, max: 14 },
  { name: 'Nitrogen', label: 'Nitrogen (kg/ha)', placeholder: 'e.g. 100', min: 0 },
  { name: 'Phosphorus', label: 'Phosphorus (kg/ha)', placeholder: 'e.g. 50', min: 0 },
  { name: 'Potassium', label: 'Potassium (kg/ha)', placeholder: 'e.g. 40', min: 0 },
  { name: 'Pesticide', label: 'Pesticide (kg/ha)', placeholder: 'e.g. 0.3', min: 0 },
] as const

async function getOptions(): Promise<Options> {
  const response = await fetch('/api/yield-prediction/options')
  const body = await response.json() as Options | { error: string }
  if (!response.ok) throw new Error('error' in body ? body.error : 'Yield model is unavailable.')
  return body as Options
}

export default function YieldPrediction() {
  const options = useQuery({ queryKey: ['yield-options'], queryFn: getOptions, staleTime: Infinity, retry: false })
  const [result, setResult] = useState<Prediction | null>(null)
  const [submitted, setSubmitted] = useState<{ crop: string; region: string } | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>
    const payload = Object.fromEntries(Object.entries(data).map(([key, value]) =>
      [key, numericFields.some(field => field.name === key) ? Number(value) : value]))
    setBusy(true)
    setError('')
    setErrors({})
    setResult(null)
    try {
      const response = await fetch('/api/yield-prediction/predict', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })
      const body = await response.json().catch(() => null) as Prediction | ApiError | null
      if (!response.ok || body?.success !== true) {
        if (body?.success === false) setErrors(body.field_errors || {})
        throw new Error(body?.success === false ? body.error : 'Yield prediction is unavailable. Check that the backend is running.')
      }
      setSubmitted({ crop: data.Crop, region: data.Region })
      setResult(body)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Yield prediction failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const categorical = (name: keyof Options, label = name) => <label className="bf-field" key={name}>
    <span>{label}</span>
    <select name={name} required defaultValue="" aria-invalid={Boolean(errors[name])}>
      <option value="">Choose {label.toLowerCase()}</option>
      {options.data?.[name].map(value => <option key={value} value={value}>{value}</option>)}
    </select>
    {errors[name] && <small className="bf-yield-field-error">{errors[name]}</small>}
  </label>

  return <>
    <Link className="text-link bf-back" to="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
    <header className="page-heading"><span className="eyebrow">PLANNING</span><h1>Yield prediction</h1><p>Estimate crop yield with your uploaded CatBoost model.</p></header>
    <div className="bf-feature-layout bf-yield-layout">
      <section className="bf-feature-panel">
        <div className="bf-yield-panel-heading"><ChartNoAxesCombined size={22} /><div><h2>Growing conditions</h2><p>Enter nutrient and pesticide amounts in kg/ha.</p></div></div>
        {options.isPending && <p className="loading-panel" role="status">Loading model options…</p>}
        {options.error && <p className="error-panel" role="alert">{options.error.message}</p>}
        {options.data && <form className="bf-feature-form bf-yield-form" onSubmit={submit} onChange={() => { setResult(null); setError(''); setErrors({}) }}>
          <label className="bf-field"><span>Region or district</span><input name="Region" list="yield-regions" required placeholder="Start typing a district" aria-invalid={Boolean(errors.Region)} /><datalist id="yield-regions">{options.data.Region.map(value => <option key={value} value={value} />)}</datalist>{errors.Region && <small className="bf-yield-field-error">{errors.Region}</small>}</label>
          {categorical('Crop')}
          {categorical('Season')}
          {categorical('Soil Type')}
          {numericFields.map(field => <label className="bf-field" key={field.name}><span>{field.label}</span><input name={field.name} type="number" required min={field.min} max={'max' in field ? field.max : undefined} step={'step' in field ? field.step : 'any'} placeholder={field.placeholder} aria-invalid={Boolean(errors[field.name])} />{errors[field.name] && <small className="bf-yield-field-error">{errors[field.name]}</small>}</label>)}
          <Button type="submit" disabled={busy}>{busy ? <><LoaderCircle size={16} className="bf-spin" />Predicting…</> : <>Predict yield <ArrowRight size={16} /></>}</Button>
        </form>}
      </section>
      <section className="bf-feature-panel bf-yield-result" aria-live="polite">
        <h2>Your estimate</h2>
        {error && <p className="error-panel" role="alert">{error}</p>}
        {result ? <>
          <span className="bf-yield-result-label">{submitted?.crop} · {submitted?.region}</span>
          <strong className="bf-yield-value">{new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(result.estimated_yield)}</strong>
          <span className="bf-yield-unit">{result.yield_unit}</span>
          <p className="bf-yield-unit-note"><Info size={17} />{result.unit_note}</p>
          {result.warnings.map(warning => <p className="bf-yield-warning" key={warning}>{warning}</p>)}
          <p className="bf-fine-print">This is a model estimate, not a guaranteed harvest. Check it against local field conditions before planning inputs or sales.</p>
        </> : !error && <div className="bf-yield-empty"><img src="/media/yield.avif" alt="Crop field" /><p>Complete the form to see the model’s estimate here.</p></div>}
      </section>
    </div>
  </>
}
