import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Row, Segmented, Space, Statistic, Table, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { salesApi } from '../../js/services/api.js';
import { formatCurrency } from '../../js/utils/billing.js';
import { usePos } from '../../context/PosContext.jsx';

const PERIODS = [
  { label: 'Today', value: 'today' },
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
];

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
              <Statistic title="Tax" value={formatCurrency(data?.tax ?? 0, currency)} loading={loading} />
            </Card>
          </Col>
          <Col xs={12} md={6}>
            <Card>
              <Statistic title="Discount" value={formatCurrency(data?.discount ?? 0, currency)} loading={loading} />
            </Card>
          </Col>
        </Row>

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
