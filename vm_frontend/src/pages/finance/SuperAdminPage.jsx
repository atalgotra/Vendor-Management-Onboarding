import { useState, useEffect } from 'react';
import api from '../../services/api';

const AVAILABLE_PERMISSIONS = [
  { key: 'can_edit_vendor', label: 'Edit Vendor Details' },
  { key: 'can_edit_documents', label: 'Re-upload Documents' },
  { key: 'can_approve_reject', label: 'Approve / Reject Vendors' },
];

const ROLES = ['super_admin', 'finance_exec', 'viewer'];

const SuperAdminPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [msg, setMsg] = useState('');

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/superadmin/users');
      setUsers(res.data.users);
    } catch (err) {
      console.error('Failed to load users', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const showMsg = (text) => { setMsg(text); setTimeout(() => setMsg(''), 3500); };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: '700' }}>User Management</h1>
          <p style={{ margin: '0.3rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{users.length} users registered</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          style={{
            background: 'linear-gradient(135deg, var(--primary), #7c3aed)', color: '#fff',
            border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px',
            cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem',
            boxShadow: '0 4px 15px rgba(79, 70, 229, 0.3)'
          }}
        >
          + Create User
        </button>
      </div>

      {msg && <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', background: 'rgba(16,185,129,0.1)', border: '1px solid #10b98144', borderRadius: '8px', color: 'var(--success)', fontSize: '0.875rem' }}>{msg}</div>}

      {/* User Table */}
      <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ background: 'var(--surface)', borderBottom: '2px solid var(--border-color)' }}>
              {['Name', 'Email', 'Role', 'Status', 'Permissions', 'Actions'].map(h => (
                <th key={h} style={{ padding: '0.85rem 1rem', textAlign: 'left', color: 'var(--text-muted)', fontWeight: '600', letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading users...</td></tr>
            ) : users.map((u, i) => (
              <tr key={u._id || i} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)' }}>
                <td style={{ padding: '0.85rem 1rem', fontWeight: '500' }}>{u.name}</td>
                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)' }}>{u.email}</td>
                <td style={{ padding: '0.85rem 1rem' }}>
                  <span style={{
                    padding: '0.2rem 0.6rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: '600',
                    background: u.role === 'super_admin' ? 'rgba(239,68,68,0.15)' : u.role === 'finance_exec' ? 'rgba(245,158,11,0.15)' : 'rgba(107,114,128,0.15)',
                    color: u.role === 'super_admin' ? '#ef4444' : u.role === 'finance_exec' ? '#f59e0b' : '#6b7280'
                  }}>
                    {u.role?.replace('_', ' ')}
                  </span>
                </td>
                <td style={{ padding: '0.85rem 1rem' }}>
                  <span style={{ color: u.is_active ? 'var(--success)' : 'var(--error)', fontSize: '0.8rem', fontWeight: '600' }}>
                    {u.is_active ? '● Active' : '○ Inactive'}
                  </span>
                </td>
                <td style={{ padding: '0.85rem 1rem' }}>
                  {u.role === 'super_admin' ? (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>All permissions</span>
                  ) : (u.permissions?.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                      {u.permissions.map(p => (
                        <span key={p} style={{ background: 'rgba(79,70,229,0.12)', color: 'var(--primary)', border: '1px solid rgba(79,70,229,0.3)', padding: '0.15rem 0.5rem', borderRadius: '999px', fontSize: '0.7rem' }}>
                          {AVAILABLE_PERMISSIONS.find(a => a.key === p)?.label || p}
                        </span>
                      ))}
                    </div>
                  ) : <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>None</span>)}
                </td>
                <td style={{ padding: '0.85rem 1rem' }}>
                  <button
                    onClick={() => setSelectedUser(u)}
                    style={{ background: 'rgba(79,70,229,0.12)', color: 'var(--primary)', border: '1px solid rgba(79,70,229,0.3)', padding: '0.35rem 0.8rem', borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '0.8rem' }}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create User Modal */}
      {showCreateModal && (
        <CreateUserModal onClose={() => setShowCreateModal(false)} onCreated={() => { fetchUsers(); showMsg('✓ User created successfully.'); }} />
      )}

      {/* Edit User Panel */}
      {selectedUser && (
        <EditUserPanel user={selectedUser} onClose={() => setSelectedUser(null)} onUpdated={() => { fetchUsers(); showMsg('✓ User updated successfully.'); }} />
      )}
    </div>
  );
};

