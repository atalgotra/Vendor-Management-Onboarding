import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import VendorDetailPanel from './VendorDetailPanel';
import { useAuth } from '../../context/AuthContext';

const STATUS_COLORS = {
  draft: '#6b7280',
  under_review: '#f59e0b',
  approved: '#10b981',
  rejected: '#ef4444',
  submitted: '#3b82f6',
};

const STATUS_LABELS = {
  draft: 'Draft',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
  submitted: 'Submitted',
};

const StatusBadge = ({ status }) => (
  <span style={{
    background: STATUS_COLORS[status] + '22',
    color: STATUS_COLORS[status],
    border: `1px solid ${STATUS_COLORS[status]}44`,
    padding: '0.2rem 0.65rem',
    borderRadius: '999px',
    fontSize: '0.75rem',
    fontWeight: '600',
    letterSpacing: '0.03em',
    textTransform: 'capitalize',
    whiteSpace: 'nowrap',
  }}>
    {STATUS_LABELS[status] || status}
  </span>
);

const formatDate = (iso) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
};

const VendorListPage = () => {
  const { role } = useAuth();
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [generateLinkMsg, setGenerateLinkMsg] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  const fetchVendors = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/finance/vendors', { params });
      setVendors(res.data.vendors);
      setTotalPages(res.data.pages);
      setTotal(res.data.total);
    } catch (err) {
      console.error('Failed to fetch vendors', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    fetchVendors();
  }, [fetchVendors]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleGenerateLink = async () => {
    setIsGenerating(true);
    try {
      const res = await api.post('/superadmin/vendors/generate-link');
      const fullLink = `${window.location.origin}${res.data.link}`;
      await navigator.clipboard.writeText(fullLink);
      setGenerateLinkMsg(`✓ Link copied! Expires: ${new Date(res.data.expires_at).toLocaleString('en-IN')}`);
      setTimeout(() => setGenerateLinkMsg(''), 5000);
    } catch (err) {
      setGenerateLinkMsg('Failed to generate link.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleVendorUpdated = () => {
    fetchVendors();
    if (selectedVendor) {
      // Re-fetch the selected vendor detail
      api.get(`/finance/vendors/${selectedVendor.id}`).then(res => setSelectedVendor(res.data));
    }
  };

  return (
    <div style={{ height: '100%' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: '700' }}>Vendor Registry</h1>
          <p style={{ margin: '0.3rem 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            {total} vendor{total !== 1 ? 's' : ''} total
          </p>
        </div>
        {(role === 'super_admin' || role === 'admin') && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
            <button
              onClick={handleGenerateLink}
              disabled={isGenerating}
              style={{
                background: 'linear-gradient(135deg, var(--primary), #7c3aed)',
                color: '#fff', border: 'none', padding: '0.6rem 1.2rem',
                borderRadius: '8px', cursor: 'pointer', fontWeight: '600',
                fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem',
                boxShadow: '0 4px 15px rgba(79, 70, 229, 0.3)'
              }}
            >
              {isGenerating ? 'Generating...' : '+ Generate Onboarding Link'}
            </button>
            {generateLinkMsg && (
              <span style={{ fontSize: '0.78rem', color: 'var(--success)' }}>{generateLinkMsg}</span>
            )}
          </div>
        )}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Search by name or PAN..."
          value={search}
          onChange={handleSearch}
          style={{
            flex: 1, minWidth: '200px', padding: '0.6rem 1rem',
            background: 'var(--surface)', border: '1px solid var(--border-color)',
            borderRadius: '8px', color: 'var(--text-main)', fontSize: '0.875rem', outline: 'none'
          }}
        />
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          style={{
            padding: '0.6rem 1rem', background: 'var(--surface)',
            border: '1px solid var(--border-color)', borderRadius: '8px',
            color: 'var(--text-main)', fontSize: '0.875rem', cursor: 'pointer', outline: 'none'
          }}
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Table */}
      <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ background: 'var(--surface)', borderBottom: '2px solid var(--border-color)' }}>
              {['#', 'Vendor Name', 'Legal Entity', 'PAN No', 'Status', 'Created On', 'Last Updated', 'Action'].map(h => (
                <th key={h} style={{ padding: '0.85rem 1rem', textAlign: 'left', color: 'var(--text-muted)', fontWeight: '600', letterSpacing: '0.03em', whiteSpace: 'nowrap' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading vendors...</td></tr>
            ) : vendors.length === 0 ? (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>No vendors found.</td></tr>
            ) : vendors.map((v, i) => (
              <tr
                key={v.id}
                style={{
                  borderBottom: '1px solid var(--border-color)',
                  background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)',
                  transition: 'background 0.15s',
                  cursor: 'pointer'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(79, 70, 229, 0.08)'}
                onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)'}
              >
                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)' }}>{(page - 1) * 10 + i + 1}</td>
                <td style={{ padding: '0.85rem 1rem', fontWeight: '500' }}>{v.basic_info?.vendor_name || '—'}</td>
                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)' }}>{v.basic_info?.vendor_type || '—'}</td>
                <td style={{ padding: '0.85rem 1rem', fontFamily: 'monospace' }}>{v.tax_info?.pan_number || '—'}</td>
                <td style={{ padding: '0.85rem 1rem' }}><StatusBadge status={v.status} /></td>
                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{formatDate(v.created_at)}</td>
                <td style={{ padding: '0.85rem 1rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{formatDate(v.updated_at)}</td>
                <td style={{ padding: '0.85rem 1rem' }}>
                  <button
                    onClick={() => setSelectedVendor(v)}
                    style={{
                      background: 'rgba(79, 70, 229, 0.12)', color: 'var(--primary)',
                      border: '1px solid rgba(79, 70, 229, 0.3)', padding: '0.35rem 0.8rem',
                      borderRadius: '6px', cursor: 'pointer', fontWeight: '500', fontSize: '0.8rem'
                    }}
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', marginTop: '1.5rem' }}>
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            style={{ background: 'var(--surface)', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '0.4rem 0.9rem', borderRadius: '6px', cursor: page === 1 ? 'not-allowed' : 'pointer', opacity: page === 1 ? 0.4 : 1 }}
          >
            ← Prev
          </button>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            style={{ background: 'var(--surface)', border: '1px solid var(--border-color)', color: 'var(--text-main)', padding: '0.4rem 0.9rem', borderRadius: '6px', cursor: page === totalPages ? 'not-allowed' : 'pointer', opacity: page === totalPages ? 0.4 : 1 }}
          >
            Next →
          </button>
        </div>
      )}

      {/* Detail Drawer */}
      {selectedVendor && (
        <VendorDetailPanel
          vendor={selectedVendor}
          onClose={() => setSelectedVendor(null)}
          onUpdated={handleVendorUpdated}
        />
      )}
    </div>
  );
};

export default VendorListPage;
