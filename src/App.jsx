import React, { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useBackClose } from './js/utils/backClose.js';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { App as AntdApp, ConfigProvider, Drawer, theme, message } from 'antd';
import { AppstoreOutlined, BarChartOutlined, DashboardOutlined, FileTextOutlined, SettingOutlined, ShopOutlined, SnippetsOutlined, } from '@ant-design/icons';
import dayjs from 'dayjs';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { PosProvider, usePos } from './context/PosContext.jsx';
import { Loader } from './components/common/Loader.jsx';
import { KotNoticeListener } from './components/layout/KotNoticeListener.jsx';
import { MobileTopbar } from './components/layout/MobileTopbar.jsx';
import { SidebarNav } from './components/layout/SidebarNav.jsx';
import { ModePickerPage } from './pages/Start/ModePickerPage.jsx';
import { LoginPage } from './pages/Auth/LoginPage.jsx';
// Pages load in their own chunk, so one heavy screen (e.g. charts) does not slow the others.
const lazyPage = (load, name) => lazy(() => load().then((mod) => ({ default: mod[name] })));
const loadPosPage = () => import('./pages/Pos/PosPage.jsx');
const loadKotPage = () => import('./pages/Kot/KotPage.jsx');
const loadOrdersPage = () => import('./pages/Orders/OrdersPage.jsx');
const loadMenuPage = () => import('./pages/Menu/MenuPage.jsx');
const loadReportsPage = () => import('./pages/Reports/ReportsPage.jsx');
const loadSettingsPage = () => import('./pages/Settings/SettingsPage.jsx');
const loadDashboardPage = () => import('./pages/Dashboard/SalesDashboardPage.jsx');
const PosPage = lazyPage(loadPosPage, 'PosPage');
const KotPage = lazyPage(loadKotPage, 'KotPage');
const OrdersPage = lazyPage(loadOrdersPage, 'OrdersPage');
const MenuPage = lazyPage(loadMenuPage, 'MenuPage');
const ReportsPage = lazyPage(loadReportsPage, 'ReportsPage');
const SettingsPage = lazyPage(loadSettingsPage, 'SettingsPage');
const SalesDashboardPage = lazyPage(loadDashboardPage, 'SalesDashboardPage');
import { deriveThemeCssVars, resolveThemeConfig } from './js/utils/themes.js';
const NAV_ITEMS = [
    { key: 'pos', path: '/pos', label: 'POS Billing', icon: <ShopOutlined />, roles: ['owner', 'cashier'] },
    { key: 'kot', path: '/kot', label: 'Kitchen KOT', icon: <SnippetsOutlined />, roles: ['owner', 'cashier', 'kitchen'] },
    { key: 'orders', path: '/orders', label: 'Order History', icon: <FileTextOutlined />, roles: ['owner', 'cashier'] },
    { key: 'dashboard', path: '/dashboard', label: 'Dashboard', icon: <DashboardOutlined />, roles: ['owner'] },
    { key: 'menu', path: '/products', label: 'Products', icon: <AppstoreOutlined />, roles: ['owner'] },
    { key: 'reports', path: '/reports', label: 'Sales Reports', icon: <BarChartOutlined />, roles: ['owner'] },
    { key: 'settings', path: '/settings', label: 'Settings', icon: <SettingOutlined />, roles: ['owner'] },
];
const ACTIVE_MODE_KEY = 'temptcafe_mode_v1';
const KOT_MODE_KEYS = ['kot', 'orders'];
const AppShell = () => {
    const { user, checkingAuth, logout } = useAuth();
    const { settings, updateSettings, orders, kotTickets, lastKotNotice, syncStatus } = usePos();
    const location = useLocation();
    const navigate = useNavigate();
    const [activeMode, setActiveMode] = useState(() => {
        try {
            return sessionStorage.getItem(ACTIVE_MODE_KEY);
        }
        catch {
            return null;
        }
    });
    const visibleNavItems = useMemo(() => {
        if (activeMode === 'kot') {
            return NAV_ITEMS.filter((item) => KOT_MODE_KEYS.includes(item.key));
        }
        if (activeMode === 'billing') {
            return NAV_ITEMS;
        }
        const userRole = user?.role || 'cashier';
        return NAV_ITEMS.filter((item) => item.roles.includes(userRole));
    }, [activeMode, user?.role]);
    const defaultRoute = useMemo(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('view') === 'kds')
            return '/kot';
        if (activeMode === 'kot')
            return '/kot';
        if (activeMode === 'billing')
            return '/pos';
        return user?.role === 'kitchen' ? '/kot' : '/pos';
    }, [location.search, user?.role, activeMode]);
    const activeTab = useMemo(() => {
        const matched = visibleNavItems.find((item) => item.path === location.pathname);
        return matched?.key || visibleNavItems[0]?.key || 'pos';
    }, [visibleNavItems, location.pathname]);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    useBackClose(mobileNavOpen, () => setMobileNavOpen(false));
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        try {
            return localStorage.getItem('temptcafe_sidebar_collapsed') === '1';
        }
        catch {
            return false;
        }
    });
    const toggleSidebarCollapse = () => {
        setSidebarCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('temptcafe_sidebar_collapsed', next ? '1' : '0');
            }
            catch {
                // Ignore storage error
            }
            return next;
        });
    };
    const resolvedTheme = useMemo(() => resolveThemeConfig(settings.theme), [settings.theme]);
    const cssVars = useMemo(() => deriveThemeCssVars(resolvedTheme), [resolvedTheme]);
    const antdTheme = useMemo(() => ({
        algorithm: resolvedTheme.mode === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
            fontFamily: "'Plus Jakarta Sans', 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            colorPrimary: resolvedTheme.primaryColor,
            colorLink: resolvedTheme.textPrimary,
            colorLinkHover: '#32CD32',
            colorBgBase: resolvedTheme.bgSurface,
            colorBgLayout: resolvedTheme.bgBase,
            colorBgContainer: resolvedTheme.bgSurface,
            colorBgElevated: resolvedTheme.bgSurface,
            colorBorder: cssVars['--border-color'],
            colorBorderSecondary: cssVars['--border-color'],
            colorText: resolvedTheme.textPrimary,
            colorTextSecondary: cssVars['--text-secondary'],
            controlHeight: 40,
            controlHeightSM: 26,
            borderRadius: 4,
            borderRadiusLG: 6,
            borderRadiusSM: 3,
            borderRadiusXS: 2,
            wireframe: false,
        },
    }), [resolvedTheme, cssVars]);
    // Warm the page chunks in the background, so a tap opens the next screen at once.
    useEffect(() => {
        if (!user)
            return undefined;
        const timer = window.setTimeout(() => {
            void loadPosPage();
            void loadKotPage();
            void loadOrdersPage();
            void loadMenuPage();
            void loadReportsPage();
            void loadSettingsPage();
        }, 1200);
        return () => window.clearTimeout(timer);
    }, [user]);
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const pairParam = params.get('pair')?.trim().toUpperCase();
        if (pairParam && pairParam !== settings.kotPairingCode) {
            updateSettings({ ...settings, kotPairingCode: pairParam });
        }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const activeKotCount = useMemo(() => kotTickets.filter((k) => k.status === 'pending' || k.status === 'preparing').length, [kotTickets]);
    useLayoutEffect(() => {
        const rootStyle = document.documentElement.style;
        for (const [k, v] of Object.entries(cssVars)) {
            rootStyle.setProperty(k, v);
        }
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) {
            metaTheme.setAttribute('content', resolvedTheme.bgSurface);
        }
    }, [cssVars, resolvedTheme.bgSurface]);
    const todayStats = useMemo(() => {
        const today = dayjs();
        const todayPaid = orders.filter((o) => o.status === 'completed' && dayjs(o.createdAt).isSame(today, 'day'));
        return {
            count: todayPaid.length,
            total: todayPaid.reduce((s, o) => s + o.total, 0),
        };
    }, [orders]);
    const applyQuickPreset = (preset) => {
        updateSettings({ ...settings, theme: preset.config });
        message.success(`Theme: ${preset.name}`);
    };
    const handleSelectTab = (key) => {
        const target = visibleNavItems.find((item) => item.key === key);
        if (target) {
            navigate(target.path);
        }
        setMobileNavOpen(false);
    };
    const handleSelectMode = (mode) => {
        setActiveMode(mode);
        try {
            sessionStorage.setItem(ACTIVE_MODE_KEY, mode);
        }
        catch {
            // Ignore storage error
        }
        navigate(mode === 'kot' ? '/kot' : '/pos', { replace: true });
    };
    const handleSwitchMode = () => {
        setActiveMode(null);
        try {
            sessionStorage.removeItem(ACTIVE_MODE_KEY);
        }
        catch {
            // Ignore storage error
        }
        setMobileNavOpen(false);
        navigate('/mode', { replace: true });
    };
    const handleLogout = () => {
        setActiveMode(null);
        try {
            sessionStorage.removeItem(ACTIVE_MODE_KEY);
        }
        catch {
            // Ignore storage error
        }
        logout();
        setMobileNavOpen(false);
        navigate('/', { replace: true });
    };
    const activeLabel = visibleNavItems.find((i) => i.key === activeTab)?.label ?? settings.shopName;
    const sharedSidebarProps = {
        shopName: settings.shopName,
        userName: user?.name,
        userRole: user?.role,
        canAccessSettings: visibleNavItems.some((item) => item.key === 'settings'),
        currencySymbol: settings.currencySymbol,
        navItems: visibleNavItems,
        activeTab,
        activeKotCount,
        activePresetId: resolvedTheme.presetId,
        todayStats,
        syncStatus,
        onSelectTab: handleSelectTab,
        onToggleCollapse: toggleSidebarCollapse,
        onApplyPreset: applyQuickPreset,
        onSwitchMode: handleSwitchMode,
        onLogout: handleLogout,
    };
    const canAccess = (key) => visibleNavItems.some((item) => item.key === key);
    if (checkingAuth) {
        return (<ConfigProvider theme={antdTheme}>
        <AntdApp>
          <Loader variant="fullscreen"/>
        </AntdApp>
      </ConfigProvider>);
    }
    if (!user) {
        return (<ConfigProvider theme={antdTheme}>
        <AntdApp>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace/>}/>
            <Route path="/login" element={<LoginPage shopName={settings.shopName}/>}/>
            <Route path="*" element={<Navigate to="/login" replace/>}/>
          </Routes>
        </AntdApp>
      </ConfigProvider>);
    }
    const isKdsDirect = new URLSearchParams(location.search).get('view') === 'kds';
    if (!activeMode && !isKdsDirect) {
        return (<ConfigProvider theme={antdTheme}>
        <AntdApp>
          <Routes>
            <Route path="/mode" element={<ModePickerPage user={user} onSelectMode={handleSelectMode} onLogout={handleLogout}/>}/>
            <Route path="*" element={<Navigate to="/mode" replace/>}/>
          </Routes>
        </AntdApp>
      </ConfigProvider>);
    }
    return (<ConfigProvider theme={antdTheme}>
      <AntdApp>
        <KotNoticeListener notice={lastKotNotice}/>
        <div className={`app-shell ${sidebarCollapsed ? 'app-shell--collapsed' : ''}`}>
          <aside className="app-sidebar">
            <SidebarNav {...sharedSidebarProps} collapsed={sidebarCollapsed}/>
          </aside>

          <div className="app-content">
            <MobileTopbar shopName={settings.shopName} activeLabel={activeLabel} showKotPill={activeTab !== 'kot'} activeKotCount={activeKotCount} syncStatus={syncStatus} onOpenMenu={() => setMobileNavOpen(true)} onOpenKot={() => navigate('/kot')}/>

            <main className="app-main">
              <Suspense fallback={<Loader variant="page"/>}>
              <Routes>
                <Route path="/mode" element={<ModePickerPage user={user} onSelectMode={handleSelectMode} onLogout={handleLogout}/>}/>
                <Route path="/login" element={<Navigate to={defaultRoute} replace/>}/>
                <Route path="/" element={<Navigate to={defaultRoute} replace/>}/>
                <Route path="/pos" element={canAccess('pos') ? <PosPage /> : <Navigate to={defaultRoute} replace/>}/>
                <Route path="/kot" element={canAccess('kot') ? <KotPage /> : <Navigate to={defaultRoute} replace/>}/>
                <Route path="/orders" element={canAccess('orders') ? <OrdersPage /> : <Navigate to={defaultRoute} replace/>}/>
                <Route path="/dashboard" element={canAccess('dashboard') ? <SalesDashboardPage /> : <Navigate to={defaultRoute} replace/>}/>
                <Route path="/products" element={canAccess('menu') ? <MenuPage /> : <Navigate to={defaultRoute} replace/>}/>
                <Route path="/reports" element={canAccess('reports') ? <ReportsPage /> : <Navigate to={defaultRoute} replace/>}/>
                <Route path="/settings" element={canAccess('settings') ? <SettingsPage /> : <Navigate to={defaultRoute} replace/>}/>
                <Route path="*" element={<Navigate to={defaultRoute} replace/>}/>
              </Routes>
              </Suspense>
            </main>
          </div>

          <Drawer open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} placement="left" width={246} closable={false} classNames={{ body: 'mobile-drawer-body' }}>
            <SidebarNav {...sharedSidebarProps} collapsed={false} isDrawer/>
          </Drawer>
        </div>
      </AntdApp>
    </ConfigProvider>);
};
export const App = () => (<BrowserRouter>
    <AuthProvider>
      <PosProvider>
        <AppShell />
      </PosProvider>
    </AuthProvider>
  </BrowserRouter>);
export default App;
