import React, { useState, useEffect } from 'react';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

const RISK_COLORS = { HIGH: '#ff6b8a', MEDIUM: '#fcd34d', LOW: '#6ee7b7' };
const RISK_BG = { HIGH: 'rgba(255,107,138,0.08)', MEDIUM: 'rgba(252,211,77,0.08)', LOW: 'rgba(110,231,183,0.08)' };

export default function HistoryPage({ user }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    const fetchHistory = async () => {
      try {
        const q = query(
          collection(db, 'analyses'),
          where('userId', '==', user.uid),
          orderBy('timestamp', 'desc')
        );
        const snap = await getDocs(q);
        setHistory(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [user]);

  if (!user) return (
    <div style={{ padding: '120px 24px', textAlign: 'center' }}>
      <p style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: '36px',
                  fontWeight: 300, color: 'var(--text-secondary)', marginBottom: '16px' }}>
        Sign in to view your history
      </p>
      <p style={{ color: 'var(--text-muted)', fontSize: '16px', fontWeight: 400 }}>
        Your analysis history is saved securely to your account.
      </p>
    </div>
  );

  if (loading) return (
    <div style={{ maxWidth: '880px', margin: '0 auto', padding: '60px 28px' }}>
      {[1,2,3].map(i => (
        <div key={i} className="shimmer" style={{ height: '90px', borderRadius: '12px', marginBottom: '12px', opacity: 1 - i * 0.2 }} />
      ))}
    </div>
  );

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', padding: '60px 28px' }} className="page-enter">
      <div style={{ marginBottom: '48px' }}>
        <h2 style={{
          fontFamily: 'var(--font-display)', fontWeight: 400, fontStyle: 'italic',
          fontSize: '48px', color: 'var(--text-primary)', marginBottom: '10px',
          background: 'linear-gradient(135deg, #f0f0ff, #a5b4fc)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        }}>
          Analysis History
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '15px', fontWeight: 400 }}>
          {history.length} {history.length === 1 ? 'analysis' : 'analyses'} recorded for your account
        </p>
      </div>

      {history.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px' }}>
          <p style={{ fontSize: '48px', marginBottom: '16px' }}>🔍</p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '18px', fontWeight: 400, marginBottom: '8px' }}>
            No analyses yet
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '15px' }}>
            Head to the analyzer and paste your first suspicious email!
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {history.map((item, idx) => (
            <div key={item.id} className="card-3d" style={{
              background: RISK_BG[item.riskLevel] || 'rgba(16,16,36,0.75)',
              borderLeft: `3px solid ${RISK_COLORS[item.riskLevel] || 'var(--text-ghost)'}`,
              animationDelay: `${idx * 0.06}s`,
              animation: 'floatUp 0.5s ease forwards',
              opacity: 0,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{
                    background: RISK_COLORS[item.riskLevel], color: 'white',
                    fontSize: '12px', fontWeight: 600, padding: '3px 12px',
                    borderRadius: '10px', letterSpacing: '0.05em',
                  }}>
                    {item.riskLevel}
                  </span>
                  <span style={{
                    color: 'var(--text-muted)', fontSize: '12px', fontWeight: 400,
                    background: 'rgba(255,255,255,0.04)', padding: '3px 10px',
                    borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.08em',
                  }}>
                    {item.type}
                  </span>
                </div>
                <span style={{ color: 'var(--text-muted)', fontSize: '13px', fontWeight: 400, flexShrink: 0 }}>
                  {item.timestamp?.toDate().toLocaleDateString('en-US', {
                    month: 'short', day: 'numeric', year: 'numeric'
                  })}
                </span>
              </div>
              <p style={{ color: 'var(--text-primary)', fontSize: '15px', fontWeight: 400, marginBottom: '8px', lineHeight: 1.5 }}>
                {item.summary}
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px', fontFamily: 'monospace', fontWeight: 400 }}>
                {item.preview}...
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
