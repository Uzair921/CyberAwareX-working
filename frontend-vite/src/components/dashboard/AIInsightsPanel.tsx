// src/components/dashboard/AIInsightsPanel.tsx
import React from 'react';
import { Brain, TrendingUp, Users, Building2, AlertCircle, Zap } from 'lucide-react';
import { AIInsights } from '../../types';
import { motion } from 'framer-motion';

interface AIInsightsPanelProps {
  insights?: AIInsights;
}

const AIInsightsPanel: React.FC<AIInsightsPanelProps> = ({ insights }) => {
  if (!insights) {
    return (
      <div className="p-12 text-center">
        <Brain className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">No insights available</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-3 pb-4 border-b border-gray-200">
        <div className="p-2 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg">
          <Brain className="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-gray-900">AI-Powered Insights</h3>
          <p className="text-sm text-gray-500">
            Generated based on your organization's data
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-blue-600 font-medium">Total Employees</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-blue-900">{insights.total_employees}</p>
        </div>
        <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-green-600 font-medium">Departments</span>
            <Building2 className="w-4 h-4 text-green-600" />
          </div>
          <p className="text-2xl font-bold text-green-900">{insights.total_departments}</p>
        </div>
      </div>

      {/* Key Insights */}
      <div>
        <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
          <Zap className="w-4 h-4 text-yellow-500 mr-2" />
          Key Insights
        </h4>
        <div className="space-y-2">
          {insights.key_insights.map((insight, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="p-3 bg-gray-50 rounded-lg flex items-start space-x-3"
            >
              <TrendingUp className="w-4 h-4 text-primary-600 mt-0.5" />
              <p className="text-sm text-gray-700">{insight}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Department Stats */}
      <div>
        <h4 className="font-semibold text-gray-900 mb-3">Department Distribution</h4>
        <div className="space-y-3">
          {Object.entries(insights.department_stats).map(([dept, count]) => (
            <div key={dept}>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">{dept}</span>
                <span className="text-gray-900 font-medium">{count} employees</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-primary-600 rounded-full h-2 transition-all duration-500"
                  style={{
                    width: `${(count / insights.total_employees) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Role Distribution */}
      <div>
        <h4 className="font-semibold text-gray-900 mb-3">Role Distribution</h4>
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(insights.role_distribution).map(([role, count]) => (
            <div key={role} className="bg-gray-50 rounded-lg p-3 text-center">
              <p className="text-xs text-gray-500 uppercase">{role}</p>
              <p className="text-xl font-bold text-gray-900">{count}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Recommendations */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <div className="flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-yellow-900">AI Recommendation</p>
            <p className="text-sm text-yellow-800 mt-1">
              Based on your organization size, consider implementing a formal mentorship program
              to improve employee retention and skill development.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIInsightsPanel;
