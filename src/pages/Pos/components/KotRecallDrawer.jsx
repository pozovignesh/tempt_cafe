import React from 'react';
import { Button, Drawer, Space, Tag } from 'antd';
import dayjs from 'dayjs';
import { calculateBillTotals, formatCurrency } from '../../../js/utils/billing.js';
import { useBackClose } from '../../../js/utils/backClose.js';

/** Drawer listing unpaid active KOT tickets so cashiers can recall them into the cart for billing. */
export const KotRecallDrawer = ({
  open,
  tickets,
  menuById,
  enableTax,
  currencySymbol,
  onClose,
  onRecall,
}) => {
  useBackClose(open, onClose);
  return (
  <Drawer open={open} onClose={onClose} title={`Unpaid KOTs (${tickets.length})`} width={360}>
    {tickets.length === 0 ? (
      <div className="pos-mobile-count">No unpaid active KOT tickets.</div>
    ) : (
      <Space direction="vertical" className="w-full" size={10}>
        {tickets.map((t) => {
          const pricedItems = (t.items || []).map((line) => {
            const prod = menuById.get(line.menuItemId);
            return {
              ...line,
              price: prod?.price ?? 0,
              taxRate: prod?.taxRate ?? 0,
            };
          });
          const totals = calculateBillTotals(pricedItems, 'percent', 0, enableTax);
          const titleLabel = t.tableNo
            ? `${t.kotNo} · Table ${t.tableNo}`
            : t.customerName
              ? `${t.kotNo} · ${t.customerName}`
              : `${t.kotNo} · ${String(t.orderType || 'dine-in').toUpperCase()}`;

          return (
            <div key={t.id} className="held-card">
              <div className="held-card__head">
                <strong>{titleLabel}</strong>
                <Tag>{String(t.status || 'pending').toUpperCase()}</Tag>
              </div>
              <div className="held-card__meta">
                {pricedItems.reduce((s, i) => s + (i.qty || 1), 0)} items ·{' '}
                {formatCurrency(totals.total, currencySymbol)} · {dayjs(t.createdAt).format('hh:mm A')}
              </div>
              <div className="held-card__meta">
                {pricedItems.map((i) => `${i.qty}× ${i.name}`).join(', ')}
              </div>
              <Button size="small" type="primary" onClick={() => onRecall(t)}>
                Recall to Bill
              </Button>
            </div>
          );
        })}
      </Space>
    )}
  </Drawer>
  );
};
