'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { isSuperAdmin, isOrgAdmin, isEmployee } from '@/lib/permissions';
import {
  LayoutDashboard,
  Settings,
  Building2,
  Users,
  Server,
  Briefcase,
  Mail,
  FileText,
  BarChart3,
  Brain,
  Shield,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Target,
  Activity,
  ExternalLink,
  Copy,
  Link as LinkIcon
} from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
}

interface MenuItem {
  name: string;
  icon: any;
  path: string;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

export default function Layout({ children }: LayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    path: string;
    name: string;
  } | null>(null);
  
  const contextMenuRef = useRef<HTMLDivElement>(null);

  const role = user?.role;
  const allMenuSections: (MenuSection & { visible: boolean })[] = [
    {
      title: 'MAIN',
      visible: true,
      items: [
        { name: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
        { name: 'Settings', icon: Settings, path: '/settings' },
      ]
    },
    {
      title: 'ORGANIZATIONS',
      visible: isSuperAdmin(role),
      items: [
        { name: 'Organizations', icon: Building2, path: '/organizations' },
      ]
    },
    {
      title: 'MY ORGANIZATION',
      visible: isOrgAdmin(role),
      items: [
        { name: 'Organization Profile', icon: Briefcase, path: '/organization-profile' },
        { name: 'Departments', icon: Building2, path: '/departments' },
        { name: 'Users', icon: Users, path: '/users' },
        { name: 'Assets', icon: Server, path: '/assets' },
      ]
    },
    {
      title: 'PHISHING',
      visible: isOrgAdmin(role),
      items: [
        { name: 'Templates', icon: FileText, path: '/phishing/templates' },
        { name: 'Campaigns', icon: Target, path: '/phishing/campaigns' },
        { name: 'Results', icon: BarChart3, path: '/phishing/results' },
        { name: 'AI Generator', icon: Brain, path: '/phishing/ai-generator' },
      ]
    },
    {
      title: 'THREAT INTEL',
      visible: isSuperAdmin(role) || isOrgAdmin(role),
      items: [
        { name: 'Threat Intelligence', icon: Shield, path: '/threat-intel' },
      ]
    },
  ];

  const menuItems: MenuSection[] = allMenuSections.filter(s => s.visible);

  // Handle right-click on menu items
  const handleContextMenu = (e: React.MouseEvent, path: string, name: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      path: path,
      name: name
    });
  };

  // Handle click outside to close context menu
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Close context menu on scroll
  useEffect(() => {
    const handleScroll = () => setContextMenu(null);
    document.addEventListener('scroll', handleScroll);
    return () => document.removeEventListener('scroll', handleScroll);
  }, []);

  // Context menu actions
  const handleOpenInNewTab = (path: string) => {
    window.open(path, '_blank');
    setContextMenu(null);
  };

  const handleOpenInNewWindow = (path: string) => {
    window.open(path, '_blank', 'width=1200,height=800,menubar=yes,toolbar=yes,location=yes,status=yes,scrollbars=yes');
    setContextMenu(null);
  };

  const handleCopyLink = (path: string) => {
    const url = window.location.origin + path;
    navigator.clipboard.writeText(url).then(() => {
      // You could add a toast notification here
      console.log('Link copied:', url);
    }).catch(() => {
      // Fallback
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    });
    setContextMenu(null);
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const toggleMobile = () => {
    setMobileOpen(!mobileOpen);
  };

  return (
    <div className="flex h-screen bg-[#0f172a] overflow-hidden">
      {/* Mobile Menu Button */}
      <button
        onClick={toggleMobile}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-[#1e293b] rounded-lg text-white hover:bg-[#2d3748] transition-colors"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Sidebar */}
      <aside
        className={`
          bg-[#0f172a] border-r border-[#1e293b] transition-all duration-300 flex-shrink-0 overflow-y-auto
          ${sidebarCollapsed ? 'w-16' : 'w-64'}
          ${mobileOpen ? 'fixed inset-y-0 left-0 z-40 translate-x-0' : 'fixed inset-y-0 left-0 z-40 -translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-[#1e293b]">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2">
              <Shield className="w-6 h-6 text-[#3b82f6]" />
              <span className="text-white font-bold text-lg">CyberAwareX</span>
            </div>
          )}
          {sidebarCollapsed && (
            <Shield className="w-6 h-6 text-[#3b82f6] mx-auto" />
          )}
          <button
            onClick={toggleSidebar}
            className="hidden lg:flex p-1 hover:bg-[#1e293b] rounded-lg text-[#64748b] hover:text-white transition-colors"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Menu */}
        <div className="py-4 px-3">
          {menuItems.map((section, idx) => (
            <div key={idx} className="mb-4">
              {!sidebarCollapsed && (
                <p className="text-[10px] font-medium text-[#64748b] uppercase tracking-wider px-3 mb-2">
                  {section.title}
                </p>
              )}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const isActive = pathname === item.path || pathname?.startsWith(item.path + '/');
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.path}
                      onContextMenu={(e) => handleContextMenu(e, item.path, item.name)}
                      className="relative group"
                    >
                      <Link
                        href={item.path}
                        onClick={() => setMobileOpen(false)}
                        className={`
                          flex items-center gap-3 px-3 py-2 rounded-lg transition-all cursor-pointer
                          ${isActive 
                            ? 'bg-[#1e293b] text-white' 
                            : 'text-[#94a3b8] hover:bg-[#1e293b] hover:text-white'
                          }
                          ${sidebarCollapsed ? 'justify-center' : ''}
                        `}
                        title={sidebarCollapsed ? item.name : ''}
                      >
                        <Icon className={`w-5 h-5 ${isActive ? 'text-[#3b82f6]' : ''}`} />
                        {!sidebarCollapsed && <span className="text-sm">{item.name}</span>}
                      </Link>
                      {/* Right-click indicator */}
                      {!sidebarCollapsed && (
                        <div className="absolute right-2 top-1/2 transform -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <span className="text-[10px] text-[#64748b]">↗</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* User Info & Logout */}
        <div className="border-t border-[#1e293b] p-3 mt-auto">
          {!sidebarCollapsed ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#3b82f6] flex items-center justify-center text-white text-sm font-medium flex-shrink-0">
                  {user?.full_name?.charAt(0) || user?.username?.charAt(0) || 'U'}
                </div>
                <div className="min-w-0">
                  <p className="text-white text-sm font-medium truncate">{user?.full_name || user?.username || 'User'}</p>
                  <p className="text-[#64748b] text-xs truncate">{user?.email || 'user@email.com'}</p>
                </div>
              </div>
              <button
                onClick={logout}
                className="p-1.5 hover:bg-[#1e293b] rounded-lg text-[#64748b] hover:text-red-400 transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#3b82f6] flex items-center justify-center text-white text-sm font-medium">
                {user?.full_name?.charAt(0) || user?.username?.charAt(0) || 'U'}
              </div>
              <button
                onClick={logout}
                className="p-1.5 hover:bg-[#1e293b] rounded-lg text-[#64748b] hover:text-red-400 transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Context Menu */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed z-50 bg-[#1e293b] border border-[#334155] rounded-lg shadow-xl py-1 min-w-[200px]"
          style={{
            left: contextMenu.x,
            top: contextMenu.y,
          }}
        >
          <button
            onClick={() => handleOpenInNewTab(contextMenu.path)}
            className="w-full px-4 py-2 text-left text-sm text-white hover:bg-[#2d3748] transition-colors flex items-center gap-2"
          >
            <ExternalLink className="w-4 h-4" />
            Open in new tab
          </button>
          <button
            onClick={() => handleOpenInNewWindow(contextMenu.path)}
            className="w-full px-4 py-2 text-left text-sm text-white hover:bg-[#2d3748] transition-colors flex items-center gap-2"
          >
            <ExternalLink className="w-4 h-4" />
            Open in new window
          </button>
          <button
            onClick={() => handleCopyLink(contextMenu.path)}
            className="w-full px-4 py-2 text-left text-sm text-white hover:bg-[#2d3748] transition-colors flex items-center gap-2"
          >
            <Copy className="w-4 h-4" />
            Copy link address
          </button>
          <div className="border-t border-[#334155] my-1"></div>
          <button
            onClick={() => {
              const url = window.location.origin + contextMenu.path;
              navigator.clipboard.writeText(url);
              setContextMenu(null);
            }}
            className="w-full px-4 py-2 text-left text-sm text-[#64748b] hover:bg-[#2d3748] transition-colors flex items-center gap-2"
          >
            <LinkIcon className="w-4 h-4" />
            Copy link: {contextMenu.name}
          </button>
        </div>
      )}

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={toggleMobile}
        />
      )}

      {/* Main Content */}
      <main className={`
        flex-1 overflow-y-auto transition-all duration-300
        ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-64'}
        ${mobileOpen ? 'ml-0' : ''}
      `}>
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
