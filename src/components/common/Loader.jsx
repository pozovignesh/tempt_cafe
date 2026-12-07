import React from 'react';

/** Large ripple-halo & conic sweep brand loader for fullscreen, page, and inline states. */
export const Loader = ({ variant = 'page', label = 'Loading...' }) => {
  if (variant === 'inline') {
    return (
      <div className="pos-loader pos-loader--inline" role="status" aria-live="polite" aria-label={label}>
        <span className="pos-loader__sweep pos-loader__sweep--sm" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div
      className={`pos-loader pos-loader--${variant}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="pos-loader__stage">
        <span className="pos-loader__ripple" aria-hidden="true" />
        <span className="pos-loader__ripple pos-loader__ripple--2" aria-hidden="true" />
        <span className="pos-loader__sweep" aria-hidden="true" />
        <div className="pos-loader__logo-wrap">
          <img src="./temptlogo.JPG" alt="TemptCafe" className="pos-loader__logo" />
        </div>
      </div>
    </div>
  );
};
