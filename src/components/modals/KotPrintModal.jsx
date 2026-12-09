import React from 'react';
import { Button, Modal, Space, Tag } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useBackClose } from '../../js/utils/backClose.js';
export const KotPrintModal = ({ ticket, settings, onClose }) => {
    useBackClose(Boolean(ticket), onClose);
    if (!ticket)
        return null;
    const widthClass = settings.paperWidth === '80mm' ? 'thermal-receipt--80mm' : 'thermal-receipt--58mm';
    return (<Modal open={Boolean(ticket)} onCancel={onClose} title={<Space>
          <span>Kitchen Order Ticket</span>
          <Tag>{ticket.kotNo}</Tag>
        </Space>} width={420} footer={<Space>
          <Button onClick={onClose}>Close</Button>
          <Button type="primary" icon={<PrinterOutlined />} onClick={() => window.print()}>
            Print KOT
          </Button>
        </Space>}>
      <div className="receipt-preview-wrap">
        <div id="printable-receipt" className={`thermal-receipt ${widthClass}`}>
          <div className="thermal-receipt__center">
            <div className="kot-slip__shop">{settings.shopName.toUpperCase()}</div>
            <div className="thermal-receipt__shop kot-slip__no">{ticket.kotNo}</div>
            <div className="thermal-receipt__section-title">
              {ticket.status === 'cancelled'
            ? 'CANCELLED KOT'
            : ticket.priority === 'rush'
                ? 'RUSH KOT'
                : 'KITCHEN TICKET'}
            </div>
          </div>

          <div className="thermal-receipt__meta-grid">
            <div className="thermal-receipt__meta-col">
              <div>
                <strong>{ticket.orderType.toUpperCase()}</strong>
              </div>
              {ticket.tableNo && (<div>
                  Table: <strong>#{ticket.tableNo}</strong>
                </div>)}
              {ticket.customerName && <div>Name: {ticket.customerName}</div>}
            </div>
            <div className="thermal-receipt__meta-col thermal-receipt__meta-col--right">
              <div>{dayjs(ticket.createdAt).format('DD MMM YYYY')}</div>
              <div>
                <strong>{dayjs(ticket.createdAt).format('hh:mm A')}</strong>
              </div>
              {ticket.billNo && <div>Bill: {ticket.billNo}</div>}
            </div>
          </div>

          <div className="thermal-receipt__divider"/>

          <table className="thermal-receipt__table">
            <thead>
              <tr>
                <th>Item / Note</th>
                <th className="kot-slip__qty-head">Qty</th>
              </tr>
            </thead>
            <tbody>
              {ticket.items.map((item) => (<tr key={item.lineKey}>
                  <td>
                    <div className="kot-slip__item-name">{item.name}</div>
                    <div className="thermal-receipt__item-note">
                      Station: {item.prepStation}
                      {item.note ? ` · NOTE: ${item.note.toUpperCase()}` : ''}
                    </div>
                  </td>
                  <td className="kot-slip__qty-cell">×{item.qty}</td>
                </tr>))}
            </tbody>
          </table>

          <div className="thermal-receipt__divider"/>

          <div className="thermal-receipt__row kot-slip__summary-row">
            <span>
              Total Qty: <strong>{ticket.items.reduce((s, i) => s + i.qty, 0)}</strong>
            </span>
            <span>Stations: {ticket.stations.join(', ')}</span>
          </div>
        </div>
      </div>
    </Modal>);
};
