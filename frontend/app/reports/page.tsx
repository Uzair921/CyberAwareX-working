'use client';

import { BarChart3 } from 'lucide-react';

export default function ReportsPage() {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Reports</h1>
        <p className="text-[#64748b] mt-1">Generate and view security reports</p>
      </div>
      <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-8 text-center">
        <BarChart3 className="w-12 h-12 text-[#64748b] mx-auto mb-3" />
        <p className="text-white">No reports available</p>
        <p className="text-[#64748b] text-sm mt-1">Reports will appear here once generated</p>
      </div>
    </div>
  );
}
