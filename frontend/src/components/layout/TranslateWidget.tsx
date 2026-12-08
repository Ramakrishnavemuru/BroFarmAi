import { useEffect, useState } from 'react'
import { Languages } from 'lucide-react'

type TranslateWindow=Window & {
  google?:{translate?:{TranslateElement:new(options:{pageLanguage:string;includedLanguages:string;autoDisplay:boolean},elementId:string)=>unknown}}
  googleTranslateElementInit?:()=>void
}
export function TranslateWidget() {
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    const browser=window as TranslateWindow
    browser.googleTranslateElementInit=()=>{
      if(browser.google?.translate?.TranslateElement && !document.querySelector('#google_translate_element select')) {
        new browser.google.translate.TranslateElement({
          pageLanguage:'en',
          includedLanguages:'hi,te,ta,kn,ml,mr,bn,gu,pa,or,en',
          autoDisplay:false
        },'google_translate_element')
      }
    }
    const existing=document.getElementById('brofarmai-translate-script')
    if(!existing){
      const script=document.createElement('script')
      script.id='brofarmai-translate-script'
      script.src='https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'
      script.async=true
      document.head.appendChild(script)
    } else if(browser.google?.translate?.TranslateElement) browser.googleTranslateElementInit()
  },[])
  return <div className="bf-translate"><button type="button" onClick={()=>setOpen(!open)} aria-expanded={open} aria-controls="google_translate_element"><Languages size={17}/> Translate</button><div id="google_translate_element" className={open?'is-open':''} aria-label="Choose a language"/></div>
}
