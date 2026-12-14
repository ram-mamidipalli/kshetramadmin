import type { Session } from '@supabase/supabase-js';
import {
  BookOpen,
  Calendar,
  Compass,
  Flame,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CommunitiesPanel } from './components/CommunitiesPanel';
import { DailyBannersPanel } from './components/DailyBannersPanel';
import { ExclusivesPanel } from './components/ExclusivesPanel';
import { ExploreStorePanel } from './components/ExploreStorePanel';
import { IntegrationsPanel } from './components/IntegrationsPanel';
import { LotusRewardsPanel } from './components/LotusRewardsPanel';
import { PanchangamPanel } from './components/PanchangamPanel';
import { PujaPanel } from './components/PujaPanel';
import { StoriesMediaPanel } from './components/StoriesMediaPanel';
import { ToursPanel } from './components/ToursPanel';
import { supabase } from './lib/supabase';

type NavSection =
  | 'overview'
  | 'banners'
  | 'exclusives'
  | 'panchangam'
  | 'communities'
  | 'stories'
  | 'puja'
  | 'tours'
  | 'lotus'
  | 'explore_store'
  | 'integrations';

type OverviewCounts = {
  panchangam: number;
  communities: number;
  stories: number;
  priests: number;
  bookings: number;
  orders: number;
  devotees: number;
};

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [section, setSection] = useState<NavSection>('overview');
  const [counts, setCounts] = useState<OverviewCounts>({
    panchangam: 0,
    communities: 0,
    stories: 0,
    priests: 0,
    bookings: 0,
    orders: 0,
    devotees: 0,
  });

  const checkAdminRole = async (userId: string) => {
    const { data } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle();
    setIsAdmin(Boolean(data));
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session ?? null);
      if (data.session?.user?.id) {
        await checkAdminRole(data.session.user.id);
      }
      setLoadingAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, next) => {
      setSession(next ?? null);
      if (next?.user?.id) {
        await checkAdminRole(next.user.id);
      } else {
        setIsAdmin(false);
      }
      setLoadingAuth(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    Promise.all([
      supabase.from('panchangam_days').select('id', { count: 'exact', head: true }),
      supabase.from('communities').select('id', { count: 'exact', head: true }),
      supabase.from('stories').select('id', { count: 'exact', head: true }),
      supabase.from('priests').select('id', { count: 'exact', head: true }),
      supabase.from('puja_bookings').select('id', { count: 'exact', head: true }),
      supabase.from('store_orders').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
    ]).then(([p, c, s, pr, b, o, u]) => {
      setCounts({
        panchangam: p.count ?? 0,
        communities: c.count ?? 0,
        stories: s.count ?? 0,
        priests: pr.count ?? 0,
        bookings: b.count ?? 0,
        orders: o.count ?? 0,
        devotees: u.count ?? 0,
      });
    });
  }, [isAdmin, section]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSigningIn(true);
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setAuthError(error.message);
      }
    } finally {
      setSigningIn(false);
    }
  };

  if (loadingAuth) {
    return (
      <div className="login-page">
        <div style={{ color: '#ffe8c2', fontWeight: 700, fontSize: 18 }}>
          Loading Kshetram Admin Portal...
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={handleLogin}>
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--maroon)' }}>
              Kshetram.
            </div>
            <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
              Sign in with your authorized Kshetram Admin email & password.
            </div>
          </div>

          {authError ? <div className="notice error">{authError}</div> : null}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Admin Email</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="m.ramasubbarao17@gmail.com"
                required
              />
            </div>
            <div className="field">
              <label>Password</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your Kshetram account password"
                required
              />
            </div>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={signingIn}
              style={{ marginTop: 6, padding: '12px 18px' }}>
              {signingIn ? 'Signing in...' : 'Sign In to Admin Portal'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="login-page">
        <div className="login-card">
          <h2 style={{ marginTop: 0, color: 'var(--danger)' }}>Admin Access Required</h2>
          <p style={{ fontSize: 14, color: 'var(--muted)' }}>
            Signed in as <strong>{session.user.email}</strong>, which is not yet in{' '}
            <code>public.admin_users</code>.
          </p>
          <p style={{ fontSize: 12, color: 'var(--muted)' }}>User ID: {session.user.id}</p>
          <button className="btn btn-primary" onClick={() => supabase.auth.signOut()}>
            Sign Out & Switch Account
          </button>
        </div>
      </div>
    );
  }

  const navItems: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={17} /> },
    { id: 'banners', label: 'Daily Banners (24h)', icon: <ImageIcon size={17} /> },
    { id: 'exclusives', label: 'Home Exclusives', icon: <Star size={17} /> },
    { id: 'panchangam', label: 'Panchangam (15-Day)', icon: <Calendar size={17} /> },
    { id: 'communities', label: 'Communities & Heads', icon: <Users size={17} /> },
    { id: 'stories', label: 'Stories & Music', icon: <BookOpen size={17} /> },
    { id: 'puja', label: 'Pandits & Puja', icon: <Flame size={17} /> },
    { id: 'tours', label: 'Tours & Yatras', icon: <Compass size={17} /> },
    { id: 'lotus', label: 'Lotus Rewards', icon: <Sparkles size={17} /> },
    { id: 'explore_store', label: 'Store & Support', icon: <ShoppingBag size={17} /> },
    { id: 'integrations', label: 'Storage & Waitlist', icon: <Settings size={17} /> },
  ];

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-box">
          <div className="brand-title">Kshetram.</div>
          <div className="brand-sub">Founder Command Center</div>
        </div>

        {navItems.map((item) => (
          <button
            key={item.id}
            className={`nav-btn ${section === item.id ? 'active' : ''}`}
            onClick={() => setSection(item.id)}>
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}

        <div className="sidebar-footer">
          <div style={{ fontSize: 12, color: 'rgba(255,238,217,0.8)', padding: '0 6px' }}>
            {session.user.email}
          </div>
          <button
            className="nav-btn"
            onClick={() => supabase.auth.signOut()}
            style={{ background: 'rgba(0,0,0,0.22)' }}>
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="main">
        {section === 'overview' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="page-header">
              <div>
                <h1 className="page-title">Kshetram Command Overview</h1>
                <p className="page-sub">
                  Manage daily Panchangam, temple communities, devotional music & stories, pujas, and store orders in real time.
                </p>
              </div>
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">Registered Devotees</div>
                <div className="stat-val">{counts.devotees}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Panchangam Days Cached</div>
                <div className="stat-val">{counts.panchangam}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Temple Communities</div>
                <div className="stat-val">{counts.communities}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Stories & Music Tracks</div>
                <div className="stat-val">{counts.stories}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Verified Priests</div>
                <div className="stat-val">{counts.priests}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Puja Bookings</div>
                <div className="stat-val">{counts.bookings}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Store Orders</div>
                <div className="stat-val">{counts.orders}</div>
              </div>
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Quick Actions</h3>
              <div className="row-actions">
                <button className="btn btn-primary" onClick={() => setSection('banners')}>
                  Publish 24h Daily Banner
                </button>
                <button className="btn btn-primary" onClick={() => setSection('exclusives')}>
                  Manage Home Exclusives
                </button>
                <button className="btn btn-primary" onClick={() => setSection('panchangam')}>
                  Edit 15-Day Panchangam Sheet
                </button>
                <button className="btn btn-gold" onClick={() => setSection('lotus')}>
                  Manage Lotus Rewards (108 / 1000)
                </button>
                <button className="btn btn-gold" onClick={() => setSection('communities')}>
                  Manage Communities & Access
                </button>
                <button className="btn btn-gold" onClick={() => setSection('stories')}>
                  Upload Music / Story Media
                </button>
                <button className="btn btn-secondary" onClick={() => setSection('puja')}>
                  Review Puja Bookings
                </button>
                <button className="btn btn-gold" onClick={() => setSection('tours')}>
                  Manage Tours &amp; Requests
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {section === 'banners' ? <DailyBannersPanel /> : null}
        {section === 'exclusives' ? <ExclusivesPanel /> : null}
        {section === 'panchangam' ? <PanchangamPanel /> : null}
        {section === 'communities' ? <CommunitiesPanel /> : null}
        {section === 'stories' ? <StoriesMediaPanel /> : null}
        {section === 'puja' ? <PujaPanel /> : null}
        {section === 'tours' ? <ToursPanel /> : null}
        {section === 'lotus' ? <LotusRewardsPanel /> : null}
        {section === 'explore_store' ? <ExploreStorePanel /> : null}
        {section === 'integrations' ? <IntegrationsPanel /> : null}
      </main>
    </div>
  );
}

export default App;

