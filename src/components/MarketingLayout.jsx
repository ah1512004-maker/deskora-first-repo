import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from './ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { ThemeToggle } from '../lib/theme.jsx';

export default function MarketingLayout() {
  const { me } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => { setOpen(false); }, [location.pathname, location.hash]);

  return (
    <div className="site">
      <header className="site-header">
        <Logo />
        <div className="header-tools">
        <ThemeToggle />
        <button className="icon-btn menu-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-nav" aria-label={open ? 'Close menu' : 'Open menu'}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
        </div>
        <nav id="site-nav" className={`site-nav${open ? ' open' : ''}`} aria-label="Main navigation">
          <Link to="/#features">Features</Link>
          <NavLink to="/pricing">Pricing</NavLink>
          <Link to="/help/acme">Demo help center</Link>
          {me ? (
            <Link to="/app" className="btn btn-primary btn-sm">Open {me.company.name}</Link>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/signup" className="btn btn-primary btn-sm">Start free trial</Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div>
            <Logo light />
            <p className="muted-light">The help desk built for focus.</p>
          </div>
          <div className="footer-cols">
            <div>
              <h4>Product</h4>
              <Link to="/#features">Features</Link>
              <Link to="/pricing">Pricing</Link>
              <Link to="/help/acme">Help center demo</Link>
            </div>
            <div>
              <h4>Account</h4>
              <Link to="/login">Log in</Link>
              <Link to="/signup">Start free trial</Link>
            </div>
          </div>
          <p className="copyright">© {new Date().getFullYear()} Deskora. A student project for Modern Software Development.</p>
        </div>
      </footer>
    </div>
  );
}