// ── Create User Modal ────────────────────────────────
const CreateUserModal = ({ onClose, onCreated }) => {
  const [form, setForm] = useState({ name: '', email: '', role: 'viewer', password: '', permissions: [] });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      await api.post('/superadmin/users', form);
      onCreated();
      onClose();
    } catch (error) {
      setErr(error.response?.data?.detail || 'Failed to create user.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40, backdropFilter: 'blur(2px)' }} />
      <div style={{
        position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        background: 'var(--surface)', borderRadius: '12px', padding: '2rem',
        width: 'min(480px, 95vw)', zIndex: 50, border: '1px solid var(--border-color)',
        boxShadow: '0 20px 60px rgba(0,0,0,0.4)'
      }}>
        <h3 style={{ margin: '0 0 1.5rem', fontSize: '1.1rem', fontWeight: '700' }}>Create New User</h3>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {[['Full Name', 'name', 'text'], ['Email Address', 'email', 'email'], ['Password', 'password', 'password']].map(([label, key, type]) => (
            <div key={key}>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>{label} *</label>
              <input required type={type} value={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                style={{ width: '100%', padding: '0.55rem 0.8rem', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '7px', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none', boxSizing: 'border-box' }} />
            </div>
          ))}
          <div>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>Role *</label>
            <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
              style={{ width: '100%', padding: '0.55rem 0.8rem', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '7px', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }}>
              {ROLES.map(r => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
            </select>
          </div>
          {err && <div style={{ color: 'var(--error)', fontSize: '0.8rem' }}>{err}</div>}
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
            <button type="button" onClick={onClose} style={{ flex: 1, padding: '0.6rem', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-main)', borderRadius: '7px', cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ flex: 1, padding: '0.6rem', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '7px', cursor: 'pointer', fontWeight: '600' }}>{saving ? 'Creating...' : 'Create User'}</button>
          </div>
        </form>
      </div>
    </>
  );
};

// ── Edit User Side Panel ────────────────────────────────
const EditUserPanel = ({ user, onClose, onUpdated }) => {
  const [form, setForm] = useState({ name: user.name, role: user.role, is_active: user.is_active, permissions: user.permissions || [] });
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [resettingPw, setResettingPw] = useState(false);
  const [msg, setMsg] = useState('');

  const userId = user._id || user.id;

  const togglePermission = (key) => {
    setForm(f => ({
      ...f,
      permissions: f.permissions.includes(key) ? f.permissions.filter(p => p !== key) : [...f.permissions, key]
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/superadmin/users/${userId}`, form);
      onUpdated();
      setMsg('✓ User updated.');
    } catch (err) {
      setMsg('✗ Failed to update user.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!newPassword || newPassword.length < 6) { setMsg('Password must be at least 6 characters.'); return; }
    setResettingPw(true);
    try {
      await api.put(`/superadmin/users/${userId}/password`, { new_password: newPassword });
      setNewPassword('');
      setMsg('✓ Password reset successfully.');
    } catch (err) {
      setMsg('✗ Failed to reset password.');
    } finally {
      setResettingPw(false);
    }
  };

  const handleDeactivate = async () => {
    if (!window.confirm(`Deactivate ${user.name}?`)) return;
    await api.delete(`/superadmin/users/${userId}`);
    onUpdated();
    onClose();
  };

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40, backdropFilter: 'blur(2px)' }} />
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: 'min(460px, 95vw)',
        background: 'var(--surface)', borderLeft: '1px solid var(--border-color)',
        zIndex: 50, overflowY: 'auto', boxShadow: '-8px 0 32px rgba(0,0,0,0.3)'
      }}>
        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-color)', position: 'sticky', top: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontWeight: '700' }}>Edit: {user.name}</h3>
            <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.4rem', cursor: 'pointer' }}>✕</button>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{user.email}</div>
        </div>

        <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {msg && <div style={{ padding: '0.6rem 1rem', borderRadius: '7px', background: msg.startsWith('✓') ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', color: msg.startsWith('✓') ? 'var(--success)' : 'var(--error)', fontSize: '0.85rem' }}>{msg}</div>}

          {/* Basic Info */}
          <section>
            <h4 style={{ fontSize: '0.72rem', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--primary)', marginBottom: '0.75rem' }}>Basic Info</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>Full Name</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  style={{ width: '100%', padding: '0.5rem 0.75rem', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '7px', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>Role</label>
                <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
                  style={{ width: '100%', padding: '0.5rem 0.75rem', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '7px', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }}>
                  {ROLES.map(r => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Account Active</label>
                <input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} style={{ width: '16px', height: '16px', cursor: 'pointer' }} />
              </div>
            </div>
          </section>

          {/* Permissions */}
          {form.role !== 'super_admin' && (
            <section>
              <h4 style={{ fontSize: '0.72rem', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--primary)', marginBottom: '0.75rem' }}>Permissions</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {AVAILABLE_PERMISSIONS.map(({ key, label }) => (
                  <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', fontSize: '0.875rem' }}>
                    <input type="checkbox" checked={form.permissions.includes(key)} onChange={() => togglePermission(key)} style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--primary)' }} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </section>
          )}

          <button onClick={handleSave} disabled={saving}
            style={{ padding: '0.6rem', background: 'var(--primary)', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '0.875rem' }}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>

          {/* Password Reset */}
          <section style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
            <h4 style={{ fontSize: '0.72rem', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--primary)', marginBottom: '0.75rem' }}>Reset Password</h4>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <input type="password" placeholder="New password..." value={newPassword} onChange={e => setNewPassword(e.target.value)}
                style={{ flex: 1, padding: '0.5rem 0.75rem', background: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '7px', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none' }} />
              <button onClick={handlePasswordReset} disabled={resettingPw}
                style={{ padding: '0.5rem 1rem', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: '7px', cursor: 'pointer', fontWeight: '600', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                {resettingPw ? '...' : 'Reset'}
              </button>
            </div>
          </section>

          {/* Danger Zone */}
          <section style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem' }}>
            <h4 style={{ fontSize: '0.72rem', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#ef4444', marginBottom: '0.75rem' }}>Danger Zone</h4>
            <button onClick={handleDeactivate}
              style={{ padding: '0.5rem 1rem', background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '7px', cursor: 'pointer', fontWeight: '600', fontSize: '0.85rem' }}>
              Deactivate User
            </button>
          </section>
        </div>
      </div>
    </>
  );
};

export default SuperAdminPage;
