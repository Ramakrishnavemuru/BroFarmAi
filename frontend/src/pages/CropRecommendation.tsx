import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, CircleAlert, Leaf, LoaderCircle, RotateCcw, Sparkles } from 'lucide-react'
import { Button } from '../components/ui/button'

const fields = [
  { key: 'N', label: 'Nitrogen (N)', placeholder: 'e.g. 90', min: 0 },
  { key: 'P', label: 'Phosphorus (P)', placeholder: 'e.g. 42', min: 0 },
  { key: 'K', label: 'Potassium (K)', placeholder: 'e.g. 43', min: 0 },
  { key: 'temperature', label: 'Temperature (°C)', placeholder: 'e.g. 20.88', min: -50, max: 70 },
  { key: 'humidity', label: 'Humidity (%)', placeholder: 'e.g. 82', min: 0, max: 100 },
  { key: 'ph', label: 'Soil pH', placeholder: 'e.g. 6.5', min: 0, max: 14 },
  { key: 'rainfall', label: 'Rainfall (mm)', placeholder: 'e.g. 202.94', min: 0 },
] as const

type Feature = typeof fields[number]['key']
type FormValues = Record<Feature, string>
type Payload = Record<Feature, number>
type Prediction = {
  success: true
  recommended_crop: string
  confidence: number | null
  warnings?: string[]
}
type ApiError = {
  success: false
  error?: string
  field_errors?: Partial<Record<Feature, string>>
}
const empty: FormValues = {
  N: '', P: '', K: '', temperature: '', humidity: '', ph: '', rainfall: '',
}

function validate(values: FormValues) {
  const errors: Partial<Record<Feature, string>> = {}
  const payload = {} as Payload
  for (const field of fields) {
    const raw = values[field.key].trim()
    const number = Number(raw)
    if (!raw) errors[field.key] = 'This value is required.'
    else if (!Number.isFinite(number)) errors[field.key] = 'Enter a valid number.'
    else if (number < field.min || ('max' in field && number > field.max)) {
      errors[field.key] = 'max' in field
        ? 'Enter a value between ' + field.min + ' and ' + field.max + '.'
        : 'Enter zero or a positive value.'
    } else payload[field.key] = number
  }
  return { errors, payload }
}

