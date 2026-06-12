'use client';

import { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Users,
  FileText,
  Target,
  TrendingUp,
  Sparkles,
  Shield,
  AlertCircle,
  BarChart3,
  LogOut
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

interface LayoutProps {
  children: ReactNode;
}

const navigation = [
  {
    title: "MAIN",
    items: [
      { name: "Dashboard", href: "/organizations", icon: LayoutDashboard },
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

export default function Layout({ children }: LayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="flex min-h-screen bg-[#0f172a]">
      {/* Sidebar */}
      <aside className="w-64 bg-[#0f172a] min-h-screen flex flex-col border-r border-[#1e293b] fixed left-0 top-0 bottom-0">
        <div className="p-5 border-b border-[#1e293b]">
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-[#3b82f6]" />
            <span className="text-white font-semibold text-lg">CyberAwareX</span>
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
                  const isActive = pathname === item.href;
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
          <div className="bg-[#1e293b] rounded-lg p-3 mb-3">
            <p className="text-[#64748b] text-xs">Super Admin</p>
            <p className="text-white text-sm font-medium truncate">admin@cyberawarex.com</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-2 w-full rounded-lg text-[#94a3b8] hover:bg-red-500/20 hover:text-red-500 transition-colors text-sm"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-64 overflow-auto">
        {children}
      </main>
    </div>
  );
}
