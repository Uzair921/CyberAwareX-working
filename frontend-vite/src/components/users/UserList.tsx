import React from 'react';
import { Mail, Phone, User as UserIcon } from 'lucide-react';

interface UserListProps {
  organizationId: string;
}

const UserList: React.FC<UserListProps> = () => {
  return (
    <div className="p-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
        <p className="text-blue-800">User management coming soon. Please use the bulk upload feature to add users.</p>
      </div>
      
      <div className="text-center py-12 text-gray-500">
        <UserIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
        <p>No users found</p>
        <p className="text-sm mt-1">Click "Bulk Upload" to add users via CSV/Excel</p>
      </div>
    </div>
  );
};

export default UserList;
