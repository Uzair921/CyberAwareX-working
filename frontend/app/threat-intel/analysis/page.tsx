// frontend/app/threat-intel/analysis/page.tsx
'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import {
  Upload, Search, FileText, Globe, Hash, Link2, Mail,
  Shield, AlertTriangle, CheckCircle, X, Loader2,
  Download, Copy, ExternalLink, Database, Server,
  Cloud, Wifi, Lock, Key, File, Folder, Image,
  Video, Music, Archive, Code, FileJson, FileSpreadsheet,
  FileWord, FilePdf, FileImage, Film, Headphones,
  Clock, ArrowLeft, Link, Check
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

type IOCType = 'ip' | 'domain' | 'hash' | 'url' | 'email';

interface AnalysisResult {
  ioc: string;
  type: IOCType;
  verdict: 'clean' | 'suspicious' | 'malicious';
  score: number;
  sources: {
    virustotal?: any;
    abuseipdb?: any;
    ipinfo?: any;
    urlscan?: any;
    greynoise?: any;
  };
  summary: string;
  tags: string[];
  recommendations: string[];
  timestamp: string;
}

export default function IOCAnalysisPage() {
  const router = useRouter();
  const [inputType, setInputType] = useState<IOCType>('ip');
  const [inputValue, setInputValue] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analysisHistory, setAnalysisHistory] = useState<AnalysisResult[]>([]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const analyzeIOC = async () => {
    const value = inputValue.trim();
    if (!value && !file) {
      toast.error('Please enter an IOC or upload a file');
      return;
    }

    setLoading(true);
    try {
      let iocValue = value;
      let iocType = inputType;

      // Auto-detect type if URL
      if (value.startsWith('http://') || value.startsWith('https://')) {
        iocType = 'url';
        try {
          const url = new URL(value);
          iocValue = url.hostname;
        } catch {
          // Keep as is
        }
      }

      let results: any = {};
      
      if (iocType === 'ip' || iocType === 'url') {
        try {
          const ipRes = await api.get(`/api/v1/threat-intel/osint/ip/${encodeURIComponent(iocValue)}`);
          results = { ...results, ...ipRes.data };
        } catch (e) {
          try {
            const domainRes = await api.get(`/api/v1/threat-intel/osint/domain/${encodeURIComponent(iocValue)}`);
            results = { ...results, ...domainRes.data };
          } catch (e2) {
            // Try IPInfo fallback
            try {
              const ipinfoRes = await api.get(`/api/v1/threat-intel/osint/ip/${encodeURIComponent(iocValue)}`);
              results = { ...results, ...ipinfoRes.data };
            } catch (e3) {
              toast.error('No data found for this IOC');
              setLoading(false);
              return;
            }
          }
        }
      } else {
        try {
          const domainRes = await api.get(`/api/v1/threat-intel/osint/domain/${encodeURIComponent(iocValue)}`);
          results = { ...results, ...domainRes.data };
        } catch (e) {
          toast.error('No data found for this IOC');
          setLoading(false);
          return;
        }
      }

      // Build result object
      const result: AnalysisResult = {
        ioc: value,
        type: iocType,
        verdict: results.verdict || 'clean',
        score: results.threat_score || 0,
        sources: {
          abuseipdb: results.abuseipdb,
          ipinfo: results.ipinfo,
          virustotal: results.virustotal,
          urlscan: results.urlscan,
          greynoise: results.greynoise,
        },
        summary: '',
        tags: [],
        recommendations: [],
        timestamp: new Date().toISOString()
      };

      // Calculate score if not provided
      if (!result.score) {
        let score = 0;
        if (result.sources.abuseipdb?.abuse_score) {
          score += result.sources.abuseipdb.abuse_score / 10;
        }
        if (result.sources.virustotal?.malicious) {
          score += result.sources.virustotal.malicious * 10;
        }
        if (result.sources.greynoise?.classification === 'malicious') {
          score += 30;
        }
        result.score = Math.min(score, 100);
        result.verdict = result.score >= 70 ? 'malicious' : result.score >= 30 ? 'suspicious' : 'clean';
      }

      // Generate summary
      const parts = [];
      if (result.sources.virustotal) {
        parts.push(`VirusTotal: ${result.sources.virustotal.malicious || 0} malicious detections`);
      }
      if (result.sources.abuseipdb) {
        parts.push(`AbuseIPDB: ${result.sources.abuseipdb.abuse_score || 0}% abuse score`);
      }
      if (result.sources.ipinfo) {
        parts.push(`Location: ${result.sources.ipinfo.city || ''} ${result.sources.ipinfo.country || ''}`);
      }
      if (result.sources.greynoise) {
        parts.push(`GreyNoise: ${result.sources.greynoise.classification || 'unknown'}`);
      }
      result.summary = parts.join(' • ') || 'No threat intelligence data available';

      // Generate tags
      if (result.sources.virustotal?.malicious > 0) result.tags.push('Malware');
      if (result.sources.abuseipdb?.abuse_score > 50) result.tags.push('Suspicious IP');
      if (result.sources.abuseipdb?.abuse_score > 80) result.tags.push('Malicious IP');
      if (result.sources.virustotal?.suspicious > 2) result.tags.push('Suspicious');
      if (result.sources.greynoise?.classification === 'malicious') result.tags.push('⚠️ GreyNoise Malicious');
      if (result.verdict === 'malicious') result.tags.push('⚠️ Blocked');
      if (result.verdict === 'suspicious') result.tags.push('🔍 Monitor');

      // Generate recommendations
      if (result.verdict === 'malicious') {
        result.recommendations = [
          '🚫 Block immediately at firewall level',
          '📋 Add to threat intelligence feeds',
          '🔍 Search for related IOCs in your environment',
          '📊 Check logs for any past connections',
          '🛡️ Isolate affected systems if compromised'
        ];
      } else if (result.verdict === 'suspicious') {
        result.recommendations = [
          '👁️ Monitor for any suspicious activity',
          '📊 Review logs for past connections',
          '⚖️ Consider blocking as precautionary measure',
          '🔍 Investigate further if sensitive systems are involved'
        ];
      } else {
        result.recommendations = [
          '✅ Appears clean based on available data',
          '📋 No action required at this time',
          '👁️ Continue monitoring for changes'
        ];
      }

      setResult(result);
      setAnalysisHistory(prev => [result, ...prev].slice(0, 10));
      toast.success('Analysis complete!');
    } catch (error) {
      console.error('Analysis error:', error);
      toast.error('Analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getVerdictColor = (verdict: string) => {
    switch (verdict) {
      case 'malicious': return 'text-red-400 bg-red-500/10 border-red-500/30';
      case 'suspicious': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      default: return 'text-green-400 bg-green-500/10 border-green-500/30';
    }
  };

  const getVerdictIcon = (verdict: string) => {
    switch (verdict) {
      case 'malicious': return <AlertTriangle className="w-5 h-5" />;
      case 'suspicious': return <AlertTriangle className="w-5 h-5" />;
      default: return <CheckCircle className="w-5 h-5" />;
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto p-6 space-y-6">
      {/* Back Button */}
      <button 
        onClick={() => router.push('/threat-intel')} 
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </button>

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-purple-500/10 rounded-xl border border-purple-500/20">
          <Search className="w-6 h-6 text-purple-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">IOC Analysis & Lookup</h1>
          <p className="text-muted-foreground text-sm">Analyze IPs, Domains, Hashes, URLs and files against multiple threat intelligence sources</p>
        </div>
      </div>

      {/* Search Input */}
      <div className="bg-panel border border-border rounded-2xl p-6">
        <div className="flex flex-col md:flex-row gap-4">
          <select
            value={inputType}
            onChange={(e) => setInputType(e.target.value as IOCType)}
            className="px-4 py-2.5 bg-muted border border-border rounded-xl text-muted-foreground text-sm focus:outline-none focus:border-primary"
          >
            <option value="ip">🌐 IP Address</option>
            <option value="domain">🏷️ Domain</option>
            <option value="hash">🔑 Hash (MD5/SHA1/SHA256)</option>
            <option value="url">🔗 URL</option>
            <option value="email">📧 Email</option>
          </select>

          <input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={`Enter ${inputType} to analyze... (e.g. https://example.com)`}
            className="flex-1 px-4 py-2.5 bg-muted border border-border rounded-xl text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:border-primary"
            onKeyDown={(e) => e.key === 'Enter' && analyzeIOC()}
          />

          <button
            onClick={analyzeIOC}
            disabled={loading}
            className="px-6 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-medium transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {loading ? 'Analyzing...' : 'Analyze'}
          </button>
        </div>

        {/* File Upload */}
        <div className="mt-4 flex items-center gap-4">
          <label className="flex items-center gap-2 px-4 py-2.5 bg-muted border border-border rounded-xl cursor-pointer hover:border-primary transition-all">
            <Upload className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Upload File</span>
            <input
              type="file"
              className="hidden"
              onChange={handleFileUpload}
              accept=".*"
            />
          </label>
          {file && (
            <div className="flex items-center gap-2 px-3 py-2 bg-muted border border-green-500/20 rounded-lg">
              <File className="w-4 h-4 text-green-400" />
              <span className="text-sm text-muted-foreground">{file.name}</span>
              <button onClick={() => setFile(null)} className="text-muted-foreground hover:text-red-400 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-5">
          {/* Verdict Card */}
          <div className={`rounded-2xl border p-6 ${getVerdictColor(result.verdict)}`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-current/10">
                  {getVerdictIcon(result.verdict)}
                </div>
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="text-xl font-bold text-foreground font-mono truncate max-w-md">{result.ioc}</h2>
                    <span className={`text-xs px-3 py-1 rounded-full ${getVerdictColor(result.verdict)}`}>
                      {result.verdict.toUpperCase()}
                    </span>
                    <span className="text-xs px-2 py-1 bg-muted rounded-full text-muted-foreground">
                      {result.type}
                    </span>
                    <span className="text-xs px-2 py-1 bg-muted rounded-full text-muted-foreground">
                      Score: {result.score}/100
                    </span>
                  </div>
                  <p className="text-sm opacity-75 mt-1">{result.summary}</p>
                  {result.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {result.tags.map((tag, i) => (
                        <span key={i} className="px-2 py-0.5 bg-white/10 rounded-full text-xs">{tag}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold">{result.score}</div>
                <div className="text-xs opacity-75">Threat Score</div>
              </div>
            </div>
          </div>

          {/* Source Results Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {result.sources.abuseipdb && (
              <div className="bg-panel border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Globe className="w-4 h-4 text-red-400" />
                  <h4 className="text-foreground font-semibold text-sm">AbuseIPDB</h4>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Abuse Score</span>
                    <span className="text-foreground font-bold">{result.sources.abuseipdb.abuse_score || 0}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Country</span>
                    <span className="text-foreground">{result.sources.abuseipdb.country || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">ISP</span>
                    <span className="text-foreground text-sm truncate max-w-[120px]">{result.sources.abuseipdb.isp || 'Unknown'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Total Reports</span>
                    <span className="text-foreground">{result.sources.abuseipdb.total_reports || 0}</span>
                  </div>
                </div>
              </div>
            )}

            {result.sources.virustotal && (
              <div className="bg-panel border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Shield className="w-4 h-4 text-green-400" />
                  <h4 className="text-foreground font-semibold text-sm">VirusTotal</h4>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-red-400 font-bold">{result.sources.virustotal.malicious || 0}</div>
                    <div className="text-xs text-muted-foreground">Malicious</div>
                  </div>
                  <div>
                    <div className="text-yellow-400 font-bold">{result.sources.virustotal.suspicious || 0}</div>
                    <div className="text-xs text-muted-foreground">Suspicious</div>
                  </div>
                  <div>
                    <div className="text-green-400 font-bold">{result.sources.virustotal.harmless || 0}</div>
                    <div className="text-xs text-muted-foreground">Clean</div>
                  </div>
                </div>
                {result.sources.virustotal.registrar && (
                  <div className="mt-2 text-xs text-muted-foreground">Registrar: {result.sources.virustotal.registrar}</div>
                )}
              </div>
            )}

            {result.sources.ipinfo && (
              <div className="bg-panel border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Server className="w-4 h-4 text-blue-400" />
                  <h4 className="text-foreground font-semibold text-sm">IPInfo</h4>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Location</span>
                    <span className="text-foreground text-sm truncate max-w-[120px]">
                      {result.sources.ipinfo.city || ''} {result.sources.ipinfo.country || ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Organization</span>
                    <span className="text-foreground text-sm truncate max-w-[120px]">{result.sources.ipinfo.org || 'Unknown'}</span>
                  </div>
                </div>
              </div>
            )}

            {result.sources.greynoise && (
              <div className="bg-panel border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Wifi className="w-4 h-4 text-gray-400" />
                  <h4 className="text-foreground font-semibold text-sm">GreyNoise</h4>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Classification</span>
                    <span className={`text-foreground font-bold ${
                      result.sources.greynoise.classification === 'malicious' ? 'text-red-400' :
                      result.sources.greynoise.classification === 'suspicious' ? 'text-yellow-400' : 'text-green-400'
                    }`}>
                      {result.sources.greynoise.classification || 'Unknown'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Noise</span>
                    <span className="text-foreground">{result.sources.greynoise.noise ? 'Yes' : 'No'}</span>
                  </div>
                  {result.sources.greynoise.name && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground text-sm">Name</span>
                      <span className="text-foreground text-sm truncate max-w-[120px]">{result.sources.greynoise.name}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Recommendations */}
          {result.recommendations.length > 0 && (
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h4 className="text-foreground font-semibold mb-3 flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-400" />
                Recommendations
              </h4>
              <ul className="space-y-2">
                {result.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-3 text-muted-foreground text-sm">
                    <span className="w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* History */}
      {analysisHistory.length > 0 && (
        <div className="bg-panel border border-border rounded-2xl p-5">
          <h4 className="text-foreground font-semibold mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            Recent Analysis
          </h4>
          <div className="space-y-2">
            {analysisHistory.slice(0, 5).map((item, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-surface-2 rounded-xl hover:bg-surface-2/70 transition-colors">
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs ${getVerdictColor(item.verdict)}`}>
                    {item.verdict}
                  </span>
                  <span className="text-foreground font-mono text-sm truncate max-w-[200px]">{item.ioc}</span>
                  <span className="text-xs text-muted-foreground">{item.type}</span>
                </div>
                <span className="text-xs text-muted-foreground">Score: {item.score}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
