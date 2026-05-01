import { Link } from 'react-router-dom';

const NotFoundPage = () => {
  return (
    <div className="page-wrapper">
      <div className="glass-card" style={{ maxWidth: '500px', width: '100%', textAlign: 'center' }}>
        <h1 style={{ fontSize: '4rem', color: 'var(--primary)', marginBottom: '0.5rem' }}>404</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '2rem', fontSize: '1.125rem' }}>
          The secure link you are trying to access does not exist or has expired.
        </p>

        <Link to="/submit" style={{ display: 'inline-block', textDecoration: 'none', width: '100%' }}>
          <button className="btn-primary">
            Return to Form
          </button>
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
