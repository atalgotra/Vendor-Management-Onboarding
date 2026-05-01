import { Link } from 'react-router-dom';

const SuccessPage = () => {
  return (
    <div className="page-wrapper">
      <div className="glass-card" style={{ maxWidth: '500px', width: '100%', textAlign: 'center' }}>
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          backgroundColor: 'rgba(16, 185, 129, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1.5rem auto'
        }}>
          <svg style={{ width: '32px', height: '32px', color: 'var(--success)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        
        <h1 style={{ marginBottom: '1rem' }}>Success!</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>
          Your vendor application has been securely submitted. Our finance team will review the documents and reach out if anything further is required.
        </p>

        <Link to="/submit" style={{ display: 'inline-block', textDecoration: 'none', width: '100%' }}>
          <button className="btn-primary" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border-color)' }}>
            Submit Another
          </button>
        </Link>
      </div>
    </div>
  );
};

export default SuccessPage;
