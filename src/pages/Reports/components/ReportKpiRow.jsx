import React from 'react';
import { FileTextOutlined, WalletOutlined, CreditCardOutlined } from '@ant-design/icons';
import { formatCurrency } from '../../../js/utils/billing.js';

/** KPI cards for Sales Reports, matching the Orders page style. */
export const ReportKpiRow = ({ report, currencySymbol }) => (
  <div className="orders__kpis">
    <div className="orders-kpi">
      <span className="orders-kpi__icon"><WalletOutlined /></span>
      <strong className="orders-kpi__value">{formatCurrency(report.totalCollected, currencySymbol)}</strong>
      <span className="orders-kpi__label">Total Sales</span>
      <span className="orders-kpi__sub">
        {report.totalDiscount > 0 ? `After ${formatCurrency(report.totalDiscount, currencySymbol)} disc` : 'All bills'}
      </span>
    </div>
    <div className="orders-kpi">
      <span className="orders-kpi__icon"><FileTextOutlined /></span>
      <strong className="orders-kpi__value">{report.paidCount}</strong>
      <span className="orders-kpi__label">Total Bills</span>
      <span className="orders-kpi__sub">Avg {formatCurrency(report.avgBill, currencySymbol)} / bill</span>
    </div>
    <div className="orders-kpi">
      <span className="orders-kpi__icon orders-kpi__icon--green"><WalletOutlined /></span>
      <strong className="orders-kpi__value">{formatCurrency(report.cashTotal, currencySymbol)}</strong>
      <span className="orders-kpi__label">Cash</span>
      <span className="orders-kpi__sub">In drawer</span>
    </div>
    <div className="orders-kpi">
      <span className="orders-kpi__icon"><CreditCardOutlined /></span>
      <strong className="orders-kpi__value">{formatCurrency(report.upiTotal + report.cardTotal, currencySymbol)}</strong>
      <span className="orders-kpi__label">UPI + Card</span>
      <span className="orders-kpi__sub">UPI {formatCurrency(report.upiTotal, currencySymbol)}</span>
    </div>
  </div>
);
