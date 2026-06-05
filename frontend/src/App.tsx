import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuthStore } from './store/authStore';
import { authAPI } from './services/api';
import Login from './pages/Login';
import Register from './pages/Register';
import MainLayout from './components/Layout';
import Dashboard from './pages/Dashboard';
import EnterpriseProfile from './pages/enterprise/Profile';
import ApplicationList from './pages/applications/List';
import ApplicationDetail from './pages/applications/Detail';
import ApplicationCreate from './pages/applications/Create';
import ServiceItems from './pages/admin/ServiceItems';
import EnterpriseList from './pages/admin/EnterpriseList';
import ServiceList from './pages/services/List';

function App() {
  const { token, user, setUser, login } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      if (token && !user) {
        try {
          const userData = await authAPI.me();
          setUser(userData);
        } catch (error) {
          useAuthStore.getState().logout();
          navigate('/login');
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, [token, user, setUser, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Spin size="large" />
      </div>
    );
  }

  if (!token) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <MainLayout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/enterprise/profile" element={<EnterpriseProfile />} />
        <Route path="/applications" element={<ApplicationList />} />
        <Route path="/applications/new" element={<ApplicationCreate />} />
        <Route path="/applications/:id" element={<ApplicationDetail />} />
        <Route path="/services" element={<ServiceList />} />
        <Route path="/admin/service-items" element={<ServiceItems />} />
        <Route path="/admin/enterprises" element={<EnterpriseList />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </MainLayout>
  );
}

export default App;
