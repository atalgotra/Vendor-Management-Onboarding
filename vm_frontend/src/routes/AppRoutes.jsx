import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import VendorFormPage from '../pages/VendorFormPage';
import SuccessPage from '../pages/SuccessPage';
import NotFoundPage from '../pages/NotFoundPage';
import LoginPage from '../pages/finance/LoginPage';
import DashboardLayout from '../pages/finance/DashboardLayout';
import VendorListPage from '../pages/finance/VendorListPage';
import SuperAdminPage from '../pages/finance/SuperAdminPage';
import PrivateRoute from '../components/auth/PrivateRoute';

const AppRoutes = () => {
  return (
    <Router>
      <Routes>
        {/* Public Vendor Routes (No Auth) */}
        <Route path="/" element={<Navigate to="/finance/login" replace />} />
        <Route path="/submit/:token" element={<VendorFormPage />} />
        <Route path="/success" element={<SuccessPage />} />
        
        {/* Internal Finance Routes (Auth Protected) */}
        <Route path="/finance/login" element={<LoginPage />} />
        <Route path="/finance" element={<PrivateRoute allowedRoles={['super_admin', 'admin', 'finance_exec', 'viewer']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="dashboard" element={<VendorListPage />} />
            <Route path="admin" element={<SuperAdminPage />} />
            <Route index element={<Navigate to="/finance/dashboard" replace />} />
          </Route>
        </Route>

        {/* 404 Pages */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Router>
  );
};

export default AppRoutes;

