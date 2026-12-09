import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Empty, Segmented, Space } from 'antd';
import {
  ArrowUpOutlined,
  DollarOutlined,
  LineChartOutlined,
  ReloadOutlined,
  ShoppingOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import dayjs from 'dayjs';
import { salesApi } from '../../js/services/api.js';
import { formatCurrency } from '../../js/utils/billing.js';
import { usePos } from '../../context/PosContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const PERIODS = [
  { label: 'Today', value: 'today' },
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
];

const PERIOD_LABEL = { today: 'Today', '7d': 'Last 7 days', '30d': 'Last 30 days' };

const CHART_COLORS = ['#ac1518', '#6b0002', '#f59e0b'];

function rangeFor(period) {
  const to = dayjs().endOf('day').toISOString();
  if (period === '7d') return { from: dayjs().subtract(6, 'day').startOf('day').toISOString(), to };
  if (period === '30d') return { from: dayjs().subtract(29, 'day').startOf('day').toISOString(), to };
  return { from: dayjs().startOf('day').toISOString(), to };
}

function greeting() {
  const hour = dayjs().hour();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Owner dashboard: soft card layout with KPIs, revenue bars, payment mix and a day list. */
export const SalesDashboardPage = () => {
  const { settings } = usePos();
  const { user } = useAuth();
  const currency = settings.currencySymbol;
  const [period, setPeriod] = useState('today');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (nextPeriod) => {
    setLoading(true);
    setError('');
    try {
      const res = await salesApi.summary(rangeFor(nextPeriod));
      setData(res);
    } catch (err) {
      setError(err?.message || 'Could not load sales');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(period);
  }, [period, load]);

  const summary = data ?? {};
  const bills = summary.bills ?? 0;
  const gross = summary.gross ?? 0;
  const discount = summary.discount ?? 0;
  const avgBill = bills > 0 ? gross / bills : 0;
  const tax = summary.tax ?? 0;

  const trendData = useMemo(
    () => (summary.daily ?? []).map((d) => ({
      date: dayjs(d.date).format(period === 'today' ? 'HH:mm' : 'DD MMM'),
      revenue: d.total,
      bills: d.bills,
    })),
    [summary.daily, period],
  );

  const paymentRows = useMemo(() => {
    const split = summary.paymentSplit ?? { cash: 0, upi: 0, card: 0 };
    const total = (split.cash ?? 0) + (split.upi ?? 0) + (split.card ?? 0);
    return [
      { name: 'Cash', value: split.cash ?? 0 },
      { name: 'UPI', value: split.upi ?? 0 },
      { name: 'Card', value: split.card ?? 0 },
    ].map((row, index) => ({
      ...row,
      color: CHART_COLORS[index],
      percent: total > 0 ? Math.round((row.value / total) * 100) : 0,
    }));
  }, [summary.paymentSplit]);

  const topPayment = paymentRows.reduce((best, row) => (row.value > best.value ? row : best), paymentRows[0]);
  const collectedShare = gross > 0 ? Math.round(((gross - discount) / gross) * 100) : 0;

  const kpis = [
    { key: 'bills', icon: <ShoppingOutlined />, value: bills, label: 'Bills in this period' },
    { key: 'revenue', icon: <DollarOutlined />, value: formatCurrency(gross, currency), label: 'Revenue collected' },
    { key: 'avg', icon: <LineChartOutlined />, value: formatCurrency(avgBill, currency), label: 'Average bill value' },
    { key: 'discount', icon: <TagsOutlined />, value: formatCurrency(discount, currency), label: 'Discount given' },
  ];

  return (
    <div className="page-scroll">
      <div className="dash">
        <div className="dash__head">
          <div>
            <h1 className="dash__greet">
              {greeting()}{user?.name ? `, ${user.name.split(' ')[0]}` : ''}!
            </h1>
            <p className="dash__sub">{PERIOD_LABEL[period]} · live totals from the cloud database</p>
          </div>
          <Space wrap size={8}>
            <Segmented options={PERIODS} value={period} onChange={setPeriod} />
            <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load(period)}>
              Refresh
            </Button>
          </Space>
        </div>

        {error && (
          <Alert
            type="warning"
            showIcon
            message={error}
            description="The dashboard needs the online database. Bills taken offline stay queued on that terminal until it reconnects."
          />
        )}

        <div className="dash__kpis">
          {kpis.map((kpi) => (
            <div key={kpi.key} className="dash-kpi">
              <div className="dash-kpi__top">
                <span className="dash-kpi__icon" aria-hidden="true">{kpi.icon}</span>
                <span className="dash-kpi__dot" aria-hidden="true" />
              </div>
              <div className="dash-kpi__value">{loading ? '—' : kpi.value}</div>
              <div className="dash-kpi__label">{kpi.label}</div>
            </div>
          ))}
        </div>

        <div className="dash__grid">
          <section className="dash-card dash-card--chart">
            <div className="dash-card__head">
              <div>
                <h2 className="dash-card__title">Revenue</h2>
                <p className="dash-card__sub">Sales from all channels</p>
              </div>
              <span className="dash-pill">{PERIOD_LABEL[period]}</span>
            </div>

            <div className="dash-figures">
              <div className="dash-figure">
                <span className="dash-figure__label">Revenue</span>
                <strong className="dash-figure__value">{formatCurrency(gross, currency)}</strong>
              </div>
              <div className="dash-figure">
                <span className="dash-figure__label">Bills</span>
                <strong className="dash-figure__value">{bills}</strong>
              </div>
              <div className="dash-figure">
                <span className="dash-figure__label">Tax</span>
                <strong className="dash-figure__value">{formatCurrency(tax, currency)}</strong>
              </div>
            </div>

            <div className="dash-chart">
              {trendData.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No bills in this period" />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={trendData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }} barCategoryGap="22%">
                    <CartesianGrid vertical={false} strokeDasharray="3 6" stroke="var(--border-color)" />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} width={58} />
                    <Tooltip
                      cursor={{ fill: 'rgba(0,0,0,0.03)' }}
                      formatter={(value) => [formatCurrency(value, currency), 'Revenue']}
                      contentStyle={{ borderRadius: 12, border: '1px solid var(--border-color)', fontSize: 12 }}
                    />
                    <Bar dataKey="revenue" fill="var(--accent)" radius={[10, 10, 4, 4]} maxBarSize={54} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <aside className="dash__side">
            <section className="dash-card">
              <div className="dash-card__head">
                <div>
                  <h2 className="dash-card__title">Payment mix</h2>
                  <p className="dash-card__sub">How bills were paid</p>
                </div>
                <span className="dash-card__arrow" aria-hidden="true"><ArrowUpOutlined rotate={45} /></span>
              </div>

              <div className="dash-bars">
                {paymentRows.map((row) => (
                  <div key={row.name} className="dash-bar">
                    <div className="dash-bar__head">
                      <span>{row.name}</span>
                      <strong>{formatCurrency(row.value, currency)}</strong>
                    </div>
                    <div className="dash-bar__track">
                      <span className="dash-bar__fill" style={{ width: `${row.percent}%`, background: row.color }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="dash-note">
                <span>Top mode</span>
                <strong>{topPayment?.name ?? '—'} · {topPayment?.percent ?? 0}%</strong>
              </div>
            </section>

            <section className="dash-card">
              <div className="dash-card__head">
                <div>
                  <h2 className="dash-card__title">Collected share</h2>
                  <p className="dash-card__sub">After discount</p>
                </div>
                <span className="dash-card__arrow" aria-hidden="true"><ArrowUpOutlined rotate={45} /></span>
              </div>

              <div className="dash-gauge" style={{ background: `conic-gradient(var(--accent) ${collectedShare * 3.6}deg, var(--bg-elevated) 0deg)` }}>
                <div className="dash-gauge__inner">
                  <strong>{collectedShare}%</strong>
                  <span>of gross</span>
                </div>
              </div>

              <div className="dash-note">
                <span>Discount given</span>
                <strong>−{formatCurrency(discount, currency)}</strong>
              </div>
            </section>
          </aside>
        </div>

        <section className="dash-card">
          <div className="dash-card__head">
            <div>
              <h2 className="dash-card__title">Day by day</h2>
              <p className="dash-card__sub">Bills and revenue for each day</p>
            </div>
          </div>

          {(summary.daily ?? []).length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No bills in this period" />
          ) : (
            <div className="dash-list">
              {(summary.daily ?? []).map((row) => (
                <div key={row.date} className="dash-list__row">
                  <span className="dash-list__date">{dayjs(row.date).format('DD MMM YYYY')}</span>
                  <span className="dash-list__bills">{row.bills} bills</span>
                  <span className="dash-list__amount">{formatCurrency(row.total, currency)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
