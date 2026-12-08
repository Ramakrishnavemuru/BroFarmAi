import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { CloudSun, Home, Leaf, Menu, Microscope, Moon, Sun, X, LayoutDashboard, LogOut, LogIn, MessageCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { Button } from '../ui/button'
import { VoiceAssistant } from './VoiceAssistant'
import { TranslateWidget } from './TranslateWidget'

const nav = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/weather', label: 'Weather', icon: CloudSun },
  { to: '/disease', label: 'Disease detection', icon: Microscope },
  { to: '/assistant', label: 'AI assistant', icon: MessageCircle },
]
export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [menu, setMenu] = useState(false)
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('theme', dark ? 'dark' : 'light') }, [dark])
  return <div className="app-shell">
    <aside className={`sidebar ${menu ? 'sidebar-open' : ''}`}>
      <div className="brand"><span className="bf-brand-mark"><Leaf size={22}/></span><div><strong>BroFarmAi</strong><small>Grow with confidence</small></div><button className="mobile-close" onClick={() => setMenu(false)} aria-label="Close menu"><X size={20}/></button></div>
      <p className="nav-caption">WORKSPACE</p>
      <nav aria-label="Main navigation">{nav.map(item => <NavLink onClick={() => setMenu(false)} key={item.to} to={item.to} end={item.to === '/'} className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}><item.icon size={18}/>{item.label}</NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-note"><Leaf size={18}/><span>Practical tools for every growing season.</span></div><TranslateWidget/><button className="theme-action" onClick={() => setDark(!dark)}>{dark ? <Sun size={18}/> : <Moon size={18}/>} {dark ? 'Light appearance' : 'Dark appearance'}</button></div>
    </aside>
    {menu && <button className="menu-backdrop" onClick={() => setMenu(false)} aria-label="Close menu"/>}
    <div className="main-column"><header className="topbar"><button className="menu-button" onClick={() => setMenu(true)} aria-label="Open menu"><Menu size={21}/></button><span className="topbar-title">Better farming starts with better decisions.</span><div className="topbar-actions"><VoiceAssistant/>{loading ? null : user ? <><span className="user-email">{user.username}</span><Button variant="ghost" onClick={async () => { await logout(); navigate('/') }}><LogOut size={17}/> Sign out</Button></> : <Button asChild variant="secondary"><Link to="/login"><LogIn size={17}/> Sign in</Link></Button>}</div></header><main className="page-content">{children}</main></div>
  </div>
}
