import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const PrivateRoute = ({ allowedRoles }) => {
  const { user, role } = useAuth();

  if (!user) {
    return <Navigate to="/finance/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    // Logged in but insufficient role — show forbidden, don't loop
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', flexDirection: 'column', gap: '1rem' }}>
        <h2 style={{ color: 'var(--error)' }}>Access Denied</h2>
        <p style={{ color: 'var(--text-muted)' }}>You do not have permission to view this page.</p>
      </div>
    );
  }

  return <Outlet />;
};

export default PrivateRoute;
