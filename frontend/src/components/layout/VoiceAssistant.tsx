import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mic, MicOff } from 'lucide-react'

type RecognitionEvent={results:ArrayLike<ArrayLike<{transcript:string}>>}
type Recognition={
  lang:string
  onresult:((event:RecognitionEvent)=>void)|null
  onerror:(()=>void)|null
  onend:(()=>void)|null
  start:()=>void
  stop:()=>void
}
type RecognitionClass=new()=>Recognition
const commands:[string,string][]=[
  ['crop recommendation','/crop-recommendation'],['yield prediction','/yield-prediction'],
  ['crop planning','/crop-planning'],['crop prices','/prices'],['crop calendar','/crop-calendar'],
  ['labour','/labour'],['forum','/forum'],['assistant','/assistant'],['weather','/weather'],
  ['disease','/disease'],['organic','/organic'],['plantation','/plantation'],
  ['farmer','/farmer-network'],['shopkeeper','/shopkeepers'],['feedback','/feedback'],
  ['about','/about'],['login','/login'],['dashboard','/dashboard'],['home','/']
]
export function VoiceAssistant() {
  const navigate=useNavigate()
  const [active,setActive]=useState(false)
  const [status,setStatus]=useState('')
  const start=()=>{
    const browser=window as typeof window & {SpeechRecognition?:RecognitionClass;webkitSpeechRecognition?:RecognitionClass}
    const Constructor=browser.SpeechRecognition||browser.webkitSpeechRecognition
    if(!Constructor){setStatus('Voice recognition is not available in this browser.');return}
    const recognition=new Constructor()
    recognition.lang='en-IN'
    recognition.onresult=event=>{
      const spoken=event.results[0]?.[0]?.transcript.toLowerCase()||''
      const match=commands.find(([keyword])=>spoken.includes(keyword))
      if(match){navigate(match[1]);setStatus('Opened '+match[0]+'.')}
      else setStatus('I heard “'+spoken+'”. Try saying a page name.')
    }
    recognition.onerror=()=>{setActive(false);setStatus('Could not hear you. Please try again.')}
    recognition.onend=()=>setActive(false)
    setActive(true);setStatus('Listening…')
    try{recognition.start()}catch{setActive(false);setStatus('Microphone could not start.')}
  }
  return <div className="bf-voice"><button type="button" onClick={start} disabled={active} aria-label="Use voice navigation" title="Use voice navigation">{active?<MicOff size={17}/>:<Mic size={17}/>}</button>{status&&<span role="status">{status}</span>}</div>
}