export default function CropRecommendation() {
  const [values, setValues] = useState<FormValues>(empty)
  const [errors, setErrors] = useState<Partial<Record<Feature, string>>>({})
  const [prediction, setPrediction] = useState<Prediction | null>(null)
  const [submitted, setSubmitted] = useState<Payload | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const firstInput = useRef<HTMLInputElement>(null)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const checked = validate(values)
    setErrors(checked.errors)
    if (Object.keys(checked.errors).length) return
    setBusy(true)
    setError('')
    setPrediction(null)
    try {
      const response = await fetch('/api/crop-recommendation/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(checked.payload),
      })
      const body = await response.json() as Prediction | ApiError
      if (!response.ok || !body.success) {
        if ('field_errors' in body && body.field_errors) setErrors(body.field_errors)
        throw new Error('error' in body ? body.error || 'Crop prediction failed.' : 'Crop prediction failed.')
      }
      setSubmitted(checked.payload)
      setPrediction(body)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Crop prediction failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const again = () => {
    setPrediction(null)
    setSubmitted(null)
    setError('')
    setErrors({})
    firstInput.current?.focus()
  }

  return <>
    <Link className="text-link bf-back" to="/dashboard"><ArrowLeft size={16}/> Back to dashboard</Link>
    <header className="page-heading">
      <span className="eyebrow">MODEL-POWERED PLANNING</span>
      <h1>Crop recommendation</h1>
      <p>Enter seven soil and environmental readings to get a prediction from your trained Random Forest model.</p>
    </header>
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="rounded-xl border border-[#e0e9e1] bg-white p-6 dark:border-[#314337] dark:bg-[#1a2a20]">
        <div className="mb-5 flex items-center gap-3"><span className="card-icon"><Leaf size={21}/></span><div><h2 className="m-0 text-lg font-semibold">Field readings</h2><p className="m-0 text-xs text-[#7b8c80]">All seven values are required</p></div></div>
        <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={submit} aria-busy={busy}>
          {fields.map((field, index) => <label className="bf-field" key={field.key} htmlFor={'crop-' + field.key}>
            <span>{field.label}</span>
            <input
              ref={index === 0 ? firstInput : undefined}
              id={'crop-' + field.key}
              type="number"
              inputMode="decimal"
              step="any"
              min={field.min}
              max={'max' in field ? field.max : undefined}
              value={values[field.key]}
              placeholder={field.placeholder}
              required
              aria-invalid={Boolean(errors[field.key])}
              aria-describedby={errors[field.key] ? 'crop-error-' + field.key : undefined}
              onChange={event => {
                setValues(current => ({ ...current, [field.key]: event.target.value }))
                setErrors(current => ({ ...current, [field.key]: undefined }))
              }}
            />
            {errors[field.key] && <small className="field-error" id={'crop-error-' + field.key}>{errors[field.key]}</small>}
          </label>)}
          <p className="m-0 text-xs leading-5 text-[#849387] sm:col-span-2">Rainfall is in millimeters. The supplied dataset does not specify its measurement period.</p>
          {error && <div className="error-panel m-0 sm:col-span-2" role="alert"><CircleAlert size={17}/>{error}</div>}
          <Button className="min-h-11 sm:col-span-2" type="submit" disabled={busy}>
            {busy ? <><LoaderCircle className="animate-spin" size={17}/> Predicting…</> : <><Sparkles size={17}/> Predict Recommended Crop</>}
          </Button>
        </form>
      </section>
      <section className="rounded-xl border border-[#e0e9e1] bg-white p-6 dark:border-[#314337] dark:bg-[#1a2a20]" aria-live="polite">
        {prediction && submitted ? <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
          <span className="eyebrow">MODEL RESULT</span>
          <h2 className="mt-3 mb-1 text-3xl font-semibold capitalize tracking-tight text-[#205d3b] dark:text-[#a8e0b5]">{prediction.recommended_crop}</h2>
          <p className="mt-0 text-sm text-[#6d7f71]">Recommended crop</p>
          <div className="my-6 rounded-lg bg-[#edf6ef] p-4 dark:bg-[#243c2a]">
            <span className="block text-xs font-semibold text-[#5a765f]">Model probability for this class</span>
            <strong className="mt-1 block text-2xl text-[#1e6d43] dark:text-[#ade2b8]">{prediction.confidence === null ? 'Unavailable' : (prediction.confidence * 100).toFixed(1) + '%'}</strong>
            <p className="m-0 text-xs text-[#6d806f]">This is a model probability, not a guarantee of field performance.</p>
          </div>
          {prediction.warnings && prediction.warnings.length > 0 && <div className="bf-notice"><CircleAlert size={19}/><div><strong>Outside reference data</strong>{prediction.warnings.map(warning => <p key={warning}>{warning}</p>)}</div></div>}
          <h3 className="mb-3 text-sm font-semibold">Inputs used</h3>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-3 text-xs">{fields.map(field => <div key={field.key} className="border-b border-[#e6eee8] pb-2 dark:border-[#314337]"><dt className="text-[#819286]">{field.label}</dt><dd className="m-0 mt-1 font-semibold">{submitted[field.key]}</dd></div>)}</dl>
          <Button variant="secondary" className="mt-6" onClick={again}><RotateCcw size={16}/> Run another prediction</Button>
        </motion.div> : <div className="flex min-h-80 flex-col items-center justify-center text-center"><span className="card-icon mb-4"><Sparkles size={23}/></span><h2 className="m-0 text-base font-semibold">Your recommendation will appear here</h2><p className="max-w-xs text-sm leading-6 text-[#829185]">Enter your field readings and submit the form to run the trained model.</p></div>}
      </section>
    </div>
  </>
}
