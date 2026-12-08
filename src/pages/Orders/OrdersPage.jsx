import React, { useMemo, useState } from 'react';
import { Button, Card, DatePicker, Input, Select, Space, Table, Tag, Typography, message } from 'antd';
import { DownloadOutlined, PrinterOutlined, SearchOutlined, StopOutlined, } from '@ant-design/icons';
import dayjs from 'dayjs';
import { usePos } from '../../context/PosContext.jsx';
import { formatCurrency } from '../../js/utils/billing.js';
import { exportCsv } from '../../js/utils/csv.js';
import { ReceiptModal } from '../../components/modals/ReceiptModal.jsx';
import { VoidOrderModal } from './components/VoidOrderModal.jsx';
export const OrdersPage = () => {
    const { orders, settings, voidOrder } = usePos();
    const sym = settings.currencySymbol;
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [payFilter, setPayFilter] = useState('all');
    const [dateRange, setDateRange] = useState(null);
    const [receiptOrder, setReceiptOrder] = useState(null);
    const [voidTarget, setVoidTarget] = useState(null);
    const [voidReason, setVoidReason] = useState('');
    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return orders.filter((o) => {
            if (statusFilter !== 'all' && o.status !== statusFilter)
                return false;
            if (payFilter !== 'all' && o.paymentMethod !== payFilter)
                return false;
            if (dateRange && dateRange[0] && dateRange[1]) {
                const created = dayjs(o.createdAt);
                if (created.isBefore(dateRange[0].startOf('day')) ||
                    created.isAfter(dateRange[1].endOf('day'))) {
                    return false;
                }
            }
            if (!q)
                return true;
            return (o.billNo.toLowerCase().includes(q) ||
                (o.customerName?.toLowerCase().includes(q) ?? false) ||
                (o.customerPhone?.toLowerCase().includes(q) ?? false) ||
                (o.tableNo?.toLowerCase().includes(q) ?? false));
        });
    }, [orders, search, statusFilter, payFilter, dateRange]);
    const handleExportCsv = () => {
        if (filtered.length === 0) {
            message.warning('No orders to export');
            return;
        }
        const headers = [
            'BillNo',
            'DateTime',
            'Type',
            'Table',
            'Customer',
            'ItemsCount',
            'Subtotal',
            'Discount',
            'Total',
            'PaymentMethod',
            'Status',
            'VoidReason',
        ];
        const rows = filtered.map((o) => [
            o.billNo,
            dayjs(o.createdAt).format('YYYY-MM-DD HH:mm:ss'),
            o.orderType,
            o.tableNo ?? '',
            o.customerName ?? '',
            o.items.reduce((s, i) => s + i.qty, 0),
            o.subtotal,
            o.discountAmount,
            o.total,
            o.paymentMethod,
            o.status,
            o.voidReason ?? '',
        ]);
        exportCsv(`temptcafe-bills-${dayjs().format('YYYY-MM-DD')}.csv`, headers, rows);
        message.success('CSV exported');
    };
    const confirmVoid = () => {
        if (!voidTarget)
            return;
        if (!voidReason.trim()) {
            message.warning('Please enter a reason for voiding this bill');
            return;
        }
        voidOrder(voidTarget.id, voidReason);
        message.success(`Bill ${voidTarget.billNo} marked as voided`);
        setVoidTarget(null);
        setVoidReason('');
    };
    const columns = [
        {
            title: 'Bill #',
            dataIndex: 'billNo',
            key: 'billNo',
            render: (val, rec) => (<div>
          <Typography.Text strong>{val}</Typography.Text>
          <div className="master-meta">{dayjs(rec.createdAt).format('DD MMM, hh:mm A')}</div>
        </div>),
        },
        {
            title: 'Type / Customer',
            key: 'meta',
            render: (_, rec) => (<div>
          <Tag>{rec.orderType.toUpperCase()}</Tag>
          {rec.tableNo && <Tag>T-{rec.tableNo}</Tag>}
          {rec.customerName && <div className="master-meta">{rec.customerName}</div>}
        </div>),
        },
        {
            title: 'Items',
            key: 'items',
            responsive: ['md'],
            render: (_, rec) => (<span className="kot-pair-info">
          {rec.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
        </span>),
        },
        {
            title: 'Payment',
            dataIndex: 'paymentMethod',
            key: 'paymentMethod',
            render: (m) => <Tag>{m.toUpperCase()}</Tag>,
        },
        {
            title: 'Total',
            dataIndex: 'total',
            key: 'total',
            align: 'right',
            render: (val, rec) => (<Typography.Text strong delete={rec.status === 'voided'}>
          {formatCurrency(val, sym)}
        </Typography.Text>),
        },
        {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            render: (status, rec) => status === 'completed' ? (<Tag className="order-status-paid">PAID</Tag>) : (<Tag className="order-status-void" title={rec.voidReason}>
            VOIDED
          </Tag>),
        },
        {
            title: 'Actions',
            key: 'actions',
            align: 'right',
            render: (_, rec) => (<Space size={6}>
          <Button size="small" icon={<PrinterOutlined />} onClick={() => setReceiptOrder(rec)}>
            Receipt
          </Button>
          {rec.status === 'completed' && (<Button size="small" danger icon={<StopOutlined />} onClick={() => setVoidTarget(rec)}>
              Void
            </Button>)}
        </Space>),
        },
    ];
    return (<div className="page-scroll">
      <Card title="Bills & Order History" extra={<Button icon={<DownloadOutlined />} onClick={handleExportCsv}>
            Export CSV
          </Button>}>
        <div className="filter-bar">
          <Input prefix={<SearchOutlined />} placeholder="Search Bill #, Table, Customer..." allowClear value={search} onChange={(e) => setSearch(e.target.value)} className="filter-bar__search"/>
          <Select value={statusFilter} onChange={setStatusFilter} className="filter-bar__select" options={[
            { label: 'All Status', value: 'all' },
            { label: 'Paid', value: 'completed' },
            { label: 'Voided', value: 'voided' },
        ]}/>
          <Select value={payFilter} onChange={setPayFilter} className="filter-bar__select" options={[
            { label: 'All Payments', value: 'all' },
            { label: 'Cash', value: 'cash' },
            { label: 'UPI', value: 'upi' },
            { label: 'Card', value: 'card' },
            { label: 'Split', value: 'split' },
        ]}/>
          <DatePicker.RangePicker value={dateRange} onChange={(vals) => setDateRange(vals)} allowClear className="filter-bar__range"/>
        </div>

        <Table rowKey="id" columns={columns} dataSource={filtered} pagination={{ pageSize: 12, showSizeChanger: false }} scroll={{ x: 680 }} size="small"/>
      </Card>

      <ReceiptModal order={receiptOrder} settings={settings} onClose={() => setReceiptOrder(null)}/>

      <VoidOrderModal order={voidTarget} reason={voidReason} onReasonChange={setVoidReason} onCancel={() => {
            setVoidTarget(null);
            setVoidReason('');
        }} onConfirm={confirmVoid}/>
    </div>);
};
