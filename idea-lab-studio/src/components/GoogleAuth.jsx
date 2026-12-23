import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, LogOut, AlertCircle, User } from 'lucide-react';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
export const HAS_GOOGLE_AUTH = Boolean(CLIENT_ID);

// Decodes the payload of Google's signed ID token JWT for client-side display.
// Note: For backend/database access control, always verify the raw credential JWT on a server.
function decodeGoogleJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const p = JSON.parse(json);
    if (!p.email) return null;
    return {
      sub: p.sub || p.email,
      email: p.email,
      name: p.name || p.given_name || p.email.split('@')[0],
      picture: p.picture || '',
    };
  } catch {
    return null;
  }
}

export function GoogleSignInModal({ open, onClose, onSuccess }) {
  const btnRef = useRef(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open || !CLIENT_ID) return;
    setError('');

    let tries = 0;
    let timer = null;

    const initGis = () => {
      const g = window.google?.accounts?.id;
      if (!g || !btnRef.current) {
        if (tries++ < 25) {
          timer = setTimeout(initGis, 180);
        } else {
          setError('Could not load Google Sign-In script. Check your internet connection or ad-blocker.');
        }
        return;
      }

      try {
        g.initialize({
          client_id: CLIENT_ID,
          callback: (resp) => {
            const profile = resp?.credential ? decodeGoogleJwt(resp.credential) : null;
            if (!profile) {
              setError('Google sign-in returned an unreadable token. Please try again.');
              return;
            }
            onSuccess(profile);
            onClose();
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        btnRef.current.innerHTML = '';
        g.renderButton(btnRef.current, {
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: 300,
        });
        setReady(true);
      } catch (e) {
        setError(e?.message || 'Google Sign-In initialization failed.');
      }
    };

    initGis();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [open, onClose, onSuccess]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/[0.12] bg-[#141418] p-7 shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl">Continue with Google</h2>
                <p className="mt-1 text-xs leading-relaxed text-mut">
                  Sign in with your Google account so your IDEA Lab workspace and Pitch Card stay linked to your profile on this browser.
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-full border border-white/10 p-1.5 text-mut hover:text-tx"
              >
                <X size={16} />
              </button>
            </div>

            {CLIENT_ID ? (
              <div className="flex flex-col items-center gap-3 py-3">
                <div ref={btnRef} className="min-h-[44px] flex items-center justify-center" />
                {!ready && !error && (
                  <p className="text-xs text-mut">Loading Google Sign-In…</p>
                )}
                {error && (
                  <div className="flex w-full items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-xs text-amber-200">
                    <AlertCircle size={14} className="mt-0.5 shrink-0 text-acc" />
                    <span>{error}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-amber-400/30 bg-amber-400/[0.06] p-4 text-xs leading-relaxed text-tx/90">
                <div className="flex items-center gap-2 font-medium text-amber-300">
                  <AlertCircle size={14} />
                  Google Client ID missing in .env
                </div>
                <ol className="list-decimal space-y-1.5 pl-4 text-mut">
                  <li>
                    Open <span className="text-tx">Google Cloud Console</span> → APIs &amp; Services → Credentials.
                  </li>
                  <li>
                    Create an <span className="text-tx">OAuth 2.0 Client ID</span> (type: <span className="text-tx">Web application</span>).
                  </li>
                  <li>
                    Under <span className="text-tx">Authorized JavaScript origins</span>, add{' '}
                    <code className="rounded bg-ink px-1.5 py-0.5 text-acc">http://localhost:5173</code>.
                  </li>
                  <li>
                    Create/edit <code className="rounded bg-ink px-1.5 py-0.5 text-acc">.env</code> and add:
                    <pre className="mt-1.5 overflow-x-auto rounded-lg border border-white/10 bg-ink p-2 text-[11px] text-tx">
                      VITE_GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
                    </pre>
                  </li>
                  <li>Restart <code className="rounded bg-ink px-1.5 py-0.5 text-acc">npm run dev</code>.</li>
                </ol>
              </div>
            )}

            <p className="mt-5 text-center text-[11px] text-mut/70">
              No fake or demo accounts — uses real Google Identity Services.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AccountButton({ user, onOpenSignIn, onSignOut }) {
  const [open, setOpen] = useState(false);

  if (!user) {
    return (
      <button
        onClick={onOpenSignIn}
        className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-surf/80 px-3 py-1.5 text-xs font-medium text-tx transition hover:border-acc/50"
      >
        <User size={13} className="text-acc" />
        <span className="hidden sm:inline">Sign in</span>
      </button>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-white/15 bg-surf/80 py-1 pl-1 pr-2.5 text-xs transition hover:border-acc/50"
        title={user.email}
      >
        {user.picture ? (
          <img
            src={user.picture}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="h-6 w-6 rounded-full object-cover"
          />
        ) : (
          <span className="grid h-6 w-6 place-items-center rounded-full bg-acc/20 text-[11px] font-medium text-acc">
            {(user.name || 'U').charAt(0).toUpperCase()}
          </span>
        )}
        <span className="hidden max-w-[90px] truncate text-tx sm:inline">{user.name.split(' ')[0]}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            className="absolute right-0 top-10 z-40 w-60 rounded-2xl border border-white/[0.12] bg-[#141418] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
          >
            <div className="mb-3 flex items-center gap-2.5 border-b border-white/[0.08] pb-3">
              {user.picture ? (
                <img
                  src={user.picture}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <span className="grid h-9 w-9 place-items-center rounded-full bg-acc/20 text-sm font-medium text-acc">
                  {(user.name || 'U').charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-tx">{user.name}</div>
                <div className="truncate text-[11px] text-mut">{user.email}</div>
              </div>
            </div>
            <button
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-red-300 transition hover:bg-red-500/10"
            >
              <LogOut size={13} />
              Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
