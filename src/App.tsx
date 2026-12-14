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
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  UserCog,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CommunitiesPanel } from './components/CommunitiesPanel';
import { DailyBannersPanel } from './components/DailyBannersPanel';
import { ExclusivesPanel } from './components/ExclusivesPanel';
import { ExploreStorePanel } from './components/ExploreStorePanel';
import { IntegrationsPanel } from './components/IntegrationsPanel';
import { LotusRewardsPanel } from './components/LotusRewardsPanel';
import { ManagersPanel } from './components/ManagersPanel';
import { PanchangamPanel } from './components/PanchangamPanel';
import { PujaPanel } from './components/PujaPanel';
import { StoriesMediaPanel } from './components/StoriesMediaPanel';
import { ToursPanel } from './components/ToursPanel';
import { supabase } from './lib/supabase';
import { type AdminManager, MANAGED_SECTION_OPTIONS, type ManagedSectionKey } from './types';

type PortalMode = 'admin' | 'manager';

type NavSection =
  | 'overview'
  | ManagedSectionKey
  | 'managers'
  | 'integrations';

type OverviewCounts = {
  panchangam: number;
  communities: number;
  stories: number;
  priests: number;
  bookings: number;
  orders: number;
  devotees: number;
  tours: number;
};

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [portalMode, setPortalMode] = useState<PortalMode>(() => {
    try {
      const saved = localStorage.getItem('kshetram_portal_mode');
      return saved === 'manager' ? 'manager' : 'admin';
    } catch {
      return 'admin';
    }
  });
  const [isAdmin, setIsAdmin] = useState(false);
  const [managerProfile, setManagerProfile] = useState<AdminManager | null>(null);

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
    tours: 0,
  });

  const selectPortalMode = (mode: PortalMode) => {
    setPortalMode(mode);
    setAuthError(null);
    setSection('overview');
    try {
      localStorage.setItem('kshetram_portal_mode', mode);
    } catch {
      // ignore storage failure
    }
  };

  const loadRoles = async (userId: string, userEmail?: string | null) => {
    const cleanEmail = (userEmail ?? '').trim().toLowerCase();
    const [adminRes, mgrUidRes, mgrEmailRes] = await Promise.all([
      supabase.from('admin_users').select('user_id').eq('user_id', userId).maybeSingle(),
      supabase
        .from('admin_managers')
        .select('*')
        .eq('is_active', true)
        .eq('user_id', userId)
        .maybeSingle(),
      cleanEmail
        ? supabase
            .from('admin_managers')
            .select('*')
            .eq('is_active', true)
            .ilike('email', cleanEmail)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    setIsAdmin(Boolean(adminRes.data));
    const resolvedMgr = (mgrUidRes.data ?? mgrEmailRes.data) as AdminManager | null;
    setManagerProfile(resolvedMgr);
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session ?? null);
      if (data.session?.user?.id) {
        await loadRoles(data.session.user.id, data.session.user.email);
      }
      setLoadingAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, next) => {
      setSession(next ?? null);
      if (next?.user?.id) {
        await loadRoles(next.user.id, next.user.email);
      } else {
        setIsAdmin(false);
        setManagerProfile(null);
      }
      setLoadingAuth(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const hasAuthorizedWorkspace =
    (portalMode === 'admin' && isAdmin) || (portalMode === 'manager' && Boolean(managerProfile));

  const managerAllowedSet = new Set<string>(managerProfile?.allowed_sections ?? []);

  const canViewSection = (key: NavSection): boolean => {
    if (portalMode === 'admin') return isAdmin;
    if (key === 'overview') return Boolean(managerProfile);
    if (key === 'managers' || key === 'integrations') return false;
    return managerAllowedSet.has(key);
  };

  useEffect(() => {
    if (!hasAuthorizedWorkspace) return;
    Promise.all([
      supabase.from('panchangam_days').select('id', { count: 'exact', head: true }),
      supabase.from('communities').select('id', { count: 'exact', head: true }),
      supabase.from('stories').select('id', { count: 'exact', head: true }),
      supabase.from('priests').select('id', { count: 'exact', head: true }),
      supabase.from('puja_bookings').select('id', { count: 'exact', head: true }),
      supabase.from('store_orders').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('tour_packages').select('id', { count: 'exact', head: true }),
    ]).then(([p, c, s, pr, b, o, u, t]) => {
      setCounts({
        panchangam: p.count ?? 0,
        communities: c.count ?? 0,
        stories: s.count ?? 0,
        priests: pr.count ?? 0,
        bookings: b.count ?? 0,
        orders: o.count ?? 0,
        devotees: u.count ?? 0,
        tours: t.count ?? 0,
      });
    });
  }, [hasAuthorizedWorkspace, section]);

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
          Loading Kshetram Operations Portal...
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={handleLogin}>
          <div className="brand-row" style={{ marginBottom: 16 }}>
            <img src="/kshetram-logo.jpg" alt="Kshetram Lotus" className="brand-emblem" />
            <div>
              <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--maroon)', lineHeight: 1.05 }}>
                Kshetram.
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>
                Sanatana Spiritual Operations &amp; CMS
              </div>
            </div>
          </div>

          <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--muted)', marginBottom: 8, letterSpacing: '0.04em' }}>
            WHO IS SIGNING IN?
          </div>
          <div className="role-grid">
            <button
              type="button"
              className={`role-option ${portalMode === 'admin' ? 'active' : ''}`}
              onClick={() => selectPortalMode('admin')}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--maroon)', fontWeight: 800, fontSize: 14 }}>
                <ShieldCheck size={16} />
                <span>Admin Login</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
                Full control &amp; manager access
              </div>
            </button>

            <button
              type="button"
              className={`role-option ${portalMode === 'manager' ? 'active' : ''}`}
              onClick={() => selectPortalMode('manager')}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--maroon)', fontWeight: 800, fontSize: 14 }}>
                <UserCog size={16} />
                <span>Manager Login</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>
                Assigned sections workspace
              </div>
            </button>
          </div>

          {authError ? <div className="notice error">{authError}</div> : null}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>{portalMode === 'admin' ? 'Admin Email' : 'Assigned Manager Email'}</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  portalMode === 'admin' ? 'm.ramasubbarao17@gmail.com' : 'manager@kshetram.app'
                }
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
              {signingIn
                ? 'Signing in...'
                : portalMode === 'admin'
                  ? 'Sign In to Admin Dashboard'
                  : 'Sign In to Manager Dashboard'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (!hasAuthorizedWorkspace) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="brand-row" style={{ marginBottom: 14 }}>
            <img src="/kshetram-logo.jpg" alt="Kshetram Lotus" className="brand-emblem" />
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--maroon)' }}>Kshetram.</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{session.user.email}</div>
            </div>
          </div>

          <h2 style={{ marginTop: 0, fontSize: 20, color: 'var(--danger)' }}>
            {portalMode === 'admin' ? 'Admin Access Required' : 'Manager Access Not Found'}
          </h2>
          <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.55 }}>
            {portalMode === 'admin'
              ? `Signed in as ${session.user.email}, which is not listed in Admin accounts.`
              : `No active Manager role has been granted yet for ${session.user.email}. Ask an Admin to add your email under "Managers & Access".`}
          </p>

          <div className="row-actions" style={{ marginTop: 14 }}>
            {portalMode === 'admin' && managerProfile ? (
              <button className="btn btn-gold" onClick={() => selectPortalMode('manager')}>
                Open My Manager Dashboard ›
              </button>
            ) : null}
            {portalMode === 'manager' && isAdmin ? (
              <button className="btn btn-gold" onClick={() => selectPortalMode('admin')}>
                Open Admin Dashboard ›
              </button>
            ) : null}
            <button className="btn btn-primary" onClick={() => supabase.auth.signOut()}>
              Sign Out &amp; Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allNavItems: { id: NavSection; label: string; icon: React.ReactNode }[] = [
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
    { id: 'managers', label: 'Managers & Access', icon: <ShieldCheck size={17} /> },
    { id: 'integrations', label: 'Storage & Waitlist', icon: <Settings size={17} /> },
  ];

  const navItems = allNavItems.filter((item) => canViewSection(item.id));
  const activeSection = canViewSection(section) ? section : 'overview';

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-box">
          <div className="brand-row">
            <img src="/kshetram-logo.jpg" alt="Kshetram Lotus" className="brand-emblem" />
            <div>
              <div className="brand-title">Kshetram.</div>
              <div className="brand-sub">Sanatana Spiritual Ecosystem</div>
            </div>
          </div>
          <div className="brand-role-pill">
            {portalMode === 'admin' ? 'Founder Admin Dashboard' : 'Team Manager Dashboard'}
          </div>
        </div>

        {navItems.map((item) => (
          <button
            key={item.id}
            className={`nav-btn ${activeSection === item.id ? 'active' : ''}`}
            onClick={() => setSection(item.id)}>
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}

        <div className="sidebar-footer">
          <div style={{ fontSize: 12, color: 'rgba(255,238,217,0.88)', padding: '0 6px', fontWeight: 600 }}>
            {portalMode === 'manager' && managerProfile?.display_name
              ? `${managerProfile.display_name} (${session.user.email})`
              : session.user.email}
          </div>

          {isAdmin && managerProfile ? (
            <button
              className="nav-btn"
              onClick={() => selectPortalMode(portalMode === 'admin' ? 'manager' : 'admin')}
              style={{ background: 'rgba(243,210,122,0.16)', color: '#f8de96' }}>
              <UserCog size={16} />
              <span>
                {portalMode === 'admin' ? 'Preview Manager View' : 'Back to Admin View'}
              </span>
            </button>
          ) : null}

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
        {/* Consistent Kshetram Brand & Role Header across Admin and Manager Dashboards */}
        <div className="workspace-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src="/kshetram-logo.jpg"
              alt="Kshetram Logo"
              style={{ width: 34, height: 34, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--gold)' }}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--maroon)' }}>
                Kshetram. {portalMode === 'admin' ? 'Admin Portal' : 'Manager Portal'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                {portalMode === 'admin'
                  ? 'Founder Command Suite · Full Access'
                  : `Managed by ${managerProfile?.display_name || session.user.email} · ${managerProfile?.allowed_sections.length ?? 0} Modules Enabled`}
              </div>
            </div>
          </div>

          <div className="row-actions">
            <span className="badge">
              {portalMode === 'admin' ? 'ADMIN' : 'MANAGER'}
            </span>
            <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>
              {session.user.email}
            </span>
          </div>
        </div>

        {activeSection === 'overview' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="page-header">
              <div>
                <h1 className="page-title">
                  {portalMode === 'admin'
                    ? 'Kshetram Command Overview'
                    : `Welcome, ${managerProfile?.display_name || 'Manager'}`}
                </h1>
                <p className="page-sub">
                  {portalMode === 'admin'
                    ? 'Manage daily Panchangam, temple communities, stories, pujas, tours, store & team manager permissions in real time.'
                    : 'Use the sidebar sections granted by Admin to manage Kshetram content and devotee operations in real time.'}
                </p>
              </div>
            </div>

            {portalMode === 'manager' && managerProfile ? (
              <div className="card" style={{ borderColor: 'var(--gold)', background: 'var(--gold-soft)' }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--maroon)', marginBottom: 8 }}>
                  YOUR ASSIGNED KSHETRAM SECTIONS
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {managerProfile.allowed_sections.map((secKey) => {
                    const info = MANAGED_SECTION_OPTIONS.find((o) => o.key === secKey);
                    return (
                      <button
                        key={secKey}
                        type="button"
                        className="btn btn-secondary"
                        style={{ borderColor: 'var(--gold)' }}
                        onClick={() => setSection(secKey)}>
                        {info?.label ?? secKey} ›
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="stats-grid">
              {portalMode === 'admin' ? (
                <div className="stat-card">
                  <div className="stat-label">Registered Devotees</div>
                  <div className="stat-val">{counts.devotees}</div>
                </div>
              ) : null}
              {canViewSection('panchangam') ? (
                <div className="stat-card">
                  <div className="stat-label">Panchangam Days Cached</div>
                  <div className="stat-val">{counts.panchangam}</div>
                </div>
              ) : null}
              {canViewSection('communities') ? (
                <div className="stat-card">
                  <div className="stat-label">Temple Communities</div>
                  <div className="stat-val">{counts.communities}</div>
                </div>
              ) : null}
              {canViewSection('stories') ? (
                <div className="stat-card">
                  <div className="stat-label">Stories &amp; Music Tracks</div>
                  <div className="stat-val">{counts.stories}</div>
                </div>
              ) : null}
              {canViewSection('puja') ? (
                <>
                  <div className="stat-card">
                    <div className="stat-label">Verified Priests</div>
                    <div className="stat-val">{counts.priests}</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-label">Puja Bookings</div>
                    <div className="stat-val">{counts.bookings}</div>
                  </div>
                </>
              ) : null}
              {canViewSection('tours') ? (
                <div className="stat-card">
                  <div className="stat-label">Spiritual Tour Packages</div>
                  <div className="stat-val">{counts.tours}</div>
                </div>
              ) : null}
              {canViewSection('explore_store') ? (
                <div className="stat-card">
                  <div className="stat-label">Store Orders</div>
                  <div className="stat-val">{counts.orders}</div>
                </div>
              ) : null}
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Quick Actions</h3>
              <div className="row-actions">
                {canViewSection('banners') ? (
                  <button className="btn btn-primary" onClick={() => setSection('banners')}>
                    Publish 24h Daily Banner
                  </button>
                ) : null}
                {canViewSection('exclusives') ? (
                  <button className="btn btn-primary" onClick={() => setSection('exclusives')}>
                    Manage Home Exclusives
                  </button>
                ) : null}
                {canViewSection('panchangam') ? (
                  <button className="btn btn-primary" onClick={() => setSection('panchangam')}>
                    Edit 15-Day Panchangam Sheet
                  </button>
                ) : null}
                {canViewSection('lotus') ? (
                  <button className="btn btn-gold" onClick={() => setSection('lotus')}>
                    Manage Lotus Rewards (108 / 1000)
                  </button>
                ) : null}
                {canViewSection('communities') ? (
                  <button className="btn btn-gold" onClick={() => setSection('communities')}>
                    Manage Communities &amp; Access
                  </button>
                ) : null}
                {canViewSection('stories') ? (
                  <button className="btn btn-gold" onClick={() => setSection('stories')}>
                    Upload Music / Story Media
                  </button>
                ) : null}
                {canViewSection('puja') ? (
                  <button className="btn btn-secondary" onClick={() => setSection('puja')}>
                    Review Puja Bookings
                  </button>
                ) : null}
                {canViewSection('tours') ? (
                  <button className="btn btn-gold" onClick={() => setSection('tours')}>
                    Manage Tours &amp; Requests
                  </button>
                ) : null}
                {portalMode === 'admin' ? (
                  <button className="btn btn-primary" onClick={() => setSection('managers')}>
                    Manage Team Managers
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {activeSection === 'banners' ? <DailyBannersPanel /> : null}
        {activeSection === 'exclusives' ? <ExclusivesPanel /> : null}
        {activeSection === 'panchangam' ? <PanchangamPanel /> : null}
        {activeSection === 'communities' ? <CommunitiesPanel /> : null}
        {activeSection === 'stories' ? <StoriesMediaPanel /> : null}
        {activeSection === 'puja' ? <PujaPanel /> : null}
        {activeSection === 'tours' ? <ToursPanel /> : null}
        {activeSection === 'lotus' ? <LotusRewardsPanel /> : null}
        {activeSection === 'explore_store' ? <ExploreStorePanel /> : null}
        {activeSection === 'managers' && portalMode === 'admin' ? (
          <ManagersPanel currentUserId={session.user.id} />
        ) : null}
        {activeSection === 'integrations' && portalMode === 'admin' ? (
          <IntegrationsPanel />
        ) : null}
      </main>
    </div>
  );
}

export default App;
