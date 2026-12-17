import {
  House, LayoutDashboard, CloudSnow, Truck, PackageSearch, Route, Brain, ChartColumn,
} from 'lucide-react'

export const routes = [
  { path: '/', label: 'Home', icon: House },
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/winter-simulator', label: 'Winter Simulator', icon: CloudSnow },
  { path: '/fleet', label: 'Fleet Management', icon: Truck },
  { path: '/packages', label: 'Package Tracking', icon: PackageSearch },
  { path: '/optimization', label: 'Route Optimization', icon: Route },
  { path: '/ai-insights', label: 'AI Insights', icon: Brain },
  { path: '/analytics', label: 'Analytics', icon: ChartColumn },
]
