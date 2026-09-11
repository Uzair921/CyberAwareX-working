'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Users,
  Mail,
  FileText,
  BarChart3,
  Sparkles,
  Shield,
  Target,
  Activity,
  AlertCircle,
  TrendingUp,
  Network,
  BookOpen,
} from 'lucide-react';

const navigation = [
  {
    title: "MAIN",
    items: [
      { name: "Dashboard", href: "/", icon: LayoutDashboard },
      { name: "Architecture", href: "/security-architecture", icon: Network },
      { name: "Frameworks", href: "/security-frameworks", icon: BookOpen },
    ]
  },
  {
    title: "ORGANIZATIONS",
    items: [
      { name: "Organizations", href: "/organizations", icon: Building2 },
      { name: "Users", href: "/users", icon: Users },
    ]
  },
  {
    title: "PHISHING",
    items: [
      { name: "Dashboard", href: "/phishing", icon: Activity },
      { name: "Templates", href: "/phishing/templates", icon: FileText },
      { name: "Campaigns", href: "/phishing/campaigns", icon: Target },
      { name: "Results", href: "/phishing/results", icon: TrendingUp },
      { name: "AI Generator", href: "/phishing/ai-generator", icon: Sparkles },
    ]
  },
  {
    title: "SECURITY",
    items: [
      { name: "Alerts", href: "/alerts", icon: AlertCircle },
      { name: "Reports", href: "/reports", icon: BarChart3 },
    ]
  }
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-[#0f172a] min-h-screen flex flex-col border-r border-[#1e293b]">
      <div className="p-5 border-b border-[#1e293b]">
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-[#3b82f6]" />
          <span className="text-white font-semibold text-lg">Defend Core One</span>
        </div>
        <p className="text-[#64748b] text-xs mt-1">Enterprise Security</p>
      </div>

      <nav className="flex-1 p-4 space-y-6 overflow-y-auto">
        {navigation.map((section) => (
          <div key={section.title}>
            <h3 className="text-[#64748b] text-xs font-semibold mb-2 px-3">
              {section.title}
            </h3>
            <div className="space-y-1">
              {section.items.map((item) => {
                const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                      isActive
                        ? 'bg-[#1e293b] text-[#3b82f6]'
                        : 'text-[#94a3b8] hover:bg-[#1e293b] hover:text-white'
                    }`}
                  >
                    <item.icon className="w-4 h-4" />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-[#1e293b]">
        <div className="bg-[#1e293b] rounded-lg p-3">
          <p className="text-[#64748b] text-xs">Super Admin</p>
          <p className="text-white text-sm font-medium truncate">admin@defendcoreone.com</p>
        </div>
      </div>
    </aside>
  );
}
