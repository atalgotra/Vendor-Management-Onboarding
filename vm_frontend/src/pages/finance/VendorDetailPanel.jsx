import { useState, useEffect } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const SECTION_LABELS = {
  basic_info: 'Basic Information',
  address_details: 'Address Details',
  tax_info: 'Tax Information',
  bank_details: 'Bank Details',
  documents: 'Documents',
  extra_metadata: 'Additional Information',
};

const STATUS_COLORS = {
  draft: '#6b7280', under_review: '#f59e0b',
  approved: '#10b981', rejected: '#ef4444', submitted: '#3b82f6',
};

const formatDate = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
};

const isFileField = (key) => key.endsWith('_url') || key.endsWith('_file');

const VendorDetailPanel = ({ vendor, onClose, onUpdated }) => {
  const { role, user } = useAuth();
  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState({});
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [userPerms, setUserPerms] = useState([]);

  const canEdit = role === 'super_admin' || userPerms.includes('can_edit_vendor');
  const canApprove = role === 'super_admin' || userPerms.includes('can_approve_reject');
  const canEditDocs = role === 'super_admin' || userPerms.includes('can_edit_documents');

  useEffect(() => {
    // Fetch current user's permissions from /api/auth/me
    api.get('/auth/me').then(res => setUserPerms(res.data.permissions || [])).catch(() => {});
  }, []);

  useEffect(() => {
    // Flatten vendor nested data for editing
    const flat = {};
    ['basic_info', 'address_details', 'tax_info', 'bank_details', 'extra_metadata'].forEach(section => {
      if (vendor[section]) Object.assign(flat, vendor[section]);
    });
    setEditData(flat);
  }, [vendor]);

  const handleFieldChange = (key, value) => {
    setEditData(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/superadmin/vendors/${vendor.id}`, editData);
      setEditMode(false);
      onUpdated();
      setStatusMsg('✓ Changes saved successfully.');
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setStatusMsg('✗ Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus, reason = '') => {
    try {
      await api.put(`/superadmin/vendors/${vendor.id}/status`, { status: newStatus, rejection_reason: reason });
      onUpdated();
      setStatusMsg(`✓ Status updated to ${newStatus}.`);
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setStatusMsg('✗ Failed to update status.');
    }
  };

  const renderSection = (sectionKey) => {
    const data = vendor[sectionKey];
    if (!data || Object.keys(data).length === 0) return null;

    return (
      <div key={sectionKey} style={{ marginBottom: '1.5rem' }}>
        <h4 style={{
          fontSize: '0.75rem', fontWeight: '700', letterSpacing: '0.08em',
          textTransform: 'uppercase', color: 'var(--primary)', marginBottom: '0.75rem',
          paddingBottom: '0.4rem', borderBottom: '1px solid var(--border-color)'
        }}>
          {SECTION_LABELS[sectionKey] || sectionKey}
        </h4>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          {Object.entries(data).map(([key, value]) => (
            <div key={key} style={{ gridColumn: isFileField(key) ? 'span 2' : 'span 1' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '0.2rem', textTransform: 'capitalize' }}>
                {key.replace(/_/g, ' ')}
              </div>
              {editMode && !isFileField(key) ? (
                <input
                  value={editData[key] || ''}
                  onChange={(e) => handleFieldChange(key, e.target.value)}
                  style={{
                    width: '100%', padding: '0.4rem 0.6rem', fontSize: '0.875rem',
                    background: 'var(--bg-color)', border: '1px solid var(--primary)',
                    borderRadius: '5px', color: 'var(--text-main)', outline: 'none', boxSizing: 'border-box'
                  }}
                />
              ) : isFileField(key) ? (
                value ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ color: 'var(--success)', fontSize: '0.875rem' }}>✓ Uploaded</span>
                    <a href={value} target="_blank" rel="noreferrer"
                      style={{ color: 'var(--primary)', fontSize: '0.8rem', textDecoration: 'underline' }}>
                      View Document
                    </a>
                    {editMode && canEditDocs && (
                      <input type="file" style={{ fontSize: '0.8rem' }}
                        onChange={async (e) => {
                          const file = e.target.files[0];
                          if (!file) return;
                          const formData = new FormData();
                          formData.append('file', file);
                          const res = await api.post(`/vendors/upload/file?token=${vendor.onboarding_token}`, formData, {
                            headers: { 'Content-Type': 'multipart/form-data' }
                          });
                          handleFieldChange(key, res.data.url);
                        }}
                      />
                    )}
                  </div>
                ) : (
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Not uploaded</span>
                )
              ) : (
                <div style={{ fontSize: '0.875rem', fontWeight: '500', color: value ? 'var(--text-main)' : 'var(--text-muted)' }}>
                  {value || '—'}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
          zIndex: 40, backdropFilter: 'blur(2px)'
        }}
      />
      {/* Drawer */}
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: 'min(680px, 95vw)',
        background: 'var(--surface)', borderLeft: '1px solid var(--border-color)',
        zIndex: 50, overflowY: 'auto', display: 'flex', flexDirection: 'column',
        boxShadow: '-8px 0 32px rgba(0,0,0,0.3)'
      }}>

        {/* Drawer Header */}
        <div style={{
          padding: '1.5rem', borderBottom: '1px solid var(--border-color)',
          background: 'var(--bg-color)', position: 'sticky', top: 0, zIndex: 10
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: '700' }}>
                {vendor.basic_info?.vendor_name || 'Vendor Detail'}
              </h2>
              <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.5rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <span>Created: <strong style={{ color: 'var(--text-main)' }}>{formatDate(vendor.created_at)}</strong></span>
                <span>Updated: <strong style={{ color: 'var(--text-main)' }}>{formatDate(vendor.updated_at)}</strong></span>
              </div>
            </div>
            <button onClick={onClose} style={{
              background: 'transparent', border: 'none', color: 'var(--text-muted)',
              fontSize: '1.4rem', cursor: 'pointer', lineHeight: 1, padding: '0 0.25rem'
            }}>✕</button>
          </div>

          {/* Status + Action Row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
            <span style={{
              background: STATUS_COLORS[vendor.status] + '22',
              color: STATUS_COLORS[vendor.status],
              border: `1px solid ${STATUS_COLORS[vendor.status]}44`,
              padding: '0.3rem 0.8rem', borderRadius: '999px',
              fontSize: '0.78rem', fontWeight: '600', textTransform: 'capitalize'
            }}>
              {vendor.status?.replace('_', ' ')}
            </span>

            {canApprove && vendor.status === 'under_review' && (
              <>
                <button onClick={() => handleStatusChange('approved')}
                  style={{ background: '#10b98122', color: '#10b981', border: '1px solid #10b98144', padding: '0.3rem 0.8rem', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '0.78rem' }}>
                  ✓ Approve
                </button>
                <button onClick={() => {
                  const reason = window.prompt('Rejection reason (optional):') || '';
                  handleStatusChange('rejected', reason);
                }}
                  style={{ background: '#ef444422', color: '#ef4444', border: '1px solid #ef444444', padding: '0.3rem 0.8rem', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '0.78rem' }}>
                  ✕ Reject
                </button>
              </>
            )}

            <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
              {canEdit && !editMode && (
                <button onClick={() => setEditMode(true)}
                  style={{ background: 'var(--primary)', color: '#fff', border: 'none', padding: '0.35rem 0.9rem', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '0.8rem' }}>
                  Edit
                </button>
              )}
              {editMode && (
                <>
                  <button onClick={() => setEditMode(false)} disabled={saving}
                    style={{ background: 'transparent', color: 'var(--text-muted)', border: '1px solid var(--border-color)', padding: '0.35rem 0.9rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem' }}>
                    Cancel
                  </button>
                  <button onClick={handleSave} disabled={saving}
                    style={{ background: 'var(--success)', color: '#fff', border: 'none', padding: '0.35rem 0.9rem', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '0.8rem' }}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </>
              )}
            </div>
          </div>

          {statusMsg && (
            <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: statusMsg.startsWith('✓') ? 'var(--success)' : 'var(--error)' }}>
              {statusMsg}
            </div>
          )}
        </div>

        {/* Body */}
        <div style={{ padding: '1.5rem', flex: 1 }}>
          {['basic_info', 'address_details', 'tax_info', 'bank_details', 'documents', 'extra_metadata'].map(renderSection)}

          {/* Activity Log */}
          {vendor.logs && vendor.logs.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <h4 style={{
                fontSize: '0.75rem', fontWeight: '700', letterSpacing: '0.08em',
                textTransform: 'uppercase', color: 'var(--primary)', marginBottom: '0.75rem',
                paddingBottom: '0.4rem', borderBottom: '1px solid var(--border-color)'
              }}>
                Activity Log
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {[...vendor.logs].reverse().map((log, i) => (
                  <div key={i} style={{
                    display: 'flex', gap: '0.75rem', padding: '0.6rem 0.8rem',
                    background: 'var(--bg-color)', borderRadius: '6px', fontSize: '0.8rem'
                  }}>
                    <div style={{ color: 'var(--primary)', fontWeight: '700', flexShrink: 0 }}>●</div>
                    <div>
                      <span style={{ fontWeight: '600', textTransform: 'capitalize' }}>{log.action?.replace(/_/g, ' ')}</span>
                      <span style={{ color: 'var(--text-muted)' }}> by {log.performed_by}</span>
                      {log.notes && <div style={{ color: 'var(--text-muted)', marginTop: '0.2rem' }}>{log.notes}</div>}
                      <div style={{ color: 'var(--text-muted)', marginTop: '0.2rem', fontSize: '0.72rem' }}>{formatDate(log.timestamp)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default VendorDetailPanel;
