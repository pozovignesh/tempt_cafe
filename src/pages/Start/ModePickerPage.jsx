import React from 'react';
import { ArrowRightOutlined, LogoutOutlined, ShopOutlined, SnippetsOutlined } from '@ant-design/icons';
import '../../styles/landing.scss';

const MODES = [
  {
    id: 'billing',
    title: 'Billing',
    subtitle: 'POS Counter',
    desc: 'POS Billing, Products, Sales Reports and Settings — full access.',
    icon: <ShopOutlined />,
    cta: 'Open Billing',
  },
  {
    id: 'kot',
    title: 'KOT',
    subtitle: 'Kitchen Counter',
    desc: 'Kitchen KOT, Order History and theme only.',
    icon: <SnippetsOutlined />,
    cta: 'Open KOT',
  },
];

/** Counter picker shown right after login: Billing (full access) or KOT (kitchen only). */
export const ModePickerPage = ({ user, onSelectMode, onLogout }) => (
  <div className="mono-shell">
    <header className="mono-nav">
      <div className="mono-brand">
        <img src="./temptlogo.JPG" alt="TemptPOS" className="mono-brand__logo" />
        <div>
          <div className="mono-brand__name">TemptPOS</div>
          <div className="mono-brand__tag">
            {user?.name || user?.username} · {String(user?.role || 'staff').toUpperCase()}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button type="button" className="mono-btn-ghost" onClick={onLogout}>
          <LogoutOutlined /> Sign Out
        </button>
      </div>
    </header>

    <main className="companies-main">
      <div className="companies-head">
        <div>
          <div className="companies-head__eyebrow">Choose Counter</div>
          <h1 className="companies-head__title">Billing or KOT?</h1>
        </div>
      </div>

      <div className="companies-grid">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            className="company-card"
            onClick={() => onSelectMode(mode.id)}
          >
            <div>
              <div className="company-card__top">
                <div className="company-card__identity">
                  <span
                    className="company-card__logo"
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}
                  >
                    {mode.icon}
                  </span>
                  <div>
                    <div className="company-card__name">{mode.title}</div>
                    <span className="company-card__type">{mode.subtitle}</span>
                  </div>
                </div>
              </div>

              <div className="company-card__meta" style={{ marginTop: 14 }}>
                <span>{mode.desc}</span>
              </div>
            </div>

            <div className="company-card__foot">
              <span className="company-card__status">Ready</span>
              <span>
                {mode.cta} <ArrowRightOutlined />
              </span>
            </div>
          </button>
        ))}
      </div>
    </main>
  </div>
);
