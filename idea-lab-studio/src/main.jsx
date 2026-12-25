import React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import App from './App';
import './index.css';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('IDEA Lab Studio runtime error:', error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100vh',
            background: '#0E0E10',
            color: '#F4F3EE',
            display: 'grid',
            placeItems: 'center',
            padding: '24px',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '520px',
              width: '100%',
              background: '#16161A',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '20px',
              padding: '28px',
            }}
          >
            <div style={{ color: '#F59E0B', fontWeight: 600, fontSize: '13px', marginBottom: '8px' }}>
              IDEA Lab Studio — Recovery
            </div>
            <h1 style={{ fontSize: '22px', margin: '0 0 10px' }}>Something hit a snag</h1>
            <pre
              style={{
                background: '#0E0E10',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '12px',
                padding: '12px',
                fontSize: '12px',
                color: '#fca5a5',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                marginBottom: '18px',
              }}
            >
              {import.meta.env.PROD
                ? 'An unexpected error occurred. Please reload the page.'
                : String(this.state.error?.message || this.state.error)}
            </pre>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                onClick={() => location.reload()}
                style={{
                  background: '#F59E0B',
                  color: '#0E0E10',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '10px 18px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Reload page
              </button>
              <button
                onClick={() => {
                  try {
                    localStorage.removeItem('idea-lab-studio-v1');
                  } catch {
                    // ignore
                  }
                  location.reload();
                }}
                style={{
                  background: 'transparent',
                  color: '#F4F3EE',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: '999px',
                  padding: '10px 18px',
                  cursor: 'pointer',
                }}
              >
                Reset saved data & reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </ErrorBoundary>
);
