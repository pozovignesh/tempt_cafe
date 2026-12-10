import React from 'react';
import { AppstoreOutlined, CheckCircleOutlined, PercentageOutlined, WarningOutlined } from '@ant-design/icons';

/** KPI strip above Product & Category master tables (same look as Bills page). */
export const MenuStatsRow = ({ total, activeCount, lowOrOutCount, avgMargin }) => (
  <div className="orders__kpis">
    <div className="orders-kpi">
      <span className="orders-kpi__icon"><AppstoreOutlined /></span>
      <strong className="orders-kpi__value">{total}</strong>
      <span className="orders-kpi__label">Products</span>
    </div>
    <div className="orders-kpi">
      <span className="orders-kpi__icon orders-kpi__icon--green"><CheckCircleOutlined /></span>
      <strong className="orders-kpi__value">{activeCount}</strong>
      <span className="orders-kpi__label">Active in POS</span>
    </div>
    <div className="orders-kpi">
      <span className="orders-kpi__icon orders-kpi__icon--red"><WarningOutlined /></span>
      <strong className="orders-kpi__value">{lowOrOutCount}</strong>
      <span className="orders-kpi__label">Low / out stock</span>
    </div>
    <div className="orders-kpi">
      <span className="orders-kpi__icon"><PercentageOutlined /></span>
      <strong className="orders-kpi__value">{avgMargin}%</strong>
      <span className="orders-kpi__label">Average margin</span>
    </div>
  </div>
);
