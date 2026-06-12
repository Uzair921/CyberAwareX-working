'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { Sparkles, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AIGeneratorPage() {
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async () => {
    setGenerating(true);
    toast.info('AI Generator coming soon!');
    setGenerating(false);
  };

  return (
    <div className="min-h-screen bg-[#0f172a]">
      <div className="max-w-[1200px] mx-auto px-6 py-8">
        <div className="mb-8 pb-4 border-b border-[#1e293b]">
          <h1 className="text-2xl font-semibold text-white">AI Template Generator</h1>
          <p className="text-sm text-[#64748b] mt-1">Generate phishing templates using AI</p>
        </div>

        <div className="bg-[#1e293b] border border-[#334155] rounded-lg p-8 text-center">
          <Sparkles className="w-12 h-12 text-[#3b82f6] mx-auto mb-4" />
          <h3 className="text-white text-lg font-medium mb-2">AI Template Generator</h3>
          <p className="text-[#64748b] mb-6">Generate professional phishing templates using artificial intelligence</p>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="px-6 py-2 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] transition-colors"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> : <Sparkles className="w-4 h-4 inline mr-2" />}
            Generate Templates
          </button>
        </div>
      </div>
    </div>
  );
}
