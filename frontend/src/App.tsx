import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
const Home = lazy(() => import('./pages/Home'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Auth = lazy(() => import('./pages/Auth'))
const Weather = lazy(() => import('./pages/Weather'))
const Disease = lazy(() => import('./pages/Disease'))
const CropRecommendation = lazy(() => import('./pages/CropRecommendation'))
const YieldPrediction = lazy(() => import('./pages/YieldPrediction'))
const CropPrices = lazy(() => import('./pages/CropPrices'))
import { About, CropCalendar, CropPlanning, Guide, Loan, SoilHealth } from './pages/FarmFeatures'
import { Assistant, FarmerNetwork, Feedback, Forum, Labour, LabourAlerts, Shopkeepers } from './pages/CommunityFeatures'
export default function App() { return <AppShell><Suspense fallback={<div className="loading-panel" role="status">Loading page…</div>}><Routes>
  <Route path="/" element={<Home/>}/><Route path="/dashboard" element={<Dashboard/>}/>
  <Route path="/login" element={<Auth key="login" mode="login"/>}/><Route path="/register" element={<Auth key="register" mode="register"/>}/>
  <Route path="/weather" element={<Weather/>}/><Route path="/disease" element={<Disease/>}/>
  <Route path="/crop-recommendation" element={<CropRecommendation/>}/><Route path="/soil-health" element={<SoilHealth/>}/>
  <Route path="/yield-prediction" element={<YieldPrediction/>}/><Route path="/crop-planning" element={<CropPlanning/>}/>
  <Route path="/crop-calendar" element={<CropCalendar/>}/><Route path="/prices" element={<CropPrices/>}/>
  <Route path="/loan" element={<Loan/>}/><Route path="/about" element={<About/>}/>
  <Route path="/organic" element={<Guide kind="organic"/>}/><Route path="/plantation" element={<Guide kind="plantation"/>}/>
  <Route path="/farmer-network" element={<FarmerNetwork/>}/><Route path="/shopkeepers" element={<Shopkeepers/>}/>
  <Route path="/labour" element={<Labour/>}/><Route path="/labour-alerts" element={<LabourAlerts/>}/>
  <Route path="/forum" element={<Forum/>}/><Route path="/assistant" element={<Assistant/>}/><Route path="/feedback" element={<Feedback/>}/>
  <Route path="*" element={<Navigate to="/" replace/>}/>
</Routes></Suspense></AppShell> }
