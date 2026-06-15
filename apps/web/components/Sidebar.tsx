'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Megaphone, Users, UserCircle,
  BarChart3, Sparkles, Settings, Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

const navItems = [
  { href: '/dashboard',            label: 'Overview',     icon: LayoutDashboard },
  { href: '/dashboard/campaigns',   label: 'Campaigns',    icon: Megaphone },
  { href: '/dashboard/audiences',   label: 'Audiences',    icon: Users },
  { href: '/dashboard/customers',   label: 'Customers',    icon: UserCircle },
  { href: '/dashboard/analytics',   label: 'Analytics',    icon: BarChart3 },
  { href: '/dashboard/strategist',  label: 'AI Strategist', icon: Sparkles },
  { href: '/dashboard/reports',     label: 'Reports',      icon: Zap },
  { href: '/dashboard/settings',    label: 'Settings',     icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-[240px] h-screen flex flex-col bg-black/40 backdrop-blur-xl border-r border-primary-500/10 flex-shrink-0 relative z-20">
      {/* Logo */}
      <div className="px-5 py-6 border-b border-white/5">
        <Link href="/dashboard" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center shadow-glow group-hover:shadow-[0_0_20px_rgba(139,92,246,0.5)] transition-all duration-300">
            <Zap className="w-4 h-4 text-white" fill="white" />
          </div>
          <div>
            <span className="font-bold text-base text-text-primary tracking-tight">ReachIQ</span>
            <div className="text-[10px] text-text-secondary leading-none">AI Customer Platform</div>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));

          return (
            <Link key={item.href} href={item.href}>
              <motion.div
                className={clsx(
                  'sidebar-item relative',
                  isActive && 'active'
                )}
                whileHover={{ x: 2 }}
                transition={{ duration: 0.15 }}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active"
                    className="absolute inset-0 bg-primary-500/10 border border-primary-500/20 rounded-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)]"
                    initial={false}
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                )}
                <Icon className="w-4 h-4 relative z-10 flex-shrink-0" />
                <span className="relative z-10 text-sm">{item.label}</span>
                {item.href === '/strategist' && (
                  <span className="ml-auto relative z-10 px-1.5 py-0.5 bg-primary-500 text-white text-[10px] font-semibold rounded-full shadow-[0_0_10px_rgba(139,92,246,0.4)] animate-pulse">
                    AI
                  </span>
                )}
              </motion.div>
            </Link>
          );
        })}
      </nav>

      {/* Bottom: User profile */}
      <div className="p-3 border-t border-white/5">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 cursor-pointer transition-colors border border-transparent hover:border-white/5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 shadow-sm">
            M
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-text-primary truncate">Marketing Team</div>
            <div className="text-xs text-text-secondary truncate">Pro Plan</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
