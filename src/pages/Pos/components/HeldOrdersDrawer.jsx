import React from 'react';
import { Button, Drawer, Space, Tag } from 'antd';
import dayjs from 'dayjs';
import { calculateBillTotals, formatCurrency } from '../../../js/utils/billing.js';
import { useBackClose } from '../../../js/utils/backClose.js';
/** Drawer listing temporarily held bills so cashiers can recall or discard them. */
export const HeldOrdersDrawer = ({ open, heldOrders, enableTax, currencySymbol, onClose, onRecall, onDiscard, }) => {
    useBackClose(open, onClose);
    return (<Drawer open={open} onClose={onClose} title={`Hold Orders (${heldOrders.length})`} width={360}>
    {heldOrders.length === 0 ? (<div className="pos-mobile-count">No hold orders right now.</div>) : (<Space direction="vertical" className="w-full" size={10}>
        {heldOrders.map((h) => {
            const t = calculateBillTotals(h.items, h.discountType, h.discountValue, enableTax);
            return (<div key={h.id} className="held-card">
              <div className="held-card__head">
                <strong>{h.label}</strong>
                <Tag>{dayjs(h.createdAt).format('hh:mm A')}</Tag>
              </div>
              <div className="held-card__meta">
                {h.items.length} items · {formatCurrency(t.total, currencySymbol)}
              </div>
              <Space>
                <Button size="small" type="primary" onClick={() => onRecall(h)}>
                  Recall
                </Button>
                <Button size="small" onClick={() => onDiscard(h.id)}>
                  Discard
                </Button>
              </Space>
            </div>);
        })}
      </Space>)}
  </Drawer>);
};
