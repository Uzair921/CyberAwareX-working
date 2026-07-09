'use client';

import { AlertCircle } from 'lucide-react';

export default function AlertsPage() {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Security Alerts</h1>
        <p className="text-[#64748b] mt-1">View security alerts and notifications</p>
      </div>
      <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-8 text-center">
        <AlertCircle className="w-12 h-12 text-[#64748b] mx-auto mb-3" />
        <p className="text-white">No alerts</p>
        <p className="text-[#64748b] text-sm mt-1">All systems operational</p>
      </div>
    </div>
  );
}
