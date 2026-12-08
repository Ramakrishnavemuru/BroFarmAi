import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { AlertCircle, CheckCircle2, Microscope, Trash2, UploadCloud } from 'lucide-react'
import { Button } from '../components/ui/button'

type Match = { class_name: string; display_name: string; score: number }
type Prediction = {
  disease: string
  display_name: string
  confidence: number
  healthy: boolean
  top_predictions: Match[]
}
type ApiResult = { status: 'success'; prediction: Prediction } | { status: 'error'; message: string }

export default function Disease() {
  const imageInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [result, setResult] = useState<Prediction | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const select = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] || null
    setResult(null)
    setError('')
    if (picked && (!['image/jpeg', 'image/png', 'image/webp'].includes(picked.type) || picked.size > 10 * 1024 * 1024)) {
      setFile(null)
      setError('Choose a JPG, PNG, or WEBP image smaller than 10 MB.')
      return
    }
    setFile(picked)
  }

  const removeImage = () => {
    if (imageInput.current) imageInput.current.value = ''
    setFile(null)
    setResult(null)
    setError('')
  }

  const analyze = async () => {
    if (!file) return
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const form = new FormData()
      form.append('file', file)
      const response = await fetch('/predict', { method: 'POST', body: form })
      const body = await response.json().catch(() => null) as ApiResult | null
      if (!response.ok || body?.status !== 'success') {
        throw new Error(body?.status === 'error' ? body.message : 'Disease analysis is unavailable. Check that the backend is running.')
      }
      setResult(body.prediction)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Disease analysis failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="page-heading">
      <span className="eyebrow">PLANT HEALTH</span>
      <h1>Plant disease detection</h1>
      <p>Upload a clear leaf photo for classification with the local crop disease model.</p>
    </div>
    <div className="diagnosis-layout">
      <section className="upload-card">
        <div className="card-heading"><span className="card-icon"><UploadCloud size={23} /></span><div><h2>Upload a leaf image</h2><p>JPG, PNG, or WEBP · Up to 10 MB</p></div></div>
        <label className="upload-zone" htmlFor="leaf-image">
          {preview ? <img className="preview-image" src={preview} alt="Selected leaf preview" /> : <><UploadCloud size={35} /><strong>Choose an image to analyze</strong><span>Click to browse files</span></>}
          <input ref={imageInput} id="leaf-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={select} />
        </label>
        {file && <div className="selected-file-row">
          <p className="selected-file" title={file.name}>{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p>
          <button type="button" className="remove-image-button" onClick={removeImage} disabled={busy} aria-label={`Remove ${file.name}`}><Trash2 size={15} />Remove image</button>
        </div>}
        {error && <div className="error-panel" role="alert"><AlertCircle size={17} />{error}</div>}
        <Button type="button" disabled={!file || busy} onClick={analyze} className="analyze-button"><Microscope size={17} />{busy ? 'Analyzing image…' : 'Analyze plant'}</Button>
      </section>
      <section className="result-card" aria-live="polite">
        <div className="card-heading"><span className="card-icon"><Microscope size={23} /></span><div><h2>Analysis result</h2><p>Classification from your local Keras model</p></div></div>
        {result ? <div className="diagnosis-result">
          <div className="result-badge"><CheckCircle2 size={17} />{result.healthy ? 'Healthy class predicted' : 'Analysis complete'}</div>
          <h3>{result.display_name}</h3>
          <div className="result-stats"><div><span>Model score</span><strong>{result.confidence.toFixed(1)}%</strong></div><div><span>Class</span><strong>{result.healthy ? 'Healthy' : 'Possible disease'}</strong></div></div>
          {result.confidence < 60 && <p className="bf-disease-caution">This image has a low model score. Try a clearer leaf photo and confirm the result locally.</p>}
          <h4>Top matches</h4>
          <ul className="bf-disease-matches">{result.top_predictions.map(match => <li key={match.class_name}><span>{match.display_name}</span><strong>{match.score.toFixed(1)}%</strong><div className="bf-disease-score-track"><i style={{ width: `${Math.max(0, Math.min(match.score, 100))}%` }} /></div></li>)}</ul>
          <p className="bf-fine-print">The model classifies images; it does not prescribe treatment. Confirm any diagnosis with a local agricultural expert before applying a remedy.</p>
        </div> : <div className="empty-result"><Microscope size={39} strokeWidth={1.3} /><strong>Your result will appear here</strong><p>Choose a clear photo of one leaf and run the analysis.</p></div>}
      </section>
    </div>
  </>
}
