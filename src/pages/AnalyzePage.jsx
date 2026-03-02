import React, { useState } from 'react';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

const genAI = new GoogleGenerativeAI(process.env.REACT_APP_GEMINI_API_KEY);

const EXAMPLES = {
  "Nigerian Prince Scam": { risk: "HIGH", content: `From: Prince Abubakar Mohammed <prince.abubakar@outlook-mail.net>
Subject: CONFIDENTIAL BUSINESS PROPOSAL - $45,000,000 USD

Dear Friend,
I am Prince Abubakar Mohammed, son of the late General Ibrahim Mohammed of Nigeria.
I have $45,000,000 USD I need to transfer out of Nigeria urgently.
I need your help and will reward you with 30% for your assistance.
All you need to do is provide your bank account details.
This is 100% risk free and legal. Please respond URGENTLY.` },

  "Netflix Suspended": { risk: "HIGH", content: `From: Netflix Support <noreply@netflix-accounts-verify.ru>
Subject: Your Netflix account has been SUSPENDED

Dear Netflix Member,
We have detected unusual activity. Your subscription has been SUSPENDED immediately.
Verify your payment within 24 HOURS or your account will be permanently deleted.
Click here: http://netflix-update24.ru/verify-account?token=abc123` },

  "Fake Invoice": { risk: "HIGH", content: `From: Accounting <billing@payments-invoice-processing.com>
Subject: URGENT: Invoice #INV-2341 OVERDUE

FINAL NOTICE: Invoice #INV-2341 for $2,450.00 is 30 days OVERDUE.
Legal action will begin in 48 HOURS.
Pay NOW: https://payments-invoice-processing.com/pay?id=INV2341` },

  "CEO Wire Transfer": { risk: "HIGH", content: `From: John Smith CEO <j.smith.ceo@company-exec.com>
Subject: Urgent Wire Transfer - Confidential

Hi, process an urgent wire transfer of $15,000 to a new vendor immediately.
I am in a meeting. Do not discuss with anyone - confidential.
Wire to: First International Bank, Account: 4729104857` },

  "Suspicious Newsletter": { risk: "MEDIUM", content: `From: BestDeals Weekly <newsletter@best-deals-online.net>
Subject: You've been selected for exclusive savings!

Congratulations! You've been randomly selected for exclusive member pricing.
This week only: 70% off all electronics!
Shop now: www.best-deals-online.net` },

  "GitHub Digest": { risk: "LOW", content: `From: GitHub <noreply@github.com>
Subject: Your monthly digest - February 2024

Here's what happened on GitHub this month:
- 47 commits across 12 repositories
- 3 pull requests merged
View your full activity: https://github.com/dashboard` },

  "Personal Email": { risk: "LOW", content: `From: Sarah Johnson <sarah.johnson@gmail.com>
Subject: Re: Saturday BBQ

Hey! Just wanted to confirm I'll be at the BBQ on Saturday.
Should I bring anything? Maybe the pasta salad?
See you Saturday! Sarah` },
};

const RISK = {
  HIGH:   { color: '#ff6b8a', bg: 'rgba(255,107,138,0.08)', border: 'rgba(255,107,138,0.25)', label: 'High Risk' },
  MEDIUM: { color: '#fcd34d', bg: 'rgba(252,211,77,0.08)',  border: 'rgba(252,211,77,0.25)',  label: 'Medium Risk' },
  LOW:    { color: '#6ee7b7', bg: 'rgba(110,231,183,0.08)', border: 'rgba(110,231,183,0.25)', label: 'Low Risk' },
};

function extractUrls(text) {
  return [...new Set((text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/g) || []))];
}

