import React from 'react';
import { Button } from 'antd';
import { CloudSyncOutlined, DisconnectOutlined, MenuOutlined } from '@ant-design/icons';
import { syncStatusLabel } from '../../js/services/syncEngine.js';

/** Compact top bar rendered on mobile and tablet viewports. */
export const MobileTopbar = ({ shopName, activeLabel, showKotPill, activeKotCount, syncStatus, onOpenMenu, onOpenKot, }) => (<header className="mobile-topbar">
    <div className="mobile-topbar__brand">
      <Button size="small" icon={<MenuOutlined />} aria-label="Open menu" onClick={onOpenMenu}/>
      <img src="./temptlogo.JPG" alt={shopName} className="mobile-topbar__logo"/>
      <span>{activeLabel}</span>
      {showKotPill && activeKotCount > 0 && (<button type="button" className="mobile-kot-pill" onClick={onOpenKot}>
          KOT {activeKotCount}
        </button>)}
      {syncStatus && (<span
          className={`sync-pill sync-pill--${syncStatus.online && syncStatus.state !== 'offline' ? 'ok' : 'warn'}`}
          title={syncStatus.error || syncStatusLabel(syncStatus)}
        >
          {syncStatus.online && syncStatus.state !== 'offline' ? <CloudSyncOutlined /> : <DisconnectOutlined />}
          {syncStatusLabel(syncStatus)}
        </span>)}
    </div>
  </header>);
