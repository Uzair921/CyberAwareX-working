import React from 'react';
import { Activity, UserPlus, Building2, Users } from 'lucide-react';

const activities = [
  { id: 1, type: 'user', action: 'New user registered', time: '5 minutes ago', icon: UserPlus },
  { id: 2, type: 'org', action: 'Organization created', time: '1 hour ago', icon: Building2 },
  { id: 3, type: 'bulk', action: 'Bulk upload completed', time: '3 hours ago', icon: Users },
];

const ActivityFeed: React.FC = () => {
  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <h3 className="text-lg font-semibold mb-4">Recent Activity</h3>
      <div className="space-y-3">
        {activities.map((activity) => (
          <div key={activity.id} className="flex items-center space-x-3 p-2">
            <div className="p-2 bg-gray-100 rounded-full">
              <activity.icon className="w-4 h-4 text-gray-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">{activity.action}</p>
              <p className="text-xs text-gray-500">{activity.time}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ActivityFeed;
