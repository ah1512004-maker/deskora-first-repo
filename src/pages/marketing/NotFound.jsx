import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../lib/hooks.js';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <section className="auth-page">
      <div className="auth-card center">
        <h1>Page not found</h1>
        <p className="muted">The page you are looking for does not exist or has moved.</p>
        <Link to="/home" className="btn btn-primary">Back to home</Link>
      </div>
    </section>
  );
}
