'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import {
  LayoutDashboard,
  GraduationCap,
  Library,
  ClipboardList,
  Route, Building2, Users, GitBranch,
  Shield, Target, FileText, BarChart3, Brain,
  Settings, LogOut, Menu, X, Bell, Search,
  Database, Activity, AlertTriangle, Globe,
  Fingerprint, Bug, Rss, Bookmark, SlidersHorizontal,
  MapPin, Briefcase, CreditCard, Calendar, Clock,
  UserCheck, Award, Link as LinkIcon, Mail, Phone, Map,
  File, Tag, AlertCircle, CheckCircle, Zap,
  TrendingUp, TrendingDown, Minus, Plus,
  Eye, Edit, Trash2, ArrowLeft, ExternalLink,
  Network, BookOpen
} from 'lucide-react';
import toast from 'react-hot-toast';

interface MenuItem {
  name: string;
  icon: any;
  path: string;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
  visible: boolean;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = user?.role;
  const isSuperAdmin = role === 'super_admin';
  const isOrgAdmin = role === 'org_admin';

  // ✅ Single source of truth for menu
  const menuSections: MenuSection[] = [
    {
      title: 'MAIN',
      visible: true,
      items: [
        { name: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
        { name: 'Settings', icon: Settings, path: '/settings' },
      ]
    },
    {
      title: 'MY ORGANIZATION',
      visible: isOrgAdmin,
      items: [
        { name: 'Organization Profile', icon: Building2, path: '/organization-profile' },
        { name: 'Departments', icon: GitBranch, path: '/departments' },
        { name: 'Users', icon: Users, path: '/users' },
        { name: 'Assets', icon: Database, path: '/assets' },
        { name: 'Architecture', icon: Network, path: '/security-architecture' },
        { name: 'Frameworks', icon: BookOpen, path: '/security-frameworks' },
      ]
    },
    {
      title: 'TRAINING & AWARENESS',
      visible: isOrgAdmin || isSuperAdmin,
      items: [
        { name: 'Dashboard', icon: LayoutDashboard, path: '/training' },
      { name: 'Safety Check', icon: Shield, path: '/training/assessment' },
        { name: 'Library', icon: Library, path: '/training/library' },
        { name: 'Courses', icon: BookOpen, path: '/training/courses' },
      { name: 'Scenarios', icon: Target, path: '/training/scenarios' },
        { name: 'Quizzes', icon: ClipboardList, path: '/training/quizzes' },
        { name: 'My Learning', icon: GraduationCap, path: '/training/my' },
      { name: 'Assign', icon: Users, path: '/training/assign' },
      ]
    },
    {
      title: 'PHISHING',
      visible: isOrgAdmin,
      items: [
        { name: 'Templates', icon: FileText, path: '/phishing/templates' },
        { name: 'Campaigns', icon: Target, path: '/phishing/campaigns' },
        { name: 'Results', icon: BarChart3, path: '/phishing/results' },
        { name: 'AI Generator', icon: Brain, path: '/phishing/ai-generator' },
      ]
    },
    {
      title: 'THREAT INTEL',
      visible: isSuperAdmin || isOrgAdmin,
      items: [
        { name: 'Threat Intelligence', icon: Shield, path: '/threat-intel' },
      ]
    }
  ];

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard';
    return pathname?.startsWith(path);
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
    toast.success('Logged out');
  };

  // ✅ Render single sidebar
  const renderSidebar = () => (
    <aside className={`
      fixed top-0 left-0 z-40 h-screen w-56 bg-[#0F172A] border-r border-[#1F2937] 
      transition-transform duration-300 overflow-y-auto
      ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      ${mobileOpen ? 'translate-x-0' : 'md:translate-x-0'}
    `}>
      {/* Logo */}
      <div className="h-14 border-b border-[#1F2937] flex items-center px-4 gap-2 shrink-0 sticky top-0 bg-[#0F172A] z-10">
        <div className="w-7 h-7 rounded bg-[#2563EB]/20 border border-[#2563EB]/30 flex items-center justify-center">
          <Shield className="w-4 h-4 text-[#2563EB]" />
        </div>
        <span className="font-semibold text-sm tracking-tight">Defend Core One</span>
      </div>

      {/* Navigation */}
      <nav className="p-2">
        {menuSections.map((section, idx) => {
          if (!section.visible) return null;
          return (
            <div key={idx} className="mb-2">
              <div className="text-[10px] uppercase tracking-[0.14em] text-[#94A3B8] px-2 py-1.5">
                {section.title}
              </div>
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    className={`
                      flex items-center gap-2 h-8 px-2 rounded-md text-[11.5px] transition-colors
                      ${active
                        ? 'bg-[#2563EB]/10 text-[#E5E7EB] border-l-2 border-[#2563EB] -ml-[2px] pl-[10px]'
                        : 'text-[#94A3B8] hover:text-[#E5E7EB] hover:bg-[#1F2937]'
                      }
                    `}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="flex-1 truncate">{item.name}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="p-3 border-t border-[#1F2937] sticky bottom-0 bg-[#0F172A]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 flex items-center justify-center text-[10px] font-semibold text-[#2563EB]">
            {user?.full_name?.charAt(0) || user?.username?.charAt(0) || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-medium truncate">{user?.full_name || user?.username}</div>
            <div className="text-[10px] text-[#94A3B8] truncate">{user?.email}</div>
          </div>
          <button onClick={handleLogout} className="p-1.5 text-[#94A3B8] hover:text-[#E5E7EB] transition-colors">
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );

  // ✅ Render single header
  const renderHeader = () => (
    <header className="h-14 bg-[#0F172A] border-b border-[#1F2937] flex items-center px-4 gap-4 sticky top-0 z-30">
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="p-1.5 text-[#94A3B8] hover:text-[#E5E7EB] transition-colors hidden md:flex"
      >
        <Menu className="w-4 h-4" />
      </button>

      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="p-1.5 text-[#94A3B8] hover:text-[#E5E7EB] transition-colors md:hidden"
      >
        {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      <div className="flex-1 max-w-2xl">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            placeholder="Search organizations, users, threats..."
            className="w-full h-8 pl-9 pr-4 rounded-md bg-[#111827] border border-[#1F2937] text-xs text-[#E5E7EB] placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB]/60"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button className="relative p-1.5 text-[#94A3B8] hover:text-[#E5E7EB] transition-colors">
          <Bell className="w-4 h-4" />
          <span className="absolute top-0 right-0 w-1.5 h-1.5 bg-[#EF4444] rounded-full" />
        </button>
        <div className="w-px h-5 bg-[#1F2937]" />
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 flex items-center justify-center text-[10px] font-semibold text-[#2563EB]">
            {user?.full_name?.charAt(0) || user?.username?.charAt(0) || 'U'}
          </div>
          <div className="text-left leading-tight hidden sm:block">
            <div className="text-[11px] font-medium">{user?.full_name || user?.username}</div>
            <div className="text-[10px] text-[#94A3B8]">{user?.role?.replace('_', ' ').toUpperCase()}</div>
          </div>
        </div>
      </div>
    </header>
  );

  // ✅ Single Layout with proper structure
  return (
    <div className="min-h-screen bg-[#0B1120] text-[#E5E7EB]">
      {/* Sidebar */}
      {renderSidebar()}

      {/* Main Content Area */}
      <div className="md:ml-56 flex flex-col min-h-screen">
        {/* Header */}
        {renderHeader()}

        {/* Page Content */}
        <main className="flex-1 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
