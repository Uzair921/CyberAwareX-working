'use client';

import { BarChart3 } from 'lucide-react';

export default function ResultsPage() {
  return (
    <div className="min-h-screen bg-[#0f172a]">
      <div className="max-w-[1200px] mx-auto px-6 py-8">
        <div className="mb-8 pb-4 border-b border-[#1e293b]">
          <h1 className="text-2xl font-semibold text-white">Campaign Results</h1>
          <p className="text-sm text-[#64748b] mt-1">View phishing campaign analytics</p>
        </div>

        <div className="bg-[#1e293b] border border-[#334155] rounded-lg p-8 text-center">
          <BarChart3 className="w-12 h-12 text-[#3b82f6] mx-auto mb-4" />
          <h3 className="text-white text-lg font-medium mb-2">Campaign Analytics</h3>
          <p className="text-[#64748b]">Run campaigns to see results here</p>
        </div>
      </div>
    </div>
  );
}
