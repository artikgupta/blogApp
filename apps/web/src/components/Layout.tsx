import React from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { logoutApi } from '../api';

export default function Layout() {
  const { user, setUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logoutApi();
    setUser(null);
    navigate('/');
  };

  return (
    <>
      <header className="header-glass">
        <div className="container header-content">
          <Link to="/" className="logo">
            Blog<span className="logo-accent">App</span>
          </Link>
          <nav style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <button 
              onClick={toggleTheme} 
              style={{ background: 'none', border: 'none', fontSize: '1.25rem', cursor: 'pointer', color: 'var(--text-color)' }}
              title="Toggle Theme"
            >
              {theme === 'light' ? '🌙' : '☀️'}
            </button>
            {user ? (
              <button className="btn" onClick={handleLogout}>
                Logout
              </button>
            ) : (
              <Link to="/login" className="btn">
                Login
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="container main-content">
        <Outlet />
      </main>
    </>
  );
}
