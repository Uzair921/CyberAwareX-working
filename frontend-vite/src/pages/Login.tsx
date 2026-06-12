import React from 'react';

const Login: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow">
        <h2 className="text-3xl font-bold text-center">Organization Manager</h2>
        <form className="mt-8 space-y-6">
          <input type="email" placeholder="Email" className="w-full px-3 py-2 border rounded-md" />
          <input type="password" placeholder="Password" className="w-full px-3 py-2 border rounded-md" />
          <button className="w-full bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700">Sign In</button>
        </form>
      </div>
    </div>
  );
};

export default Login;
