'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import Layout from '@/components/Layout';
import {
  ArrowLeft, Globe, ExternalLink, Users, Target, Zap, BookOpen,
  Flag, Building2, Tag, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function APTDetailPage() {
  const params = useParams();
  const router = useRouter();
  const aptId = params.slug as string;

  const [apt, setApt] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAPTDetails();
  }, [aptId]);

  const fetchAPTDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/api/v1/apt/groups/${aptId}`);
      setApt(res.data);
    } catch (error: any) {
      console.error('Failed to fetch APT:', error);
      const msg = error?.response?.data?.detail || 'Failed to load APT details';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const getArray = (data: any) => {
    if (!data) return [];
    return Array.isArray(data) ? data : [];
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <div className="text-[#64748b] flex items-center gap-3">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-500 border-t-transparent"></div>
            Loading APT details...
          </div>
        </div>
      </Layout>
    );
  }

  if (error || !apt) {
    return (
      <Layout>
        <div className="max-w-4xl mx-auto px-4 py-6">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-[#94a3b8] hover:text-white transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to APT & Actors
          </button>
          <div className="bg-[#0d1b2e] border border-red-500/30 rounded-2xl p-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
            <h2 className="text-xl text-white font-semibold mb-2">APT Not Found</h2>
            <p className="text-[#94a3b8]">{error || 'The requested APT group could not be found'}</p>
          </div>
        </div>
      </Layout>
    );
  }

  const mitreId = apt.mitre_id?.replace('intrusion-set--', '') || '';
  const mitreUrl = `https://attack.mitre.org/groups/${mitreId}`;
  const aliases = getArray(apt.aliases);
  const targetIndustries = getArray(apt.target_industries);
  const techniques = getArray(apt.techniques);
  const software = getArray(apt.software);

  return (
    <Layout>
      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Back Button */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-[#94a3b8] hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to APT & Actors
        </button>

        {/* Header */}
        <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-6 mb-6">
          <h1 className="text-2xl font-bold text-white flex items-center gap-3 flex-wrap">
            {apt.name}
            {apt.status && (
              <span className={`text-xs px-3 py-1 rounded-full ${
                apt.status === 'Active' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                apt.status === 'Inactive' ? 'bg-gray-500/20 text-gray-400 border border-gray-500/30' :
                'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
              }`}>
                {apt.status}
              </span>
            )}
          </h1>
          <div className="flex items-center gap-4 mt-2 flex-wrap">
            {apt.origin && apt.origin !== 'Unknown' && (
              <span className="text-sm text-[#94a3b8] flex items-center gap-1">
                <Globe className="w-3 h-3 text-blue-400" />
                Origin: {apt.origin}
              </span>
            )}
            {mitreId && (
              <a
                href={mitreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                View on MITRE ATT&CK
              </a>
            )}
          </div>
        </div>

        {/* Aliases */}
        {aliases.length > 0 && (
          <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5 mb-5">
            <h3 className="text-white font-semibold flex items-center gap-2 mb-3">
              <Tag className="w-4 h-4 text-purple-400" /> Aliases
            </h3>
            <div className="flex flex-wrap gap-2">
              {aliases.map((alias: string) => (
                <span
                  key={alias}
                  className="px-3 py-1 bg-purple-500/10 border border-purple-500/20 rounded-md text-purple-400 text-sm"
                >
                  {alias}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Description */}
        {apt.description && (
          <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5 mb-5">
            <h3 className="text-white font-semibold flex items-center gap-2 mb-3">
              <BookOpen className="w-4 h-4 text-blue-400" /> Description
            </h3>
            <div className="text-[#94a3b8] text-sm leading-relaxed">
              {apt.description}
            </div>
          </div>
        )}

        {/* Target Industries */}
        {targetIndustries.length > 0 && (
          <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5 mb-5">
            <h3 className="text-white font-semibold flex items-center gap-2 mb-3">
              <Building2 className="w-4 h-4 text-green-400" /> Target Industries
            </h3>
            <div className="flex flex-wrap gap-2">
              {targetIndustries.map((industry: string) => (
                <span
                  key={industry}
                  className="px-3 py-1 bg-green-500/10 border border-green-500/20 rounded-md text-green-400 text-sm"
                >
                  {industry}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Techniques & Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {techniques.length > 0 && (
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold flex items-center gap-2 mb-3">
                <Target className="w-4 h-4 text-red-400" /> Techniques
              </h3>
              <div className="flex flex-wrap gap-2">
                {techniques.slice(0, 10).map((t: string) => (
                  <span
                    key={t}
                    className="px-2 py-1 bg-red-500/10 border border-red-500/20 rounded-md text-red-400 text-xs"
                  >
                    {t}
                  </span>
                ))}
                {techniques.length > 10 && (
                  <span className="text-xs text-[#64748b]">+{techniques.length - 10} more</span>
                )}
              </div>
            </div>
          )}

          {software.length > 0 && (
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold flex items-center gap-2 mb-3">
                <Zap className="w-4 h-4 text-yellow-400" /> Tools Used
              </h3>
              <div className="flex flex-wrap gap-2">
                {software.slice(0, 10).map((s: string) => (
                  <span
                    key={s}
                    className="px-2 py-1 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-yellow-400 text-xs"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* MITRE ATT&CK Link (Bottom) */}
        {mitreId && (
          <div className="mt-6 text-center">
            <a
              href={mitreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#0d1b2e] border border-[#1e3a5f] rounded-xl text-blue-400 hover:text-blue-300 hover:border-blue-500/50 transition-all"
            >
              <ExternalLink className="w-4 h-4" />
              View Full Profile on MITRE ATT&CK
            </a>
          </div>
        )}
      </div>
    </Layout>
  );
}