export default function AnalyzePage({ user }) {
  const [tab, setTab] = useState('email');
  const [emailText, setEmailText] = useState('');
  const [urlText, setUrlText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [extractedUrls, setExtractedUrls] = useState([]);
  const [stats, setStats] = useState({ HIGH: 0, MEDIUM: 0, LOW: 0, total: 0 });
  const [hoveredCard, setHoveredCard] = useState(null);

  const analyze = async (type) => {
    const text = type === 'email' ? emailText : urlText;
    if (!text.trim()) return;
    setLoading(true); setError(''); setResult(null);

    try {
      const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const prompt = type === 'email'
        ? `You are a cybersecurity expert. Analyze this email for phishing. Return ONLY valid JSON, no markdown:
{"risk_level":"HIGH","confidence_score":85,"reasons":["reason1"],"safe_indicators":["safe1"],"sender_analysis":{"display_name":"name","email_address":"email@x.com","impersonation_risk":"HIGH"},"url_analysis":[{"url":"http://x.com","risk_level":"HIGH","reason":"why"}],"action_advice":["step1","step2"],"summary":"one line"}
Email: ${text}`
        : `You are a cybersecurity expert. Analyze this URL for phishing. Return ONLY valid JSON, no markdown:
{"risk_level":"HIGH","confidence_score":85,"reasons":["reason1"],"domain_age_estimate":"new","impersonation_target":"brand or null","technical_indicators":[{"indicator":"finding","risk_level":"HIGH"}],"safe_to_visit":false,"action_advice":["step1"],"summary":"one line"}
URL: ${text}`;

      const response = await model.generateContent(prompt);
      const raw = response.response.text();
      const clean = raw.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      setResult({ ...parsed, type });
      setStats(prev => ({ ...prev, [parsed.risk_level]: prev[parsed.risk_level] + 1, total: prev.total + 1 }));

      if (user) {
        await addDoc(collection(db, 'analyses'), {
          userId: user.uid, type,
          preview: text.substring(0, 100),
          riskLevel: parsed.risk_level,
          summary: parsed.summary,
          timestamp: serverTimestamp(),
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = () => {
    if (!result) return;
    const txt = [
      '═══════════════════════════════════════',
      '        PHISHNET AI — ANALYSIS REPORT  ',
      `        ${new Date().toLocaleString()}  `,
      '═══════════════════════════════════════',
      '',
      `  VERDICT     ${result.risk_level} RISK`,
      `  CONFIDENCE  ${result.confidence_score}%`,
      `  SUMMARY     ${result.summary}`,
      '',
      '  RED FLAGS DETECTED',
      ...(result.reasons || []).map(r => `  · ${r}`),
      '',
      '  SAFE INDICATORS',
      ...(result.safe_indicators || []).map(s => `  · ${s}`),
      '',
      '  WHAT YOU SHOULD DO',
      ...(result.action_advice || []).map((a, i) => `  ${i + 1}. ${a}`),
      '',
      '═══════════════════════════════════════',
      '  PhishNet AI · Stay Safe Online       ',
      '═══════════════════════════════════════',
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }));
    a.download = `phishnet-report-${Date.now()}.txt`;
    a.click();
  };

  const riskInfo = result ? RISK[result.risk_level] : null;

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', padding: '60px 28px' }} className="page-enter">

      {/* HERO */}
      <div style={{ textAlign: 'center', marginBottom: '72px' }}>
        <div style={{
          display: 'inline-block',
          background: 'rgba(124,58,237,0.12)',
          border: '1px solid rgba(124,58,237,0.25)',
          borderRadius: '20px',
          padding: '6px 18px',
          fontSize: '13px',
          color: 'var(--aurora4)',
          fontWeight: 500,
          letterSpacing: '0.06em',
          marginBottom: '24px',
        }}>
          🛡️ AI-Powered Protection
        </div>

        <h1 style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(48px, 7vw, 80px)',
          fontWeight: 400,
          fontStyle: 'italic',
          lineHeight: 1.1,
          marginBottom: '20px',
          background: 'linear-gradient(135deg, #f0f0ff 0%, #a5b4fc 40%, #f0abfc 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}>
          Is this email safe?
        </h1>

        <p style={{
          fontFamily: 'var(--font-body)',
          fontWeight: 400,
          fontSize: '18px',
          color: 'var(--text-secondary)',
          maxWidth: '500px',
          margin: '0 auto',
          lineHeight: 1.7,
        }}>
          Paste any suspicious email or URL and our AI will tell you if it's a phishing attempt — in seconds.
        </p>
      </div>

      {/* STATS */}
      {stats.total > 0 && (
        <div style={{ display: 'flex', gap: '14px', marginBottom: '48px', justifyContent: 'center', flexWrap: 'wrap' }}>
          {[
            ['Analyzed', stats.total, 'var(--aurora4)', '🔍'],
            ['High Risk', stats.HIGH, 'var(--danger)', '🔴'],
            ['Medium', stats.MEDIUM, 'var(--warn)', '🟡'],
            ['Safe', stats.LOW, 'var(--safe)', '🟢'],
          ].map(([l, v, c, icon]) => (
            <div key={l} className="card-3d" style={{ textAlign: 'center', minWidth: '100px', padding: '18px 24px' }}>
              <div style={{ fontSize: '24px', marginBottom: '4px' }}>{icon}</div>
              <div style={{ color: c, fontSize: '28px', fontFamily: 'var(--font-display)', fontWeight: 400, lineHeight: 1 }}>{v}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '12px', fontWeight: 400, marginTop: '6px', letterSpacing: '0.05em' }}>{l}</div>
            </div>
          ))}
        </div>
      )}

      {/* SIGN IN NUDGE */}
      {!user && (
        <div style={{
          background: 'rgba(165,180,252,0.06)',
          border: '1px solid rgba(165,180,252,0.15)',
          borderRadius: '12px',
          padding: '14px 22px',
          marginBottom: '36px',
          color: 'var(--aurora4)',
          fontSize: '14px',
          fontWeight: 400,
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}>
          <span style={{ fontSize: '18px' }}>💡</span>
          <span>Sign in to save your analysis history and track patterns over time.</span>
        </div>
      )}

      {/* MAIN CARD */}
      <div className="card" style={{ marginBottom: '16px' }}>

        {/* TABS */}
        <div style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', marginBottom: '28px', display: 'flex' }}>
          {[['email', '📧 Email Analysis'], ['url', '🔗 URL Check'], ['examples', '📋 Examples']].map(([id, label]) => (
            <button key={id} className={`tab-btn ${tab === id ? 'active' : ''}`}
              onClick={() => { setTab(id); setResult(null); setError(''); }}>
              {label}
            </button>
          ))}
        </div>

        {/* EMAIL TAB */}
        {tab === 'email' && (
          <div className="float-card">
            <p style={{ color: 'var(--text-secondary)', fontSize: '15px', fontWeight: 400, marginBottom: '16px', lineHeight: 1.6 }}>
              Paste the full email content below — including the sender, subject line, and body for the most accurate analysis.
            </p>
            <textarea className="input-field" rows={10} value={emailText}
              onChange={e => setEmailText(e.target.value)}
              placeholder={"From: support@paypal-secure-login.net\nSubject: URGENT: Your account has been limited\n\nDear Customer,\nWe have noticed unusual activity on your account..."}
            />
            <div style={{ display: 'flex', gap: '12px', marginTop: '18px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button className="btn-primary btn-press" onClick={() => analyze('email')}
                disabled={loading || !emailText.trim()}>
                {loading ? '🤖 Analyzing...' : '🔍 Analyze Email'}
              </button>
              <button className="btn-ghost btn-press" onClick={() => setExtractedUrls(extractUrls(emailText))}
                disabled={!emailText.trim()} data-tip="Find all links in this email"
                style={{ fontSize: '14px' }}>
                🔗 Extract URLs
              </button>
              <button className="btn-ghost btn-press"
                onClick={() => { setEmailText(''); setResult(null); setError(''); setExtractedUrls([]); }}
                style={{ fontSize: '14px' }}>
                🗑️ Clear
              </button>
              {emailText && (
                <span style={{ color: 'var(--text-muted)', fontSize: '13px', marginLeft: 'auto' }}>
                  {emailText.length} characters
                </span>
              )}
            </div>

            {extractedUrls.length > 0 && (
              <div style={{
                marginTop: '20px', padding: '18px 20px',
                background: 'rgba(8,8,21,0.6)', border: '1px solid rgba(255,255,255,0.06)',
                borderRadius: '12px',
              }}>
                <p style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-secondary)', marginBottom: '12px' }}>
                  🔗 {extractedUrls.length} URL{extractedUrls.length > 1 ? 's' : ''} found in this email:
                </p>
                {extractedUrls.map((url, i) => {
                  const sus = ['bit.ly', 'verify', 'update', 'secure', 'login', '.ru', '.tk', '.xyz'].some(k => url.toLowerCase().includes(k));
                  return (
                    <div key={i} style={{
                      fontSize: '13px', fontFamily: 'monospace', padding: '8px 12px',
                      marginBottom: '6px', borderRadius: '6px',
                      background: sus ? 'rgba(255,107,138,0.06)' : 'rgba(110,231,183,0.06)',
                      border: `1px solid ${sus ? 'rgba(255,107,138,0.2)' : 'rgba(110,231,183,0.2)'}`,
                      color: sus ? 'var(--danger)' : 'var(--safe)',
                      wordBreak: 'break-all',
                    }}>
                      {sus ? '⚠️' : '✓'} {url}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* URL TAB */}
        {tab === 'url' && (
          <div className="float-card">
            <p style={{ color: 'var(--text-secondary)', fontSize: '15px', fontWeight: 400, marginBottom: '16px', lineHeight: 1.6 }}>
              Enter any suspicious URL or domain name and we'll check if it's trying to steal your information.
            </p>
            <input className="input-field" value={urlText} onChange={e => setUrlText(e.target.value)}
              placeholder="https://paypal-secure-login-verify.net"
              style={{ padding: '16px 18px' }}
              onKeyDown={e => e.key === 'Enter' && analyze('url')}
            />
            <div style={{ display: 'flex', gap: '12px', marginTop: '18px' }}>
              <button className="btn-primary btn-press" onClick={() => analyze('url')} disabled={loading || !urlText.trim()}>
                {loading ? '🤖 Checking...' : '🔍 Check URL'}
              </button>
              <button className="btn-ghost btn-press" onClick={() => { setUrlText(''); setResult(null); setError(''); }}>
                Clear
              </button>
            </div>
            <div style={{ marginTop: '24px' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '12px', fontWeight: 400 }}>
                Try these suspicious examples:
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {[
                  { url: 'http://paypa1-secure-login.com', why: 'Misspelled brand name' },
                  { url: 'https://netflix-account-update24.ru', why: 'Suspicious domain (.ru)' },
                  { url: 'http://amaz0n-winner-prize.tk', why: 'Zero instead of O + free domain' },
                ].map(({ url, why }) => (
                  <button key={url} onClick={() => setUrlText(url)} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
                    borderRadius: '8px', padding: '10px 14px', cursor: 'pointer',
                    transition: 'all 0.2s',
                    textAlign: 'left',
                  }}
                    onMouseOver={e => { e.currentTarget.style.background = 'rgba(255,107,138,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,107,138,0.2)'; }}
                    onMouseOut={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'; }}
                  >
                    <span style={{ color: 'var(--danger)', fontSize: '13px', fontFamily: 'monospace' }}>{url}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '12px', marginLeft: '12px', flexShrink: 0 }}>{why}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* EXAMPLES TAB */}
        {tab === 'examples' && (
          <div className="float-card">
            <p style={{ color: 'var(--text-secondary)', fontSize: '15px', fontWeight: 400, marginBottom: '24px', lineHeight: 1.6 }}>
              Learn to spot phishing by studying these real-world examples. Click any card to load and analyze it.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {Object.entries(EXAMPLES).map(([name, { risk, content }], idx) => {
                const r = RISK[risk];
                const isHovered = hoveredCard === name;
                return (
                  <div key={name} className="example-card"
                    style={{
                      background: isHovered ? r.bg : 'rgba(255,255,255,0.02)',
                      border: `1px solid ${isHovered ? r.border : 'rgba(255,255,255,0.06)'}`,
                      borderRadius: '12px', padding: '16px 20px',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px',
                    }}
                    onMouseEnter={() => setHoveredCard(name)}
                    onMouseLeave={() => setHoveredCard(null)}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                        <span style={{
                          background: r.bg, color: r.color,
                          border: `1px solid ${r.border}`,
                          fontSize: '11px', fontWeight: 500, padding: '2px 10px',
                          borderRadius: '10px', letterSpacing: '0.06em',
                        }}>{risk}</span>
                        <span style={{ color: 'var(--text-primary)', fontSize: '15px', fontWeight: 500 }}>{name}</span>
                      </div>
                      <p style={{
                        color: 'var(--text-muted)', fontSize: '13px', fontFamily: 'monospace',
                        fontWeight: 400, lineHeight: 1.5, whiteSpace: 'nowrap',
                        overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '480px',
                      }}>
                        {content.substring(0, 90)}...
                      </p>
                    </div>
                    <button className="btn-ghost btn-press"
                      style={{ whiteSpace: 'nowrap', flexShrink: 0, fontSize: '13px', borderColor: r.border, color: r.color }}
                      onClick={() => { setEmailText(content); setTab('email'); setResult(null); }}>
                      Load →
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ERROR */}
      {error && (
        <div style={{
          marginTop: '20px', padding: '18px 22px',
          background: 'rgba(255,107,138,0.06)', border: '1px solid rgba(255,107,138,0.25)',
          borderRadius: '12px', color: 'var(--danger)', fontSize: '14px', fontWeight: 400,
          lineHeight: 1.6,
        }}>
          <strong>Something went wrong:</strong> {error}
        </div>
      )}

      {/* LOADING */}
      {loading && (
        <div style={{ marginTop: '32px' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '16px', textAlign: 'center' }}>
            🤖 AI is analyzing your content...
          </p>
          {[80, 60, 40].map((w, i) => (
            <div key={i} className="shimmer" style={{ height: '64px', marginBottom: '12px', opacity: 1 - i * 0.25 }} />
          ))}
        </div>
      )}

      {/* RESULTS */}
      {result && riskInfo && (
        <div style={{ marginTop: '40px' }}>

          {/* VERDICT CARD */}
          <div className={`card-3d ${result.risk_level === 'HIGH' ? 'pulse-danger' : result.risk_level === 'LOW' ? 'pulse-safe' : ''}`}
            style={{
              background: riskInfo.bg,
              border: `1px solid ${riskInfo.border}`,
              marginBottom: '20px', padding: '32px',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
              <span style={{
                background: riskInfo.color, color: 'white',
                padding: '8px 22px', borderRadius: '20px',
                fontWeight: 600, fontSize: '15px', letterSpacing: '0.04em',
              }}>
                {result.risk_level === 'HIGH' ? '🔴' : result.risk_level === 'MEDIUM' ? '🟡' : '🟢'} {riskInfo.label}
              </span>
              <span style={{ color: 'var(--text-secondary)', fontSize: '15px', fontWeight: 400 }}>
                {result.confidence_score}% confidence
              </span>
            </div>

            {/* CONFIDENCE BAR */}
            <div style={{ height: '6px', background: 'rgba(255,255,255,0.06)', borderRadius: '3px', marginBottom: '24px' }}>
              <div style={{
                height: '6px', width: `${result.confidence_score}%`,
                background: `linear-gradient(90deg, ${riskInfo.color}, ${riskInfo.color}aa)`,
                borderRadius: '3px', transition: 'width 1s ease',
                boxShadow: `0 0 12px ${riskInfo.color}66`,
              }} />
            </div>

            <p style={{
              fontFamily: 'var(--font-display)', fontStyle: 'italic',
              fontSize: '22px', fontWeight: 400, color: 'var(--text-primary)',
              lineHeight: 1.5,
            }}>
              "{result.summary}"
            </p>
          </div>

          {/* ALERT BANNER */}
          {result.risk_level === 'HIGH' && (
            <div style={{
              background: 'rgba(255,107,138,0.08)', border: '1px solid rgba(255,107,138,0.3)',
              borderRadius: '12px', padding: '16px 22px', marginBottom: '20px',
              display: 'flex', alignItems: 'center', gap: '12px',
            }}>
              <span style={{ fontSize: '24px' }}>🚨</span>
              <div>
                <p style={{ color: 'var(--danger)', fontSize: '15px', fontWeight: 600, marginBottom: '4px' }}>
                  High Risk Detected
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px', fontWeight: 400 }}>
                  Do not click any links, download attachments, or share personal information from this message.
                </p>
              </div>
            </div>
          )}
          {result.risk_level === 'LOW' && (
            <div style={{
              background: 'rgba(110,231,183,0.06)', border: '1px solid rgba(110,231,183,0.2)',
              borderRadius: '12px', padding: '16px 22px', marginBottom: '20px',
              display: 'flex', alignItems: 'center', gap: '12px',
            }}>
              <span style={{ fontSize: '24px' }}>✅</span>
              <p style={{ color: 'var(--safe)', fontSize: '15px', fontWeight: 500 }}>
                This appears to be a legitimate message. Always stay vigilant.
              </p>
            </div>
          )}

          {/* RED FLAGS + SAFE */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div className="card-3d">
              <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--danger)', marginBottom: '16px', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                🚨 Red Flags
              </p>
              {result.reasons?.map((r, i) => (
                <div key={i} style={{
                  display: 'flex', gap: '10px', padding: '8px 0',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                }}>
                  <span style={{ color: 'var(--danger)', fontSize: '14px', marginTop: '1px', flexShrink: 0 }}>●</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '14px', fontWeight: 400, lineHeight: 1.5 }}>{r}</span>
                </div>
              ))}
            </div>

            <div className="card-3d">
              <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--safe)', marginBottom: '16px', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                ✅ Safe Signals
              </p>
              {result.safe_indicators?.length > 0 ? result.safe_indicators.map((s, i) => (
                <div key={i} style={{
                  display: 'flex', gap: '10px', padding: '8px 0',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                }}>
                  <span style={{ color: 'var(--safe)', fontSize: '14px', marginTop: '1px', flexShrink: 0 }}>●</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '14px', fontWeight: 400, lineHeight: 1.5 }}>{s}</span>
                </div>
              )) : (
                <p style={{ color: 'var(--text-muted)', fontSize: '14px', fontStyle: 'italic' }}>None identified</p>
              )}
            </div>
          </div>

          {/* SENDER ANALYSIS */}
          {result.sender_analysis && (
            <div className="card-3d" style={{ marginBottom: '16px' }}>
              <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--aurora4)', marginBottom: '20px', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                📧 Sender Analysis
              </p>
              <div style={{ display: 'flex', gap: '40px', flexWrap: 'wrap' }}>
                {[
                  ['Display Name', result.sender_analysis.display_name],
                  ['Email Address', result.sender_analysis.email_address],
                  ['Impersonation Risk', result.sender_analysis.impersonation_risk],
                ].map(([label, val]) => (
                  <div key={label}>
                    <p style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '6px' }}>{label}</p>
                    <p style={{ fontSize: '15px', color: 'var(--text-primary)', fontWeight: 400 }}>{val || '—'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* URLS */}
          {result.url_analysis?.length > 0 && (
            <div className="card-3d" style={{ marginBottom: '16px' }}>
              <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--aurora4)', marginBottom: '16px', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                🔗 URLs Detected — {result.url_analysis.length}
              </p>
              {result.url_analysis.map((u, i) => (
                <div key={i} style={{
                  padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.04)',
                  display: 'flex', gap: '12px', flexDirection: 'column',
                }}>
                  <span style={{
                    color: RISK[u.risk_level]?.color || 'var(--text-muted)',
                    fontSize: '13px', fontFamily: 'monospace', wordBreak: 'break-all',
                  }}>
                    {u.risk_level === 'HIGH' ? '🔴' : u.risk_level === 'MEDIUM' ? '🟡' : '🟢'} {u.url}
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>{u.reason}</span>
                </div>
              ))}
            </div>
          )}

          {/* ACTION ADVICE */}
          <div className="card-3d" style={{ marginBottom: '28px' }}>
            <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--aurora3)', marginBottom: '20px', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              💡 What You Should Do
            </p>
            {result.action_advice?.map((a, i) => (
              <div key={i} style={{
                display: 'flex', gap: '16px', padding: '12px 0',
                borderBottom: '1px solid rgba(255,255,255,0.04)', alignItems: 'flex-start',
              }}>
                <span style={{
                  background: 'rgba(240,171,252,0.12)', color: 'var(--aurora3)',
                  width: '28px', height: '28px', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '13px', fontWeight: 600, flexShrink: 0,
                }}>
                  {i + 1}
                </span>
                <span style={{ color: 'var(--text-secondary)', fontSize: '15px', fontWeight: 400, lineHeight: 1.6, paddingTop: '3px' }}>{a}</span>
              </div>
            ))}
          </div>

          <button className="btn-ghost btn-press" onClick={downloadReport}
            style={{ fontSize: '14px', padding: '12px 24px' }}>
            📋 Download Full Report
          </button>
        </div>
      )}
    </div>
  );
}