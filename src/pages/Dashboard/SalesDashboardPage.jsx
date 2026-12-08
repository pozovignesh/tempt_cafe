import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Row, Segmented, Space, Statistic, Table, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid } from 'recharts';
import dayjs from 'dayjs';
import { salesApi } from '../../js/services/api.js';
import { formatCurrency } from '../../js/utils/billing.js';
import { usePos } from '../../context/PosContext.jsx';

const PERIODS = [
  { label: 'Today', value: 'today' },
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
];

const CHART_COLORS = ['#ac1518', '#6b0002', '#f59e0b', '#3b82f6', '#22c55e', '#8b5cf6', '#ec4899'];

function rangeFor(period) {
  const to = dayjs().endOf('day').toISOString();
  if (period === '7d') return { from: dayjs().subtract(6, 'day').startOf('day').toISOString(), to };
  if (period === '30d') return { from: dayjs().subtract(29, 'day').startOf('day').toISOString(), to };
  return { from: dayjs().startOf('day').toISOString(), to };
}

/** Owner dashboard: reads sales totals straight from the cloud database, so it works from any device. */
export const SalesDashboardPage = () => {
  const { settings } = usePos();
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

  const dailyColumns = [
    { title: 'Date', dataIndex: 'date', key: 'date' },
    { title: 'Bills', dataIndex: 'bills', key: 'bills', align: 'right' },
    {
      title: 'Revenue',
      dataIndex: 'total',
      key: 'total',
      align: 'right',
      render: (value) => formatCurrency(value, currency),
    },
  ];

  const paymentData = [
    { name: 'Cash', value: data?.paymentSplit?.cash ?? 0 },
    { name: 'UPI', value: data?.paymentSplit?.upi ?? 0 },
    { name: 'Card', value: data?.paymentSplit?.card ?? 0 },
  ].filter((d) => d.value > 0);

  const dailyPieData = (data?.daily ?? []).map((d) => ({ name: d.date, value: d.total })).filter((d) => d.value > 0);

  const trendData = (data?.daily ?? []).map((d) => ({
    date: dayjs(d.date).format('DD MMM'),
    revenue: d.total,
    bills: d.bills,
  }));

  return (
    <div className="page-scroll">
      <Space direction="vertical" size={14} className="w-full">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <Typography.Title level={4} style={{ margin: 0 }}>Sales Dashboard</Typography.Title>
            <Typography.Text type="secondary">
              Live totals from the cloud database · orders older than 30 days are removed automatically
            </Typography.Text>
          </div>
          <Space wrap>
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

        <Row gutter={[12, 12]}>
          <Col xs={12} md={6}>
            <Card>
              <Statistic title="Bills" value={data?.bills ?? 0} loading={loading} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card>
              <Statistic title="Revenue" value={formatCurrency(data?.gross ?? 0, currency)} loading={loading} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card>
              <Statistic title="Discount" value={formatCurrency(data?.discount ?? 0, currency)} loading={loading} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card>
              <Statistic title="Avg Bill" value={formatCurrency((data?.bills ? (data.gross / data.bills) : 0), currency)} loading={loading} />
            </Card>
          </Col>
        </Row>

        <Row gutter={[12, 12]}>
          <Col xs={24} md={12}>
            <Card title="Payment Methods (Donut)" size="small">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={paymentData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={95} paddingAngle={3} label>
                    {paymentData.map((entry, index) => (
                      <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatCurrency(v, currency)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Card>
          </Col>
          <Col xs={24} md={12}>
            <Card title="Daily Revenue Share (Pie)" size="small">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={dailyPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={95} label>
                    {dailyPieData.map((entry, index) => (
                      <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatCurrency(v, currency)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Card>
          </Col>
        </Row>

        <Card title="Revenue Trend" size="small">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ac1518" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="#ac1518" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip formatter={(v) => formatCurrency(v, currency)} />
              <Area type="monotone" dataKey="revenue" stroke="#ac1518" fill="url(#revGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Row gutter={[12, 12]}>
          <Col xs={24} lg={8}>
            <Card title="Payments" size="small">
              <Space direction="vertical" size={8} className="w-full">
                <Statistic title="Cash" value={formatCurrency(data?.paymentSplit?.cash ?? 0, currency)} loading={loading} />
                <Statistic title="UPI" value={formatCurrency(data?.paymentSplit?.upi ?? 0, currency)} loading={loading} />
                <Statistic title="Card" value={formatCurrency(data?.paymentSplit?.card ?? 0, currency)} loading={loading} />
              </Space>
            </Card>
          </Col>
          <Col xs={24} lg={16}>
            <Card title="Day by day" size="small">
              <Table
                rowKey="date"
                size="small"
                loading={loading}
                columns={dailyColumns}
                dataSource={data?.daily ?? []}
                pagination={false}
                scroll={{ y: 320 }}
              />
            </Card>
          </Col>
        </Row>
      </Space>
    </div>
  );
};
