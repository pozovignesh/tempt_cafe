import React from 'react';
import { Card, Col, Progress, Row, Space, Tag, Typography } from 'antd';
import { formatCurrency } from '../../../js/utils/billing.js';

/** Clear, owner-friendly sales summary: payments, order channels, bill math, and top items. */
export const SalesOverviewTab = ({ report, currencySymbol }) => {
  const payShare = (amount) =>
    report.totalCollected > 0 ? Math.round((amount / report.totalCollected) * 100) : 0;

  const topItems = (report.itemRows || []).slice(0, 6);

  return (
    <Row gutter={[14, 14]}>
      <Col xs={24} md={12}>
        <Card title="How Customers Paid" size="small">
          <Space direction="vertical" className="w-full" size={12}>
            <div>
              <div className="report-tally-row">
                <span>Cash ({payShare(report.cashTotal)}%)</span>
                <strong>{formatCurrency(report.cashTotal, currencySymbol)}</strong>
              </div>
              <Progress
                percent={payShare(report.cashTotal)}
                showInfo={false}
                size="small"
                strokeColor="var(--accent)"
                trailColor="var(--bg-hover)"
              />
            </div>
            <div>
              <div className="report-tally-row">
                <span>UPI / QR ({payShare(report.upiTotal)}%)</span>
                <strong>{formatCurrency(report.upiTotal, currencySymbol)}</strong>
              </div>
              <Progress
                percent={payShare(report.upiTotal)}
                showInfo={false}
                size="small"
                strokeColor="var(--text-secondary)"
                trailColor="var(--bg-hover)"
              />
            </div>
            <div>
              <div className="report-tally-row">
                <span>Card ({payShare(report.cardTotal)}%)</span>
                <strong>{formatCurrency(report.cardTotal, currencySymbol)}</strong>
              </div>
              <Progress
                percent={payShare(report.cardTotal)}
                showInfo={false}
                size="small"
                strokeColor="var(--text-muted)"
                trailColor="var(--bg-hover)"
              />
            </div>
          </Space>
        </Card>
      </Col>

      <Col xs={24} md={12}>
        <Card title="Bill Summary" size="small">
          <div className="report-fin-list">
            <div className="report-fin-row">
              <span>Items Total</span>
              <span>{formatCurrency(report.grossSubtotal, currencySymbol)}</span>
            </div>
            <div className="report-fin-row report-fin-row--sec">
              <span>Discounts Given</span>
              <span>−{formatCurrency(report.totalDiscount, currencySymbol)}</span>
            </div>
            <div className="report-fin-total">
              <span>Total Received</span>
              <span>{formatCurrency(report.totalCollected, currencySymbol)}</span>
            </div>
            {report.voidedCount > 0 && (
              <div className="report-fin-row report-fin-row--muted kpi-sub">
                <span>Cancelled / Void Bills ({report.voidedCount})</span>
                <span>{formatCurrency(report.voidedTotal, currencySymbol)}</span>
              </div>
            )}

            <div className="report-channels">
              {[
                { key: 'dine-in', label: 'Dine-In' },
                { key: 'takeaway', label: 'Takeaway' },
                { key: 'delivery', label: 'Delivery' },
              ].map((ch) => (
                <div key={ch.key} className="report-channel-box">
                  <div className="report-channel-box__label">
                    {ch.label} ({report.orderTypeBreakdown[ch.key].count})
                  </div>
                  <div className="report-channel-box__val">
                    {formatCurrency(report.orderTypeBreakdown[ch.key].total, currencySymbol)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </Col>

      <Col xs={24}>
        <Card title="Top Selling Dishes" size="small">
          {topItems.length === 0 ? (
            <Typography.Text type="secondary" className="owner-gate__desc">
              No completed bills yet in this date range.
            </Typography.Text>
          ) : (
            <div className="report-hourly-list">
              {topItems.map((item, idx) => {
                const maxRev = topItems[0]?.grossRevenue || 1;
                const widthPct = Math.max(6, Math.round(((item.grossRevenue || 0) / maxRev) * 100));
                return (
                  <div key={item.key} className="report-hourly-row">
                    <span className="report-hourly-row__label">
                      #{idx + 1} {item.name}
                    </span>
                    <Progress
                      percent={widthPct}
                      showInfo={false}
                      size="small"
                      strokeColor="var(--accent)"
                      trailColor="var(--bg-elevated)"
                      className="report-hourly-progress"
                    />
                    <span className="report-hourly-row__val">
                      <Tag>{item.qty} sold</Tag> {formatCurrency(item.grossRevenue || 0, currencySymbol)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </Col>
    </Row>
  );
};
