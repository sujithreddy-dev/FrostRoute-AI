import {
  House, LayoutDashboard, CloudSnow, Truck, PackageSearch, Route, Brain, ChartColumn,
} from 'lucide-react'

export const routes = [
  { path: '/', label: 'Home', icon: House },
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/winter-simulator', label: 'Winter Simulator', icon: CloudSnow },
  { path: '/fleet-management', label: 'Fleet Management', icon: Truck },
  { path: '/package-tracking', label: 'Package Tracking', icon: PackageSearch },
  { path: '/route-optimization', label: 'Route Optimization', icon: Route },
  { path: '/ai-insights', label: 'AI Insights', icon: Brain },
  { path: '/analytics', label: 'Analytics', icon: ChartColumn },
]
