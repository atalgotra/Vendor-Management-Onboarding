import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const navLinkStyle = (isActive) => ({
  color: isActive ? 'var(--primary)' : 'var(--text-muted)',
  textDecoration: 'none',
  padding: '0.7rem 1rem',
  borderRadius: '7px',
  backgroundColor: isActive ? 'rgba(79, 70, 229, 0.12)' : 'transparent',
  borderLeft: isActive ? '3px solid var(--primary)' : '3px solid transparent',
  fontWeight: isActive ? '600' : '400',
  fontSize: '0.875rem',
  transition: 'all 0.15s ease',
  display: 'block',
});

const DashboardLayout = () => {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/finance/login');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-color)' }}>
      {/* Top Navbar */}
      <header style={{
        backgroundColor: 'var(--surface)',
        borderBottom: '1px solid var(--border-color)',
        padding: '0.85rem 2rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        position: 'sticky',
        top: 0,
        zIndex: 30,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <img src="/Logo.png" alt="Logo" style={{ height: '32px', borderRadius: '4px' }} />
          <span style={{ fontWeight: '800', fontSize: '1.1rem', color: 'var(--primary)', letterSpacing: '-0.02em' }}>
            Vendor Portal
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>{user?.name}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
              {role?.replace(/_/g, ' ')}
            </div>
          </div>
          <button
            onClick={handleLogout}
            style={{
              background: 'transparent',
              border: '1px solid var(--border-color)',
              color: 'var(--text-main)',
              padding: '0.45rem 1rem',
              borderRadius: '7px',
              cursor: 'pointer',
              fontSize: '0.85rem',
              transition: 'border-color 0.15s',
            }}
          >
            Logout
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Sidebar */}
        <aside style={{
          width: '220px',
          backgroundColor: 'var(--surface)',
          borderRight: '1px solid var(--border-color)',
          padding: '1.5rem 0.75rem',
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0,
        }}>
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1 }}>
            <div style={{ fontSize: '0.7rem', fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', padding: '0 1rem', marginBottom: '0.5rem' }}>
              Finance
            </div>
            <NavLink to="/finance/dashboard" style={({ isActive }) => navLinkStyle(isActive)}>
              🏢 Vendors
            </NavLink>

            {(role === 'super_admin' || role === 'admin') && (
              <>
                <div style={{ fontSize: '0.7rem', fontWeight: '700', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', padding: '1rem 1rem 0.5rem' }}>
                  Administration
                </div>
                <NavLink to="/finance/admin" style={({ isActive }) => navLinkStyle(isActive)}>
                  👤 User Management
                </NavLink>
              </>
            )}
          </nav>

          {/* Sidebar Footer */}
          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginTop: '1rem' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              Powered by Vendor Portal
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main style={{ flex: 1, padding: '2rem', overflowY: 'auto' }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
