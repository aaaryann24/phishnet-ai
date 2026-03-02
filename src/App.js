import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { auth, googleProvider } from './firebase';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import AnalyzePage from './pages/AnalyzePage';
import HistoryPage from './pages/HistoryPage';
import Aurora from './components/Aurora';

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=DM+Sans:wght@300;400;500&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --void: #04040a;
    --surface: #0e0e1f;
    --lift: #16162e;
    --aurora1: #7c3aed;
    --aurora2: #06b6d4;
    --aurora3: #f0abfc;
    --aurora4: #a5b4fc;
    --text-primary: #f0f0ff;
    --text-secondary: #b4b4d4;
    --text-muted: #7878a0;
    --text-ghost: #44446a;
    --danger: #ff6b8a;
    --warn: #fcd34d;
    --safe: #6ee7b7;
    --font-display: 'Cormorant Garamond', serif;
    --font-body: 'DM Sans', sans-serif;
  }

  body {
    background: var(--void);
    color: var(--text-primary);
    font-family: var(--font-body);
    font-weight: 400;
    min-height: 100vh;
    overflow-x: hidden;
  }

  #root { position: relative; z-index: 1; }

  /* 3D perspective on the whole app */
  .app-wrapper {
    perspective: 1200px;
    perspective-origin: 50% 30%;
  }

  .nav-link {
    color: var(--text-secondary);
    text-decoration: none;
    font-family: var(--font-body);
    font-weight: 400;
    font-size: 14px;
    letter-spacing: 0.08em;
    transition: all 0.3s ease;
    padding: 6px 2px;
    border-bottom: 2px solid transparent;
  }
  .nav-link:hover {
    color: var(--aurora3);
    border-bottom-color: var(--aurora3);
  }

  .btn-ghost {
    background: transparent;
    border: 1px solid var(--text-ghost);
    color: var(--text-secondary);
    padding: 10px 22px;
    border-radius: 8px;
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 400;
    cursor: pointer;
    transition: all 0.3s ease;
  }
  .btn-ghost:hover {
    border-color: var(--aurora3);
    color: var(--aurora3);
    background: rgba(240,171,252,0.08);
    transform: translateY(-1px);
    box-shadow: 0 4px 20px rgba(240,171,252,0.15);
  }

  .btn-primary {
    background: linear-gradient(135deg, #7c3aed, #06b6d4);
    border: none;
    color: white;
    padding: 14px 36px;
    border-radius: 8px;
    font-family: var(--font-body);
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.3s ease;
    position: relative;
    overflow: hidden;
    box-shadow: 0 4px 24px rgba(124,58,237,0.3);
  }
  .btn-primary::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(255,255,255,0.15), transparent);
    opacity: 0;
    transition: opacity 0.3s;
  }
  .btn-primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 32px rgba(124,58,237,0.45);
  }
  .btn-primary:hover::after { opacity: 1; }
  .btn-primary:active { transform: translateY(0px); }
  .btn-primary:disabled { opacity: 0.35; cursor: not-allowed; transform: none; box-shadow: none; }

  .tab-btn {
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    padding: 14px 4px;
    margin-right: 36px;
    font-family: var(--font-body);
    font-size: 14px;
    font-weight: 400;
    cursor: pointer;
    transition: all 0.3s ease;
    color: var(--text-muted);
    letter-spacing: 0.03em;
  }
  .tab-btn.active {
    color: var(--text-primary);
    border-bottom-color: var(--aurora3);
    font-weight: 500;
  }
  .tab-btn:hover { color: var(--text-secondary); }

  /* 3D Card effect */
  .card-3d {
    background: rgba(16,16,36,0.75);
    border: 1px solid rgba(255,255,255,0.07);
    border-radius: 16px;
    padding: 28px;
    backdrop-filter: blur(20px);
    transition: transform 0.3s ease, box-shadow 0.3s ease;
    transform-style: preserve-3d;
  }
  .card-3d:hover {
    transform: translateY(-4px) rotateX(2deg);
    box-shadow: 0 20px 60px rgba(0,0,0,0.4), 0 0 40px rgba(124,58,237,0.1);
    border-color: rgba(255,255,255,0.12);
  }

  .card {
    background: rgba(16,16,36,0.75);
    border: 1px solid rgba(255,255,255,0.07);
    border-radius: 16px;
    padding: 28px;
    backdrop-filter: blur(20px);
  }

  .input-field {
    width: 100%;
    background: rgba(8,8,21,0.85);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 12px;
    color: var(--text-primary);
    font-family: var(--font-body);
    font-size: 15px;
    font-weight: 400;
    padding: 16px 18px;
    transition: all 0.3s;
    outline: none;
    resize: vertical;
    line-height: 1.6;
  }
  .input-field:focus {
    border-color: rgba(124,58,237,0.6);
    box-shadow: 0 0 0 3px rgba(124,58,237,0.1);
  }
  .input-field::placeholder { color: var(--text-ghost); font-size: 14px; }

  /* Floating label animation */
  .float-card {
    animation: floatUp 0.7s ease forwards;
    opacity: 0;
  }
  @keyframes floatUp {
    from { opacity: 0; transform: translateY(20px) scale(0.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }

  .shimmer {
    background: linear-gradient(90deg, rgba(16,16,36,0.8) 25%, rgba(30,30,60,0.8) 50%, rgba(16,16,36,0.8) 75%);
    background-size: 200% 100%;
    animation: shimmer 1.8s infinite;
    border-radius: 12px;
  }
  @keyframes shimmer {
    0% { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }

  /* Pulse animation for risk badge */
  .pulse-danger { animation: pulseDanger 2s infinite; }
  @keyframes pulseDanger {
    0%, 100% { box-shadow: 0 0 0 0 rgba(255,107,138,0.4); }
    50% { box-shadow: 0 0 0 8px rgba(255,107,138,0); }
  }

  .pulse-safe { animation: pulseSafe 2s infinite; }
  @keyframes pulseSafe {
    0%, 100% { box-shadow: 0 0 0 0 rgba(110,231,183,0.4); }
    50% { box-shadow: 0 0 0 8px rgba(110,231,183,0); }
  }

  /* Hover lift for example cards */
  .example-card {
    transition: all 0.3s ease;
    cursor: pointer;
  }
  .example-card:hover {
    transform: translateX(6px);
    border-color: rgba(255,255,255,0.15) !important;
  }

  /* Interactive button press */
  .btn-press:active { transform: scale(0.97); }

  ::-webkit-scrollbar { width: 5px; }
  ::-webkit-scrollbar-track { background: var(--void); }
  ::-webkit-scrollbar-thumb { background: var(--text-ghost); border-radius: 4px; }
  ::-webkit-scrollbar-thumb:hover { background: var(--text-muted); }

  /* Tooltip */
  .tooltip {
    position: relative;
  }
  .tooltip:hover::after {
    content: attr(data-tip);
    position: absolute;
    bottom: 130%;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(16,16,36,0.95);
    color: var(--text-secondary);
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 12px;
    white-space: nowrap;
    border: 1px solid rgba(255,255,255,0.08);
    z-index: 999;
  }

  /* Smooth page transitions */
  .page-enter {
    animation: pageEnter 0.5s ease forwards;
  }
  @keyframes pageEnter {
    from { opacity: 0; transform: translateY(12px); }
    to { opacity: 1; transform: translateY(0); }
  }

  /* Glow text */
  .glow-text {
    text-shadow: 0 0 30px rgba(165,180,252,0.5), 0 0 60px rgba(124,58,237,0.2);
  }
`;

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = styles;
    document.head.appendChild(style);
    document.title = 'PhishNet AI';
    return () => document.head.removeChild(style);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return unsubscribe;
  }, []);

  const handleLogin = () => signInWithPopup(auth, googleProvider);
  const handleLogout = () => signOut(auth);

  return (
    <Router>
      {/* Aurora background */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0 }}>
        <Aurora
          colorStops={["#7c3aed", "#06b6d4", "#f0abfc"]}
          blend={0.35}
          amplitude={1.0}
          speed={0.4}
        />
      </div>

      {/* App */}
      <div style={{ position: 'relative', zIndex: 1, minHeight: '100vh' }}>

        {/* NAV */}
        <nav style={{
          padding: '18px 52px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          backdropFilter: 'blur(24px)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          background: 'rgba(4,4,10,0.75)',
        }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
            <span style={{
              fontFamily: 'var(--font-display)',
              fontSize: '26px',
              fontWeight: 400,
              color: 'var(--text-primary)',
              letterSpacing: '0.04em',
            }} className="glow-text">PhishNet</span>
            <span style={{
              fontFamily: 'var(--font-body)',
              fontSize: '11px',
              fontWeight: 500,
              color: 'var(--aurora4)',
              letterSpacing: '0.25em',
              textTransform: 'uppercase',
              background: 'rgba(165,180,252,0.1)',
              padding: '2px 8px',
              borderRadius: '4px',
              border: '1px solid rgba(165,180,252,0.2)',
            }}>AI</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '36px' }}>
            <Link to="/" className="nav-link">Analyze</Link>
            {user && <Link to="/history" className="nav-link">History</Link>}
            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  background: 'rgba(255,255,255,0.04)', padding: '6px 14px',
                  borderRadius: '20px', border: '1px solid rgba(255,255,255,0.08)',
                }}>
                  <div style={{
                    width: '24px', height: '24px', borderRadius: '50%',
                    background: 'linear-gradient(135deg, #7c3aed, #06b6d4)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '11px', color: 'white', fontWeight: 500,
                  }}>
                    {user.displayName?.charAt(0)}
                  </div>
                  <span style={{ fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 400 }}>
                    {user.displayName?.split(' ')[0]}
                  </span>
                </div>
                <button className="btn-ghost btn-press" onClick={handleLogout}
                  style={{ padding: '8px 18px', fontSize: '13px' }}>
                  Sign out
                </button>
              </div>
            ) : (
              <button className="btn-ghost btn-press" onClick={handleLogin}>
                Sign in with Google
              </button>
            )}
          </div>
        </nav>

        {/* PAGES */}
        <Routes>
          <Route path="/" element={<AnalyzePage user={user} />} />
          <Route path="/history" element={<HistoryPage user={user} />} />
        </Routes>

        {/* FOOTER */}
        <footer style={{
          textAlign: 'center',
          padding: '48px',
          color: 'var(--text-muted)',
          fontFamily: 'var(--font-body)',
          fontSize: '13px',
          fontWeight: 400,
          letterSpacing: '0.08em',
          borderTop: '1px solid rgba(255,255,255,0.05)',
          marginTop: '80px',
        }}>
          <p style={{ marginBottom: '8px' }}>PhishNet AI · Protecting you from phishing attacks</p>
          <p style={{ color: 'var(--text-ghost)', fontSize: '12px' }}>
            For educational purposes · Always verify suspicious messages through official channels
          </p>
        </footer>

      </div>
    </Router>
  );
}