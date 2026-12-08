import { BadgeIndianRupee, CalendarDays, CloudSun, FlaskConical, Handshake, Leaf, MessageCircle, Microscope, Sprout, Store, Users, Wheat, BookOpen, type LucideIcon } from 'lucide-react'

export type ToolCategory = 'Planning' | 'Field health' | 'Market & network' | 'Guides'
export type FarmTool = {
  id: string
  label: string
  detail: string
  category: ToolCategory
  icon: LucideIcon
  href: string
  external?: boolean
  react?: boolean
  image: string
  imageAlt: string
}

export const categories: ToolCategory[] = ['Planning', 'Field health', 'Market & network', 'Guides']
export const tools: FarmTool[] = [
  { id: 'crop-recommendation', label: 'Crop recommendation', detail: 'Predict a crop with your trained model', category: 'Planning', icon: Sprout, href: '/crop-recommendation', react: true, image: '/media/crop.avif', imageAlt: 'Crops growing in carefully tended field plots' },
  { id: 'soil-health', label: 'Soil health', detail: 'Understand soil and fertilizer needs', category: 'Field health', icon: FlaskConical, href: '/soil-health', react: true, image: '/media/AgriActImg3.jpeg', imageAlt: 'Soil and a garden trowel ready for planting' },
  { id: 'yield-prediction', label: 'Yield prediction', detail: 'Estimate harvest outcomes', category: 'Planning', icon: Wheat, href: '/yield-prediction', react: true, image: '/media/yield.avif', imageAlt: 'Green crop field beneath a cloudy sky' },
  { id: 'disease-detection', label: 'Plant disease detection', detail: 'Classify a leaf photo with your local model', category: 'Field health', icon: Microscope, href: '/disease', react: true, image: '/media/disease.avif', imageAlt: 'Plant specialist inspecting a leaf' },
  { id: 'weather', label: 'Weather check', detail: 'Current conditions and forecast', category: 'Field health', icon: CloudSun, href: '/weather', react: true, image: '/media/weather.webp', imageAlt: 'Weather forecast displayed on a phone' },
  { id: 'crop-planning', label: 'Crop planning', detail: 'Plan the next growing cycle', category: 'Planning', icon: CalendarDays, href: '/crop-planning', react: true, image: '/media/soilimage1.png', imageAlt: 'Terraced farmland in a rural landscape' },
  { id: 'crop-calendar', label: 'Crop calendar', detail: 'Track seasonal activities', category: 'Planning', icon: CalendarDays, href: '/crop-calendar', react: true, image: '/media/AgriActImg2.jpeg', imageAlt: 'Golden crop field at sunset' },
  { id: 'farmer-network', label: 'Farmer network', detail: 'Connect with other farmers', category: 'Market & network', icon: Users, href: '/farmer-network', react: true, image: '/media/slide1.jpeg', imageAlt: 'Farmers working together outdoors' },
  { id: 'shopkeepers', label: 'Shopkeeper directory', detail: 'Find agricultural dealers', category: 'Market & network', icon: Store, href: '/shopkeepers', react: true, image: '/media/Swaraj-Harvester-Dealers.jpg', imageAlt: 'Agricultural harvesting equipment' },
  { id: 'organic', label: 'Organic farming', detail: 'Explore sustainable practices', category: 'Guides', icon: Leaf, href: '/organic', react: true, image: '/media/Plantation.avif', imageAlt: 'Green terraced fields in the mountains' },
  { id: 'plantation', label: 'Plantation guide', detail: 'Read field preparation guidance', category: 'Guides', icon: Sprout, href: '/plantation', react: true, image: '/media/crop.avif', imageAlt: 'Planted crop rows in a farm field' },
  { id: 'labour', label: 'Labour alerts', detail: 'Manage labour schedules', category: 'Planning', icon: Handshake, href: '/labour', react: true, image: '/media/AgriActImg1.jpeg', imageAlt: 'Field workers and a tractor during farm work' },
  { id: 'prices', label: 'Crop prices', detail: 'Browse commodity prices', category: 'Market & network', icon: BadgeIndianRupee, href: '/prices', react: true, image: '/media/slide2.jpeg', imageAlt: 'Fresh produce displayed at a market' },
  { id: 'forum', label: 'Farmer forum', detail: 'Join community discussions', category: 'Market & network', icon: MessageCircle, href: '/forum', react: true, image: '/media/Community.jpg', imageAlt: 'People holding young plants together' },
  { id: 'assistant', label: 'AI assistant', detail: 'Ask farming questions', category: 'Guides', icon: MessageCircle, href: '/assistant', react: true, image: '/media/Cropplan.jpg', imageAlt: 'Farmer using a tablet in a crop field' },
  { id: 'loan', label: 'Smart loan', detail: 'Review loan eligibility', category: 'Market & network', icon: BadgeIndianRupee, href: '/loan', react: true, image: '/media/AgriActImg2.jpeg', imageAlt: 'Harvest field in warm evening light' },
  { id: 'about', label: 'About BroFarmAi', detail: 'Learn about the platform', category: 'Guides', icon: BookOpen, href: '/about', react: true, image: '/media/hero-agricultural.jpg', imageAlt: 'Farmer working in a corn field' },
  { id: 'feedback', label: 'Feedback', detail: 'Share your experience', category: 'Guides', icon: MessageCircle, href: '/feedback', react: true, image: '/media/slide1.jpeg', imageAlt: 'People gathered for outdoor farm work' },
]
