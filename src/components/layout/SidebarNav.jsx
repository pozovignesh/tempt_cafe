import React from 'react';
import { Tooltip } from 'antd';
import { LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined, SwapOutlined, UserOutlined } from '@ant-design/icons';
import { formatCurrency } from '../../js/utils/billing.js';
import { THEME_PRESETS } from '../../js/utils/themes.js';
import { syncStatusLabel } from '../../js/services/syncEngine.js';
/** Collapsible POS sidebar body reused in both desktop rail and mobile drawer. */
export const SidebarNav = ({ shopName, userName, userRole, canAccessSettings, currencySymbol, navItems, activeTab, activeKotCount, activePresetId, todayStats, syncStatus, collapsed, isDrawer = false, onSelectTab, onToggleCollapse, onApplyPreset, onSwitchMode, onLogout, }) => (<>
    <div className="app-sidebar__top">
      <div className="app-brand">
        <div className="app-brand__left">
          <img src="./temptlogo.JPG" alt={shopName} className="app-brand__logo"/>
          {!collapsed && (<div className="app-brand__text">
              <span className="app-brand__name">{shopName}</span>
              <span className="app-brand__sub">POS Terminal</span>
            </div>)}
        </div>
        {!isDrawer && (<Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} placement="right">
            <button type="button" className="sidebar-collapse-btn" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={onToggleCollapse}>
              {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            </button>
          </Tooltip>)}
      </div>

      <nav className="side-nav" aria-label="Sidebar navigation">
        {navItems.map((item) => {
        const isActive = activeTab === item.key;
        const btn = (<button key={item.key} type="button" className={`side-nav__btn ${isActive ? 'side-nav__btn--active' : ''}`} onClick={() => onSelectTab(item.key)}>
              <span className="side-nav__btn-left">
                <span className="side-nav__icon">
                  {item.icon}
                  {collapsed && item.key === 'kot' && activeKotCount > 0 && (<span className={`side-nav__dot ${isActive ? 'side-nav__dot--active' : ''}`}/>)}
                </span>
                {!collapsed && <span>{item.label}</span>}
              </span>
              {!collapsed && item.key === 'kot' && activeKotCount > 0 && (<span className={`side-nav__badge ${isActive ? 'side-nav__badge--active' : ''}`}>
                  {activeKotCount}
                </span>)}
            </button>);
        return collapsed ? (<Tooltip key={item.key} title={item.key === 'kot' && activeKotCount > 0
                ? `${item.label} (${activeKotCount})`
                : item.label} placement="right">
              {btn}
            </Tooltip>) : (btn);
    })}
      </nav>
    </div>

    <div className="app-sidebar__bottom">
      {!collapsed ? (<>
          <div className="sidebar-theme-box">
            <span className="sidebar-theme-box__label">Theme</span>
            <div className="sidebar-theme-box__dots">
              {THEME_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (<Tooltip key={preset.id} title={`${preset.name} (${preset.subtitle})`}>
                    <button type="button" aria-label={`Apply ${preset.name} theme`} className={`theme-dot theme-dot--${preset.id} ${isActive ? 'theme-dot--active' : ''}`} onClick={() => onApplyPreset(preset)}/>
                  </Tooltip>);
        })}
            </div>
          </div>

          <div className={`sidebar-sync sidebar-sync--${syncStatus && syncStatus.online && syncStatus.state !== 'offline' ? 'ok' : 'warn'}`} title={syncStatus?.error || syncStatusLabel(syncStatus)}>
            <span className="sidebar-sync__dot"/>
            <span className="sidebar-sync__text">{syncStatusLabel(syncStatus)}</span>
          </div>

          <div className="today-pill">
            <span className="today-pill__label">Today&apos;s Sales</span>
            <span className="today-pill__val">
              {todayStats.count} bills · {formatCurrency(todayStats.total, currencySymbol)}
            </span>
          </div>

          <div className={`sidebar-profile ${activeTab === 'settings' ? 'sidebar-profile--active' : ''}`}>
            <button type="button" className="sidebar-profile__main" onClick={() => canAccessSettings && onSelectTab('settings')} disabled={!canAccessSettings}>
              <span className="sidebar-profile__avatar">
                <UserOutlined />
                <span className="sidebar-profile__online" aria-hidden="true"/>
              </span>
              <span className="sidebar-profile__info">
                <span className="sidebar-profile__name">{userName || shopName}</span>
                <span className="sidebar-profile__sub">{userRole ? userRole.toUpperCase() : 'POS'}</span>
              </span>
            </button>
            {onSwitchMode && (
              <Tooltip title="Switch Counter">
                <button type="button" aria-label="Switch counter" className="sidebar-profile__logout" onClick={onSwitchMode}>
                  <SwapOutlined />
                </button>
              </Tooltip>
            )}
            <Tooltip title="Sign Out">
              <button type="button" aria-label="Sign out" className="sidebar-profile__logout" onClick={onLogout}>
                <LogoutOutlined />
              </button>
            </Tooltip>
          </div>
        </>) : (<>
          <div className="sidebar-theme-box--collapsed">
            {THEME_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (<Tooltip key={preset.id} title={preset.name} placement="right">
                  <button type="button" aria-label={`Apply ${preset.name} theme`} className={`theme-dot theme-dot--${preset.id} ${isActive ? 'theme-dot--active' : ''}`} onClick={() => onApplyPreset(preset)}/>
                </Tooltip>);
        })}
          </div>

          <Tooltip title={`${userName || shopName} (${userRole || 'pos'}) — Sign Out`} placement="right">
            <button type="button" aria-label="Sign out" className="sidebar-profile__compact" onClick={onLogout}>
              <span className="sidebar-profile__avatar">
                <UserOutlined />
                <span className="sidebar-profile__online" aria-hidden="true"/>
              </span>
            </button>
          </Tooltip>
        </>)}
    </div>
  </>);
