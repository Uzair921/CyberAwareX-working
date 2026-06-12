import axios from 'axios';

// Use the same IP as your backend
const API_BASE_URL = 'http://192.168.100.100:8000';

export const authAPI = {
  login: async (username: string, password: string) => {
    const response = await axios.post(`${API_BASE_URL}/api/v1/auth/login`, {
      username,
      password,
    });
    return response.data;
  },
  
  register: async (userData: {
    full_name: string;
    email: string;
    username: string;
    password: string;
  }) => {
    const response = await axios.post(`${API_BASE_URL}/api/v1/auth/register`, userData);
    return response.data;
  },
  
  getCurrentUser: async (token: string) => {
    const response = await axios.get(`${API_BASE_URL}/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return response.data;
  },
};
