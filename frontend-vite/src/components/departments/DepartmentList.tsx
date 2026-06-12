import React from 'react';
import { Building2, Users } from 'lucide-react';

interface DepartmentListProps {
  organizationId: string;
  departments: any[];
}

const DepartmentList: React.FC<DepartmentListProps> = ({ departments }) => {
  if (!departments || departments.length === 0) {
    return (
      <div className="p-8 text-center text-gray-500">
        No departments found
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-200">
      {departments.map((dept) => (
        <div key={dept.id} className="p-6 hover:bg-gray-50 transition">
          <div className="flex items-start justify-between">
            <div className="flex items-start space-x-3">
              <div className="p-2 bg-blue-50 rounded-lg">
                <Building2 className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">{dept.name}</h3>
                {dept.description && (
                  <p className="text-sm text-gray-500 mt-1">{dept.description}</p>
                )}
                <div className="flex items-center mt-2 text-sm text-gray-500">
                  <Users className="w-4 h-4 mr-1" />
                  <span>{dept.employee_count || 0} employees</span>
                </div>
              </div>
            </div>
            {dept.manager_id && (
              <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                Has Manager
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default DepartmentList;
