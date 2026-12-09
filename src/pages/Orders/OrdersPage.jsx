import React, { useMemo, useState } from 'react';
import { Button, Card, DatePicker, Empty, Input, Select, Table, Tag, Tooltip, Typography, message } from 'antd';
import {
    CloseCircleOutlined,
    DownloadOutlined,
    FileTextOutlined,
    PrinterOutlined,
    ReloadOutlined,
    SearchOutlined,
    StopOutlined,
    WalletOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { usePos } from '../../context/PosContext.jsx';
import { formatCurrency, shortBillNo } from '../../js/utils/billing.js';
import { exportCsv } from '../../js/utils/csv.js';
import { ReceiptModal } from '../../components/modals/ReceiptModal.jsx';
import { VoidOrderModal } from './components/VoidOrderModal.jsx';

const PAY_LABEL = {
    cash: 'Cash',
    upi: 'UPI',
    card: 'Card',
    split: 'Split',
};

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
                shortBillNo(o.billNo).toLowerCase().includes(q) ||
                (o.customerName?.toLowerCase().includes(q) ?? false) ||
                (o.customerPhone?.toLowerCase().includes(q) ?? false) ||
                (o.tableNo?.toLowerCase().includes(q) ?? false));
        });
    }, [orders, search, statusFilter, payFilter, dateRange]);

    const stats = useMemo(() => {
        let paid = 0;
        let paidCount = 0;
        let voidedCount = 0;
        let items = 0;
        filtered.forEach((o) => {
            o.items.forEach((i) => { items += i.qty; });
            if (o.status === 'voided') {
                voidedCount += 1;
                return;
            }
            paidCount += 1;
            paid += o.total;
        });
        return {
            bills: filtered.length,
            paid,
            paidCount,
            voidedCount,
            items,
            avg: paidCount > 0 ? paid / paidCount : 0,
        };
    }, [filtered]);

    const isFiltered = Boolean(search.trim()) || statusFilter !== 'all' || payFilter !== 'all' || Boolean(dateRange);

    const resetFilters = () => {
        setSearch('');
        setStatusFilter('all');
        setPayFilter('all');
        setDateRange(null);
    };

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

    const statusTag = (rec) => (rec.status === 'completed' ? (
        <span className="orders-badge orders-badge--paid">PAID</span>
    ) : (
        <span className="orders-badge orders-badge--void" title={rec.voidReason}>VOIDED</span>
    ));

    const columns = [
        {
            title: 'Bill',
            dataIndex: 'billNo',
            key: 'billNo',
            render: (val, rec) => (<div className="orders-bill">
          <Typography.Text strong title={val}>{shortBillNo(val)}</Typography.Text>
          <span className="orders-bill__time">{dayjs(rec.createdAt).format('DD MMM, hh:mm A')}</span>
        </div>),
        },
        {
            title: 'Type / Customer',
            key: 'meta',
            render: (_, rec) => (<div className="orders-meta">
          <Tag className="orders-tag">{rec.orderType.toUpperCase()}</Tag>
          {rec.tableNo && <Tag className="orders-tag">T-{rec.tableNo}</Tag>}
          {rec.customerName && <div className="master-meta">{rec.customerName}</div>}
        </div>),
        },
        {
            title: 'Items',
            key: 'items',
            responsive: ['lg'],
            render: (_, rec) => (<span className="orders-items" title={rec.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}>
          {rec.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
        </span>),
        },
        {
            title: 'Payment',
            dataIndex: 'paymentMethod',
            key: 'paymentMethod',
            render: (m) => <span className={`orders-pay orders-pay--${m}`}>{PAY_LABEL[m] ?? m}</span>,
        },
        {
            title: 'Total',
            dataIndex: 'total',
            key: 'total',
            align: 'right',
            render: (val, rec) => (<span className={`orders-total${rec.status === 'voided' ? ' orders-total--void' : ''}`}>
          {formatCurrency(val, sym)}
        </span>),
        },
        {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            render: (_, rec) => statusTag(rec),
        },
        {
            title: 'Actions',
            key: 'actions',
            align: 'right',
            render: (_, rec) => (<div className="orders-actions">
          <Tooltip title="View receipt">
            <Button size="small" icon={<PrinterOutlined />} onClick={() => setReceiptOrder(rec)} />
          </Tooltip>
          {rec.status === 'completed' && (<Tooltip title="Void bill">
              <Button size="small" danger icon={<StopOutlined />} onClick={() => setVoidTarget(rec)} />
            </Tooltip>)}
        </div>),
        },
    ];

    return (<div className="page-scroll">
      <div className="orders">
        <div className="orders__head">
          <div>
            <h2 className="orders__title">Bills &amp; Order History</h2>
            <p className="orders__sub">
              {stats.bills} bill{stats.bills === 1 ? '' : 's'}
              {isFiltered ? ' in this filter' : ' on this device'}
            </p>
          </div>
          <Button icon={<DownloadOutlined />} onClick={handleExportCsv}>
            Export CSV
          </Button>
        </div>

        <div className="orders__kpis">
          <div className="orders-kpi">
            <span className="orders-kpi__icon"><FileTextOutlined /></span>
            <strong className="orders-kpi__value">{stats.bills}</strong>
            <span className="orders-kpi__label">Bills</span>
          </div>
          <div className="orders-kpi">
            <span className="orders-kpi__icon orders-kpi__icon--green"><WalletOutlined /></span>
            <strong className="orders-kpi__value">{formatCurrency(stats.paid, sym)}</strong>
            <span className="orders-kpi__label">Paid amount</span>
          </div>
          <div className="orders-kpi">
            <span className="orders-kpi__icon"><ReloadOutlined /></span>
            <strong className="orders-kpi__value">{formatCurrency(stats.avg, sym)}</strong>
            <span className="orders-kpi__label">Average bill</span>
          </div>
          <div className="orders-kpi">
            <span className="orders-kpi__icon orders-kpi__icon--red"><CloseCircleOutlined /></span>
            <strong className="orders-kpi__value">{stats.voidedCount}</strong>
            <span className="orders-kpi__label">Voided bills</span>
          </div>
        </div>

        <Card className="orders-card" variant="borderless">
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

          {isFiltered && (<div className="orders__count">
              <span>Showing {filtered.length} of {orders.length} bills</span>
              <Button size="small" type="link" icon={<ReloadOutlined />} onClick={resetFilters}>Reset</Button>
            </div>)}

          <div className="orders__table">
            <Table rowKey="id" columns={columns} dataSource={filtered} pagination={{ pageSize: 12, showSizeChanger: false }} scroll={{ x: 720 }} size="small" locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No bills match this filter"/> }}/>
          </div>

          <div className="orders__list">
            {filtered.length === 0 && (<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No bills match this filter" className="orders__empty"/>)}
            {filtered.map((rec) => (<div className="orders-item" key={rec.id}>
                <div className="orders-item__top">
                  <div>
                    <strong className="orders-item__bill" title={rec.billNo}>{shortBillNo(rec.billNo)}</strong>
                    <div className="orders-item__time">{dayjs(rec.createdAt).format('DD MMM, hh:mm A')}</div>
                  </div>
                  {statusTag(rec)}
                </div>
                <div className="orders-item__tags">
                  <Tag className="orders-tag">{rec.orderType.toUpperCase()}</Tag>
                  {rec.tableNo && <Tag className="orders-tag">T-{rec.tableNo}</Tag>}
                  <span className={`orders-pay orders-pay--${rec.paymentMethod}`}>{PAY_LABEL[rec.paymentMethod] ?? rec.paymentMethod}</span>
                </div>
                {rec.customerName && <div className="orders-item__customer">{rec.customerName}</div>}
                <div className="orders-item__foot">
                  <span className="orders-item__items">{rec.items.reduce((s, i) => s + i.qty, 0)} {rec.items.reduce((s, i) => s + i.qty, 0) === 1 ? 'item' : 'items'}</span>
                  <span className={`orders-total${rec.status === 'voided' ? ' orders-total--void' : ''}`}>
                    {formatCurrency(rec.total, sym)}
                  </span>
                </div>
                <div className="orders-item__actions">
                  <Button size="small" icon={<PrinterOutlined />} onClick={() => setReceiptOrder(rec)}>Receipt</Button>
                  {rec.status === 'completed' && (<Button size="small" danger icon={<StopOutlined />} onClick={() => setVoidTarget(rec)}>Void</Button>)}
                </div>
              </div>))}
          </div>
        </Card>
      </div>

      <ReceiptModal order={receiptOrder} settings={settings} onClose={() => setReceiptOrder(null)}/>

      <VoidOrderModal order={voidTarget} reason={voidReason} onReasonChange={setVoidReason} onCancel={() => {
            setVoidTarget(null);
            setVoidReason('');
        }} onConfirm={confirmVoid}/>
    </div>);
};
