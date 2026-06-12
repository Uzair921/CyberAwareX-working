import React from 'react';
import { Building2 } from 'lucide-react';

const RecentOrganizations: React.FC = () => {
  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <h3 className="text-lg font-semibold mb-4">Recent Organizations</h3>
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 hover:bg-gray-50 rounded">
          <div className="flex items-center space-x-3">
            <Building2 className="w-5 h-5 text-blue-600" />
            <div>
              <p className="font-medium">Tech Corp Inc.</p>
              <p className="text-sm text-gray-500">Added 2 days ago</p>
            </div>
          </div>
          <span className="text-sm text-gray-400">24 users</span>
        </div>
      </div>
    </div>
  );
};

export default RecentOrganizations;
