'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Users,
  Kanban,
  Megaphone,
  BarChart3,
  CheckSquare,
  Settings,
} from 'lucide-react'

const NAV = [
  { href: '/',            label: 'Dashboard',  icon: LayoutDashboard },
  { href: '/leads',       label: 'Leads',      icon: Users },
  { href: '/pipeline',    label: 'Pipeline',   icon: Kanban },
  { href: '/campaigns',   label: 'Campaigns',  icon: Megaphone },
  { href: '/analytics',   label: 'Analytics',  icon: BarChart3 },
  { href: '/tasks',       label: 'Tasks',      icon: CheckSquare },
  { href: '/settings',    label: 'Settings',   icon: Settings },
]

export default function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="w-56 shrink-0 border-r border-border bg-background flex flex-col h-screen sticky top-0">
      <div className="px-4 py-5 border-b border-border">
        <span className="font-semibold text-sm tracking-tight">CRM</span>
      </div>
      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active =
            href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors',
                active
                  ? 'bg-primary text-primary-foreground font-medium'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}
