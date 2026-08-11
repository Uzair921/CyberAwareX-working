'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import { isSuperAdmin, isOrgAdmin } from '@/lib/permissions';
import {
  Building2,
  Users,
  TrendingUp,
  Shield,
  Activity,
  Target,
  Server,
  AlertTriangle,
  Bug,
  Mail,
  Newspaper,
  Crosshair,
  ArrowRight,
  Loader2,
  RefreshCw,
} from 'lucide-react';

type DashData = {
  orgs?: { total_organizations: number; active_organizations: number };
  depts?: { total_departments: number; active_departments: number };
  users?: { total_users: number; active_users: number };
  assets?: number;
  ti?: {
    incidents: number;
    critical: number;
    feeds: number;
    sources: number;
  };
  phishing?: {
    campaigns: number;
    templates: number;
  };
  apt?: number;
};

export default function DashboardPage() {
  const { user } = useAuth();
  const role = user?.role;

  const [data, setData] = useState<DashData>({});
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    try {
      try {
        const healthRes = await api.get('/health');
        setApiHealthy(healthRes.data?.status === 'healthy' || healthRes.status === 200);
      } catch {
        setApiHealthy(false);
      }

      const next: DashData = {};

      if (isSuperAdmin(role)) {
        try {
          const res = await api.get('/api/v1/organizations/stats');
          next.orgs = res.data;
        } catch {
          /* ignore */
        }
      }

      if (isOrgAdmin(role) || isSuperAdmin(role)) {
        const settled = await Promise.allSettled([
          api.get('/api/v1/departments/stats'),
          api.get('/api/v1/users/stats'),
          api.get('/api/v1/assets/?limit=1'),
          api.get('/api/v1/threat-intel/stats'),
          api.get('/api/v1/threat-intel/incidents?limit=200'),
          api.get('/api/v1/threat-intel/feeds?limit=1'),
          api.get('/api/v1/campaigns/?limit=1'),
          api.get('/api/v1/templates/?limit=1'),
          api.get('/api/v1/apt/groups?limit=1'),
        ]);

        const val = (i: number) =>
          settled[i].status === 'fulfilled' ? (settled[i] as PromiseFulfilledResult<any>).value?.data : null;

        const dept = val(0);
        const users = val(1);
        const assets = val(2);
        const tiStats = val(3);
        const incidents = val(4);
        const feeds = val(5);
        const campaigns = val(6);
        const templates = val(7);
        const apt = val(8);

        if (dept) next.depts = dept;
        if (users) next.users = users;

        // assets: list or {total} or array
        if (assets) {
          if (typeof assets.total === 'number') next.assets = assets.total;
          else if (Array.isArray(assets)) next.assets = assets.length;
          else if (Array.isArray(assets.items)) next.assets = assets.items.length;
          else if (Array.isArray(assets.assets)) next.assets = assets.assets.length;
        }

        const incList = incidents?.incidents || (Array.isArray(incidents) ? incidents : []);
        const critical = incList.filter(
          (i: any) => String(i.severity || '').toLowerCase() === 'critical'
        ).length;

        next.ti = {
          incidents:
            tiStats?.total_incidents ??
            tiStats?.incidents ??
            incList.length ??
            0,
          critical: tiStats?.critical ?? critical,
          feeds: feeds?.total ?? feeds?.feeds?.length ?? tiStats?.feeds ?? 0,
          sources: tiStats?.sources ?? tiStats?.total_sources ?? 0,
        };

        next.phishing = {
          campaigns:
            campaigns?.total ??
            campaigns?.campaigns?.length ??
            (Array.isArray(campaigns) ? campaigns.length : 0),
          templates:
            templates?.total ??
            templates?.templates?.length ??
            (Array.isArray(templates) ? templates.length : 0),
        };

        next.apt = apt?.total ?? apt?.groups?.length ?? 0;
      }

      setData(next);
    } catch (e) {
      console.error('Dashboard fetch error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role]);

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 60000);
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64 gap-2 text-[#94A3B8]">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading dashboard…
        </div>
      </Layout>
    );
  }

  const cards = isSuperAdmin(role)
    ? [
        {
          title: 'Organizations',
          value: data.orgs?.total_organizations ?? 0,
          sub: `${data.orgs?.active_organizations ?? 0} active`,
          icon: Building2,
          color: 'text-[#60A5FA]',
          href: '/organizations',
        },
        {
          title: 'Threat actors (APT)',
          value: data.apt ?? 0,
          sub: 'MITRE-enriched',
          icon: Crosshair,
          color: 'text-[#F97316]',
          href: '/threat-intel/tabs?tab=actors',
        },
        {
          title: 'TI incidents',
          value: data.ti?.incidents ?? 0,
          sub: `${data.ti?.critical ?? 0} critical`,
          icon: AlertTriangle,
          color: 'text-[#EF4444]',
          href: '/threat-intel/tabs',
        },
        {
          title: 'News feeds',
          value: data.ti?.feeds ?? 0,
          sub: 'Threat intelligence',
          icon: Newspaper,
          color: 'text-[#EAB308]',
          href: '/threat-intel/tabs?tab=news',
        },
      ]
    : [
        {
          title: 'Departments',
          value: data.depts?.total_departments ?? 0,
          sub: `${data.depts?.active_departments ?? 0} active`,
          icon: Building2,
          color: 'text-[#60A5FA]',
          href: '/departments',
        },
        {
          title: 'Users',
          value: data.users?.total_users ?? 0,
          sub: `${data.users?.active_users ?? 0} active`,
          icon: Users,
          color: 'text-[#A78BFA]',
          href: '/users',
        },
        {
          title: 'Assets',
          value: data.assets ?? 0,
          sub: 'Inventory',
          icon: Server,
          color: 'text-[#22C55E]',
          href: '/assets',
        },
        {
          title: 'Critical threats',
          value: data.ti?.critical ?? 0,
          sub: `${data.ti?.incidents ?? 0} total incidents`,
          icon: AlertTriangle,
          color: 'text-[#EF4444]',
          href: '/threat-intel/tabs',
        },
      ];

  const secondary =
    isOrgAdmin(role) || isSuperAdmin(role)
      ? [
          {
            title: 'Phishing campaigns',
            value: data.phishing?.campaigns ?? 0,
            icon: Target,
            href: '/phishing/campaigns',
          },
          {
            title: 'Email templates',
            value: data.phishing?.templates ?? 0,
            icon: Mail,
            href: '/phishing/templates',
          },
          {
            title: 'APT groups',
            value: data.apt ?? 0,
            icon: Crosshair,
            href: '/threat-intel/tabs?tab=actors',
          },
          {
            title: 'Threat feeds',
            value: data.ti?.feeds ?? 0,
            icon: Newspaper,
            href: '/threat-intel/tabs?tab=news',
          },
        ]
      : [];

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#E5E7EB]">Dashboard</h1>
            <p className="text-[#94A3B8] mt-1 text-sm">
              Welcome back, {user?.full_name || user?.username || 'Admin'}!
            </p>
          </div>
          <button
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-[#1F2937] bg-[#111827] text-[#E5E7EB] hover:border-[#2563EB]/50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Primary stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="bg-[#111827] rounded-xl p-4 border border-[#1F2937] hover:border-[#2563EB]/50 transition-all group"
              >
                <div className="flex items-center justify-between mb-3">
                  <Icon className={`w-5 h-5 ${card.color}`} />
                  <ArrowRight className="w-3.5 h-3.5 text-[#64748B] opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <p className="text-2xl font-bold text-[#E5E7EB] tabular-nums">{card.value}</p>
                <p className="text-xs text-[#94A3B8] mt-0.5">{card.title}</p>
                <p className="text-[10px] text-[#64748B] mt-1">{card.sub}</p>
              </Link>
            );
          })}
        </div>

        {/* Secondary row */}
        {secondary.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {secondary.map((s) => {
              const Icon = s.icon;
              return (
                <Link
                  key={s.title}
                  href={s.href}
                  className="flex items-center gap-3 p-3 rounded-lg border border-[#1F2937] bg-[#0F172A]/60 hover:border-[#2563EB]/40 transition-colors"
                >
                  <div className="h-9 w-9 rounded-md bg-[#1F2937] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#94A3B8]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-lg font-semibold text-[#E5E7EB] tabular-nums leading-tight">
                      {s.value}
                    </p>
                    <p className="text-[10px] text-[#94A3B8] truncate">{s.title}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* System status */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#1F2937]">
            <h2 className="text-sm font-semibold text-[#E5E7EB] mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#2563EB]" />
              System status
            </h2>
            <div className="space-y-3">
              <div
                className={`flex items-center gap-3 p-3 rounded-lg border ${
                  apiHealthy
                    ? 'bg-emerald-500/5 border-emerald-500/20'
                    : 'bg-red-500/5 border-red-500/20'
                }`}
              >
                <Shield className={`w-5 h-5 ${apiHealthy ? 'text-emerald-500' : 'text-red-500'}`} />
                <div>
                  <p className="text-sm font-medium text-[#E5E7EB]">API server</p>
                  <p className={`text-xs ${apiHealthy ? 'text-emerald-500' : 'text-red-500'}`}>
                    {apiHealthy === null ? 'Checking…' : apiHealthy ? 'Operational' : 'Unreachable'}
                  </p>
                </div>
              </div>
              <div
                className={`flex items-center gap-3 p-3 rounded-lg border ${
                  apiHealthy
                    ? 'bg-emerald-500/5 border-emerald-500/20'
                    : 'bg-amber-500/5 border-amber-500/20'
                }`}
              >
                <Activity className={`w-5 h-5 ${apiHealthy ? 'text-emerald-500' : 'text-amber-500'}`} />
                <div>
                  <p className="text-sm font-medium text-[#E5E7EB]">Database</p>
                  <p className={`text-xs ${apiHealthy ? 'text-emerald-500' : 'text-amber-500'}`}>
                    {apiHealthy === null ? 'Checking…' : apiHealthy ? 'Connected' : 'Check API health'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick actions */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#1F2937]">
            <h2 className="text-sm font-semibold text-[#E5E7EB] mb-4">Quick actions</h2>
            <div className="grid grid-cols-2 gap-3">
              {isSuperAdmin(role) && (
                <Link
                  href="/organizations"
                  className="p-3 bg-[#0F172A] border border-[#1F2937] rounded-lg hover:border-[#2563EB]/40 transition-colors"
                >
                  <Building2 className="w-5 h-5 text-purple-400 mb-1" />
                  <p className="text-[#E5E7EB] text-sm font-medium">Organizations</p>
                  <p className="text-[#64748B] text-[10px]">Manage tenants</p>
                </Link>
              )}
              {(isOrgAdmin(role) || isSuperAdmin(role)) && (
                <>
                  <Link
                    href="/users"
                    className="p-3 bg-[#0F172A] border border-[#1F2937] rounded-lg hover:border-[#2563EB]/40 transition-colors"
                  >
                    <Users className="w-5 h-5 text-emerald-400 mb-1" />
                    <p className="text-[#E5E7EB] text-sm font-medium">Users</p>
                    <p className="text-[#64748B] text-[10px]">Employees & roles</p>
                  </Link>
                  <Link
                    href="/assets"
                    className="p-3 bg-[#0F172A] border border-[#1F2937] rounded-lg hover:border-[#2563EB]/40 transition-colors"
                  >
                    <Server className="w-5 h-5 text-sky-400 mb-1" />
                    <p className="text-[#E5E7EB] text-sm font-medium">Assets</p>
                    <p className="text-[#64748B] text-[10px]">Inventory & software</p>
                  </Link>
                  <Link
                    href="/threat-intel/tabs"
                    className="p-3 bg-[#0F172A] border border-[#1F2937] rounded-lg hover:border-[#2563EB]/40 transition-colors"
                  >
                    <Bug className="w-5 h-5 text-red-400 mb-1" />
                    <p className="text-[#E5E7EB] text-sm font-medium">Threat intel</p>
                    <p className="text-[#64748B] text-[10px]">ATT&CK · D3FEND · feeds</p>
                  </Link>
                  <Link
                    href="/phishing/campaigns"
                    className="p-3 bg-[#0F172A] border border-[#1F2937] rounded-lg hover:border-[#2563EB]/40 transition-colors"
                  >
                    <Target className="w-5 h-5 text-orange-400 mb-1" />
                    <p className="text-[#E5E7EB] text-sm font-medium">Phishing</p>
                    <p className="text-[#64748B] text-[10px]">Campaigns & training</p>
                  </Link>
                  <Link
                    href="/threat-intel/tabs?tab=actors"
                    className="p-3 bg-[#0F172A] border border-[#1F2937] rounded-lg hover:border-[#2563EB]/40 transition-colors"
                  >
                    <Crosshair className="w-5 h-5 text-amber-400 mb-1" />
                    <p className="text-[#E5E7EB] text-sm font-medium">APT profiles</p>
                    <p className="text-[#64748B] text-[10px]">MITRE groups</p>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Security posture strip */}
        {(isOrgAdmin(role) || isSuperAdmin(role)) && (
          <div className="rounded-xl border border-[#1F2937] bg-gradient-to-r from-[#111827] to-[#0F172A] p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-[#E5E7EB]">Security awareness posture</h3>
                <p className="text-[11px] text-[#94A3B8] mt-1 max-w-xl">
                  Org inventory + threat intelligence + phishing simulations in one place. Use TI
                  actors for ATT&amp;CK/D3FEND-informed training templates.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/threat-intel/tabs"
                  className="px-3 py-1.5 text-xs rounded-md bg-[#2563EB] text-white hover:bg-[#2563EB]/90"
                >
                  Open Threat Intelligence
                </Link>
                <Link
                  href="/phishing/templates"
                  className="px-3 py-1.5 text-xs rounded-md border border-[#1F2937] text-[#E5E7EB] hover:border-[#2563EB]/50"
                >
                  Templates
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
