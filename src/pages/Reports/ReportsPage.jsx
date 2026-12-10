import React, { useMemo, useState } from 'react';
import { Button, Card, Col, DatePicker, Input, Progress, Row, Segmented, Space, Table, Tabs, Tag, message } from 'antd';
import { DownloadOutlined, PrinterOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { usePos } from '../../context/PosContext.jsx';
import { formatCurrency } from '../../js/utils/billing.js';
import { exportCsv } from '../../js/utils/csv.js';
import { buildPosReport, filterOrdersByPreset, } from '../../js/utils/reports.js';
import { ReportKpiRow } from './components/ReportKpiRow.jsx';
import { SalesOverviewTab } from './components/SalesOverviewTab.jsx';
import { ZReportModal } from './components/ZReportModal.jsx';
export const ReportsPage = () => {
    const { orders, menu, settings } = usePos();
    const sym = settings.currencySymbol;
    const [preset, setPreset] = useState('today');
    const [customRange, setCustomRange] = useState(null);
    const [itemSearch, setItemSearch] = useState('');
    const [zReportOpen, setZReportOpen] = useState(false);
    const filteredOrders = useMemo(() => filterOrdersByPreset(orders, preset, customRange), [orders, preset, customRange]);
    const report = useMemo(() => buildPosReport(filteredOrders, menu), [filteredOrders, menu]);
    const filteredItems = useMemo(() => {
        const q = itemSearch.trim().toLowerCase();
        if (!q)
            return report.itemRows;
        return report.itemRows.filter((i) => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q));
    }, [report.itemRows, itemSearch]);
    const maxHourlyTotal = useMemo(() => Math.max(1, ...report.hourlyBuckets.map((h) => h.total)), [report.hourlyBuckets]);
    const presetLabel = useMemo(() => {
        if (preset === 'today')
            return `Today (${dayjs().format('DD MMM YYYY')})`;
        if (preset === 'yesterday')
            return `Yesterday (${dayjs().subtract(1, 'day').format('DD MMM YYYY')})`;
        if (preset === '7d')
            return 'Last 7 Days';
        if (preset === '30d')
            return 'Last 30 Days';
        if (preset === 'custom' && customRange?.[0] && customRange?.[1]) {
            return `${customRange[0].format('DD MMM YY')} – ${customRange[1].format('DD MMM YY')}`;
        }
        return 'All Time';
    }, [preset, customRange]);
    const handleExportReportCsv = () => {
        if (report.paidCount === 0) {
            message.warning('No paid bills in selected period');
            return;
        }
        const headers = ['Item', 'Category', 'QtySold', 'GrossRevenue', 'EstCost', 'EstProfit'];
        const rows = report.itemRows.map((i) => [
            i.name,
            i.category,
            i.qty,
            i.grossRevenue,
            i.estCost,
            i.estProfit,
        ]);
        exportCsv(`temptcafe-sales-report-${dayjs().format('YYYY-MM-DD')}.csv`, headers, rows);
        message.success('Sales report CSV exported');
    };
    const categoryColumns = [
        { title: 'Category', dataIndex: 'category', key: 'category' },
        { title: 'Qty', dataIndex: 'qty', key: 'qty', align: 'right' },
        {
            title: 'Share',
            dataIndex: 'sharePct',
            key: 'sharePct',
            width: 110,
            render: (pct) => (<Progress percent={pct} size="small" strokeColor="var(--accent)" trailColor="var(--bg-hover)" format={(p) => `${p}%`}/>),
        },
        {
            title: 'Revenue',
            dataIndex: 'revenue',
            key: 'revenue',
            align: 'right',
            render: (v) => <strong>{formatCurrency(v, sym)}</strong>,
        },
    ];
    const itemColumns = [
        {
            title: 'Item',
            dataIndex: 'name',
            key: 'name',
            render: (name, rec) => (<div>
          <strong>{name}</strong>
          <div className="master-meta">{rec.category}</div>
        </div>),
        },
        { title: 'Qty Sold', dataIndex: 'qty', key: 'qty', align: 'right', sorter: (a, b) => a.qty - b.qty },
        {
            title: 'Total Sales',
            dataIndex: 'grossRevenue',
            key: 'grossRevenue',
            align: 'right',
            sorter: (a, b) => a.grossRevenue - b.grossRevenue,
            render: (v) => <strong>{formatCurrency(v, sym)}</strong>,
        },
    ];
    const dailyColumns = [
        { title: 'Date', dataIndex: 'label', key: 'label' },
        {
            title: 'Bills',
            key: 'bills',
            align: 'right',
            render: (_, r) => (<span>
          {r.bills}
          {r.voided > 0 ? <Tag className="ml-xs">{r.voided} void</Tag> : null}
        </span>),
        },
        {
            title: 'Subtotal',
            dataIndex: 'subtotal',
            key: 'subtotal',
            align: 'right',
            responsive: ['md'],
            render: (v) => formatCurrency(v, sym),
        },
        {
            title: 'Disc',
            dataIndex: 'discount',
            key: 'discount',
            align: 'right',
            responsive: ['md'],
            render: (v) => formatCurrency(v, sym),
        },
        {
            title: 'Cash',
            dataIndex: 'cash',
            key: 'cash',
            align: 'right',
            responsive: ['sm'],
            render: (v) => formatCurrency(v, sym),
        },
        {
            title: 'UPI',
            dataIndex: 'upi',
            key: 'upi',
            align: 'right',
            responsive: ['sm'],
            render: (v) => formatCurrency(v, sym),
        },
        {
            title: 'Card',
            dataIndex: 'card',
            key: 'card',
            align: 'right',
            responsive: ['lg'],
            render: (v) => formatCurrency(v, sym),
        },
        {
            title: 'Total',
            dataIndex: 'total',
            key: 'total',
            align: 'right',
            render: (v) => <strong>{formatCurrency(v, sym)}</strong>,
        },
    ];
    const gstColumns = [
        { title: 'GST Slab', dataIndex: 'rate', key: 'rate', render: (r) => `${r}% GST` },
        {
            title: 'Taxable Value',
            dataIndex: 'taxable',
            key: 'taxable',
            align: 'right',
            render: (v) => formatCurrency(v, sym),
        },
        {
            title: 'CGST',
            dataIndex: 'cgst',
            key: 'cgst',
            align: 'right',
            render: (v) => formatCurrency(v, sym),
        },
        {
            title: 'SGST',
            dataIndex: 'sgst',
            key: 'sgst',
            align: 'right',
            render: (v) => formatCurrency(v, sym),
        },
        {
            title: 'Total Tax',
            dataIndex: 'totalTax',
            key: 'totalTax',
            align: 'right',
            render: (v) => <strong>{formatCurrency(v, sym)}</strong>,
        },
    ];
    return (<div className="page-scroll">
      <div className="orders">
        <div className="orders__head">
          <div>
            <h2 className="orders__title">Reports</h2>
            <p className="orders__sub">{presetLabel}</p>
          </div>
          <Space wrap size={8}>
            <Button icon={<DownloadOutlined />} onClick={handleExportReportCsv}>
              Export CSV
            </Button>
            <Button type="primary" icon={<PrinterOutlined />} onClick={() => setZReportOpen(true)}>
              Day-Close Z-Report
            </Button>
          </Space>
        </div>

        <div className="report-toolbar">
          <div className="scroll-x-wrap">
            <Space wrap size={8}>
              <Segmented value={preset} onChange={(v) => setPreset(v)} options={[
            { label: 'Today', value: 'today' },
            { label: 'Yesterday', value: 'yesterday' },
            { label: '7 Days', value: '7d' },
            { label: '30 Days', value: '30d' },
            { label: 'All', value: 'all' },
            { label: 'Custom', value: 'custom' },
        ]}/>
            {preset === 'custom' && (<DatePicker.RangePicker value={customRange} onChange={(vals) => setCustomRange(vals)}/>)}
                  </Space>
      </div>
      </div>

      <ReportKpiRow report={report} currencySymbol={sym}/>

      <Card className="orders-card" variant="borderless">
        <div className="orders__count">
          <span>Showing {report.paidCount} paid bills in this period</span>
        </div>
        <Tabs items={[
            {
                key: 'overview',
                label: 'Summary',
                children: (<SalesOverviewTab report={report} currencySymbol={sym}/>),
            },
            {
                key: 'items',
                label: 'Items & Categories',
                children: (<Row gutter={[14, 14]}>
                  <Col xs={24} lg={10}>
                    <Card title="Sales by Category" size="small">
                      <Table rowKey="category" columns={categoryColumns} dataSource={report.categoryRows} pagination={false} scroll={{ x: 'max-content' }} size="small"/>
                    </Card>
                  </Col>
                  <Col xs={24} lg={14}>
                    <Card title="Sales by Dish" size="small" extra={<Input size="small" prefix={<SearchOutlined />} placeholder="Search dish..." allowClear value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} className="report-item-search"/>}>
                      <Table rowKey="key" columns={itemColumns} dataSource={filteredItems} pagination={{ pageSize: 10, showSizeChanger: false }} scroll={{ x: 'max-content' }} size="small"/>
                    </Card>
                  </Col>
                </Row>),
            },
            {
                key: 'ledger',
                label: 'Daily',
                children: (<Space direction="vertical" className="w-full" size={14}>
                  <Card title="Day-by-Day Sales" size="small">
                    <Table rowKey="date" columns={dailyColumns} dataSource={report.dailyRows} pagination={{ pageSize: 10, showSizeChanger: false }} scroll={{ x: 640 }} size="small"/>
                  </Card>

                </Space>),
            },
        ]}/>
      </Card>

      <ZReportModal open={zReportOpen} shopName={settings.shopName} presetLabel={presetLabel} currencySymbol={sym} report={report} onClose={() => setZReportOpen(false)}/>
  </div>
    </div>);
};
