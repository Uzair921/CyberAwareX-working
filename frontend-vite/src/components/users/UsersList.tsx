// src/components/users/UserList.tsx
import React, { useState } from 'react';
import { useQuery } from 'react-query';
import { Search, Filter, ChevronLeft, ChevronRight, MoreVertical } from 'lucide-react';
import { organizationService } from '../../services/api';
import UserRow from './UserRow';

interface UserListProps {
  organizationId: string;
}

const UserList: React.FC<UserListProps> = ({ organizationId }) => {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  const { data, isLoading } = useQuery(
    ['organization-users', organizationId, page, search, departmentFilter],
    () =>
      organizationService
        .getUsers(organizationId, {
          skip: page * 10,
          limit: 10,
          search,
        })
        .then((res) => res.data),
    { enabled: !!organizationId }
  );

  const columns = [
    'Employee',
    'Designation',
    'Department',
    'Email',
    'Phone',
    'Status',
    'Actions',
  ];

  return (
    <div className="overflow-x-auto">
      <div className="p-4 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition">
            <Filter className="w-4 h-4" />
            <span>Filter</span>
          </button>
        </div>
      </div>

      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col) => (
              <th
                key={col}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {isLoading ? (
            <tr>
              <td colSpan={columns.length} className="px-6 py-12 text-center">
                <div className="flex justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                </div>
              </td>
            </tr>
          ) : (
            data?.users?.map((user) => <UserRow key={user.id} user={user} />)
          )}
        </tbody>
      </table>

      {/* Pagination */}
      <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
        <div className="text-sm text-gray-700">
          Showing {page * 10 + 1} to {Math.min((page + 1) * 10, data?.total || 0)} of {data?.total} results
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => setPage(page - 1)}
            disabled={page === 0}
            className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setPage(page + 1)}
            disabled={(page + 1) * 10 >= (data?.total || 0)}
            className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserList;
