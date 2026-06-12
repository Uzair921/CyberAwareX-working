import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, Users, Layers, MapPin } from 'lucide-react';

interface OrganizationCardProps {
  organization: any;
  index?: number;
}

const OrganizationCard: React.FC<OrganizationCardProps> = ({ organization }) => {
  return (
    <Link to={`/organizations/${organization.id}`}>
      <div className="bg-white rounded-lg shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden">
        <div className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-900 mb-1">
                {organization.name}
              </h3>
              <p className="text-sm text-gray-500">{organization.sector_category}</p>
            </div>
            <div className="p-2 bg-blue-50 rounded-lg">
              <Building2 className="w-5 h-5 text-blue-600" />
            </div>
          </div>
          
          <div className="mt-4 space-y-2">
            <div className="flex items-center text-sm text-gray-600">
              <MapPin className="w-4 h-4 mr-2" />
              {organization.country}
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <Users className="w-4 h-4 mr-2" />
              {organization.total_users || 0} employees
            </div>
            <div className="flex items-center text-sm text-gray-600">
              <Layers className="w-4 h-4 mr-2" />
              {organization.total_departments || 0} departments
            </div>
          </div>
          
          <div className="mt-4 pt-4 border-t border-gray-100">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
              {organization.sector_type}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default OrganizationCard;
