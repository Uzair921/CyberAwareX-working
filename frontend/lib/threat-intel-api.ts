// frontend/lib/threat-intel-api.ts
import { api } from './api';

export interface ThreatIntelFilters {
  search?: string;
  severity?: 'critical' | 'high' | 'medium' | 'low';
  source?: string;
  darkwebOnly?: boolean;
  ransomwareOnly?: boolean;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'published_date' | 'severity' | 'source' | 'title';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface ThreatIntelStats {
  total_incidents: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  total_feeds: number;
  unread_feeds: number;
  darkweb_incidents: number;
  ransomware_incidents: number;
  recent_7_days: number;
  trend_pct: number;
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  severity: string;
  source: string;
  source_url: string;
  indicators: string[];
  mitigation: string;
  status: string;
  published_date: string;
  is_darkweb: boolean;
}

export interface Feed {
  id: string;
  title: string;
  summary: string;
  link: string;
  source: string;
  category: string;
  published_date: string;
  is_read: boolean;
}

export interface GeoAttackData {
  countries: Array<{ code: string; name: string; count: number; lat: number; lng: number }>;
  attacks: any[];
  flows: Array<{ id: string; source: string; target: string; severity: string; title: string }>;
  live_count: number;
  stats: {
    total_attacks: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    countries_affected: number;
    sources_used: string[];
    attack_types: Record<string, number>;
  };
}

class ThreatIntelAPI {
  private basePath = '/api/v1/threat-intel';

  // Fetch all stats
  async getStats(): Promise<ThreatIntelStats> {
    const response = await api.get(`${this.basePath}/stats`);
    return response.data;
  }

  // Fetch incidents with filters
  async getIncidents(filters: ThreatIntelFilters = {}): Promise<{ incidents: Incident[]; total: number }> {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.severity) params.set('severity', filters.severity);
    if (filters.source) params.set('source', filters.source);
    if (filters.darkwebOnly) params.set('darkweb_only', 'true');
    if (filters.ransomwareOnly) params.set('ransomware_only', 'true');
    if (filters.dateFrom) params.set('date_from', filters.dateFrom);
    if (filters.dateTo) params.set('date_to', filters.dateTo);
    if (filters.sortBy) params.set('sort_by', filters.sortBy);
    if (filters.sortOrder) params.set('sort_order', filters.sortOrder);
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.offset) params.set('offset', String(filters.offset));

    const response = await api.get(`${this.basePath}/incidents?${params}`);
    return response.data;
  }

  // Fetch incident by ID
  async getIncident(id: string): Promise<Incident> {
    const response = await api.get(`${this.basePath}/incident/${id}`);
    return response.data;
  }

  // Fetch feeds
  async getFeeds(filters: { search?: string; source?: string; category?: string; unreadOnly?: boolean; limit?: number; offset?: number } = {}): Promise<{ feeds: Feed[]; total: number }> {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.source) params.set('source', filters.source);
    if (filters.category) params.set('category', filters.category);
    if (filters.unreadOnly) params.set('unread_only', 'true');
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.offset) params.set('offset', String(filters.offset));

    const response = await api.get(`${this.basePath}/feeds?${params}`);
    return response.data;
  }

  // Fetch dark web incidents
  async getDarkWebIncidents(limit: number = 50): Promise<{ incidents: Incident[]; total: number }> {
    const response = await api.get(`${this.basePath}/darkweb?limit=${limit}`);
    return response.data;
  }

  // Fetch geo attack data
  async getGeoAttackData(hours: number = 24): Promise<GeoAttackData> {
    const response = await api.get(`/api/v1/geo/attack-data?hours=${hours}`);
    return response.data;
  }

  // Manual fetch from all sources
  async fetchAllSources(): Promise<{ new_incidents: number; new_feeds: number; total_incidents: number; total_feeds: number; sources_used: string[] }> {
    const response = await api.post(`${this.basePath}/fetch`);
    return response.data;
  }

  // OSINT IP lookup
  async lookupIP(ip: string): Promise<any> {
    const response = await api.get(`${this.basePath}/osint/ip/${encodeURIComponent(ip)}`);
    return response.data;
  }

  // OSINT Domain lookup
  async lookupDomain(domain: string): Promise<any> {
    const response = await api.get(`${this.basePath}/osint/domain/${encodeURIComponent(domain)}`);
    return response.data;
  }

  // Get incident report
  async getIncidentReport(id: string): Promise<{ incident: Incident; report: string }> {
    const response = await api.get(`${this.basePath}/incident/${id}/report`);
    return response.data;
  }
}

export const threatIntelAPI = new ThreatIntelAPI();
