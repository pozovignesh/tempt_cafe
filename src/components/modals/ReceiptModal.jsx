import React, { useEffect, useState } from 'react';
import { Button, Modal, Segmented, Space, Tag, message } from 'antd';
import { CopyOutlined, PrinterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { formatCurrency, roundMoney } from '../../js/utils/billing.js';
function buildPlainTextReceipt(order, settings) {
    const sym = settings.currencySymbol;
    const lines = [
        `*${settings.shopName}*`,
        ...(settings.tagline ? [settings.tagline] : []),
        ...(settings.address ? [settings.address] : []),
        ...(settings.phone ? [`Ph: ${settings.phone}`] : []),
        ...(settings.gstin ? [`GST No ${settings.gstin}`] : []),
        '--------- RECEIPT ---------',
        `Invoice No: ${order.billNo}`,
        `Date: ${dayjs(order.createdAt).format('DD MMM YYYY, hh:mm A')}`,
        `Type: ${order.orderType.toUpperCase()}${order.tableNo ? ` (Table #${order.tableNo})` : ''}`,
        ...(order.customerName
            ? [`Name: ${order.customerName}${order.customerPhone ? ` (${order.customerPhone})` : ''}`]
            : []),
        '---------------------------',
        ...order.items.map((i) => `${i.name} · ${formatCurrency(i.price, sym)} × ${i.qty} = ${formatCurrency(i.price * i.qty, sym)}`),
        '---------------------------',
        `Sub-Total: ${formatCurrency(order.subtotal, sym)}`,
        ...(order.discountAmount > 0
            ? [`Discount: -${formatCurrency(order.discountAmount, sym)}`]
            : []),
        ...(order.taxAmount > 0 ? [`GST: ${formatCurrency(order.taxAmount, sym)}`] : []),
        `*Total: ${formatCurrency(order.total, sym)}*`,
        `Mode: ${order.paymentMethod.toUpperCase()}`,
        ...(settings.receiptFooter ? ['', settings.receiptFooter] : []),
    ];
    return lines.join('\n');
}
export const ReceiptModal = ({ order, settings, onClose }) => {
    const [paperWidth, setPaperWidth] = useState(settings.paperWidth);
    useEffect(() => {
        setPaperWidth(settings.paperWidth);
    }, [settings.paperWidth, order]);
    if (!order)
        return null;
    const sym = settings.currencySymbol;
    const widthClass = paperWidth === '80mm' ? 'thermal-receipt--80mm' : 'thermal-receipt--58mm';
    const cgst = roundMoney(order.taxAmount / 2);
    const sgst = roundMoney(order.taxAmount - cgst);
    // Derive effective GST % when uniform across items so CGST/SGST % shows cleanly
    const firstRate = order.items[0]?.taxRate ?? settings.defaultTaxRate;
    const uniformTax = order.items.every((i) => i.taxRate === firstRate);
    const halfRateLabel = uniformTax ? `${roundMoney(firstRate / 2)}%` : '';
    const handlePrint = () => {
        window.print();
    };
    const handleCopyText = async () => {
        try {
            await navigator.clipboard.writeText(buildPlainTextReceipt(order, settings));
            message.success('Bill text copied — ready to paste in WhatsApp');
        }
        catch {
            message.error('Could not copy to clipboard');
        }
    };
    const modeLabel = order.paymentMethod === 'split'
        ? [
            order.paymentSplit.cash > 0 ? `Cash ${formatCurrency(order.paymentSplit.cash, sym)}` : '',
            order.paymentSplit.upi > 0 ? `UPI ${formatCurrency(order.paymentSplit.upi, sym)}` : '',
            order.paymentSplit.card > 0 ? `Card ${formatCurrency(order.paymentSplit.card, sym)}` : '',
        ]
            .filter(Boolean)
            .join(' + ')
        : order.paymentMethod.toUpperCase();
    return (<Modal open={Boolean(order)} onCancel={onClose} title={<Space wrap>
          <span>Bill Preview</span>
          <Tag color={order.status === 'voided' ? 'error' : 'success'}>
            {order.status === 'voided' ? 'VOIDED' : order.billNo}
          </Tag>
        </Space>} width={480} footer={<div className="thermal-receipt__footer-actions">
          <Segmented size="small" value={paperWidth} onChange={(v) => setPaperWidth(v)} options={[
                { label: '58mm', value: '58mm' },
                { label: '80mm', value: '80mm' },
            ]}/>
          <Space>
            <Button icon={<CopyOutlined />} onClick={handleCopyText}>
              Copy Text
            </Button>
            <Button type="primary" icon={<PrinterOutlined />} onClick={handlePrint}>
              Print Bill
            </Button>
          </Space>
        </div>}>
      <div className="receipt-preview-wrap">
        <div id="printable-receipt" className={`thermal-receipt ${widthClass}`}>
          {/* Brand & Shop Info */}
          <div className="thermal-receipt__center">
            <img src="./temptlogo.JPG" alt={settings.shopName} className="thermal-receipt__logo"/>
            <div className="thermal-receipt__shop">{settings.shopName}</div>
            {settings.tagline && <div className="thermal-receipt__sub">{settings.tagline}</div>}
            {settings.address && <div className="thermal-receipt__sub">{settings.address}</div>}
            {settings.phone && <div className="thermal-receipt__sub">Ph: {settings.phone}</div>}
            {settings.gstin && <div className="thermal-receipt__sub">GST No {settings.gstin}</div>}
          </div>

          {/* Centered Title Between Dashed Lines */}
          <div className={`thermal-receipt__section-title ${order.status === 'voided' ? 'thermal-receipt__section-title--void' : ''}`}>
            {order.status === 'voided'
            ? 'VOIDED RECEIPT'
            : settings.gstin
                ? 'TAX INVOICE'
                : 'RECEIPT'}
          </div>

          {/* 2-Column Metadata Grid */}
          <div className="thermal-receipt__meta-grid">
            <div className="thermal-receipt__meta-col">
              <div>
                Name: <strong>{order.customerName || 'Walk-in'}</strong>
              </div>
              <div>
                {order.orderType === 'dine-in'
            ? `Table: ${order.tableNo ? `#${order.tableNo}` : 'Dine-In'}`
            : `Type: ${order.orderType.toUpperCase()}`}
              </div>
              {order.customerPhone && <div>Ph: {order.customerPhone}</div>}
            </div>
            <div className="thermal-receipt__meta-col thermal-receipt__meta-col--right">
              <div>
                Invoice No: <strong>{order.billNo}</strong>
              </div>
              <div>Date: {dayjs(order.createdAt).format('DD MMM YYYY')}</div>
            </div>
          </div>

          {order.status === 'voided' && order.voidReason && (<div className="thermal-receipt__void-reason">
              Void Reason: {order.voidReason}
            </div>)}

          {/* Clean 4-Column Item Table: Item | Price | Qty | Total */}
          <table className="thermal-receipt__table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Price</th>
                <th>Qty</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, idx) => (<tr key={`${item.menuItemId}-${idx}`}>
                  <td>
                    <div>{item.name}</div>
                    {item.note ? (<div className="thermal-receipt__item-note">({item.note})</div>) : null}
                  </td>
                  <td>{formatCurrency(item.price, sym)}</td>
                  <td>{item.qty}</td>
                  <td>{formatCurrency(item.price * item.qty, sym)}</td>
                </tr>))}
            </tbody>
          </table>

          <div className="thermal-receipt__divider"/>

          {/* Right-Aligned Summary Block */}
          <div className="thermal-receipt__summary-wrap">
            <div className="thermal-receipt__summary">
              <div className="thermal-receipt__summary-row thermal-receipt__summary-row--2col">
                <span className="thermal-receipt__summary-label">Sub-Total:</span>
                <span className="thermal-receipt__summary-val">
                  {formatCurrency(order.subtotal, sym)}
                </span>
              </div>

              {order.discountAmount > 0 && (<div className="thermal-receipt__summary-row thermal-receipt__summary-row--2col">
                  <span className="thermal-receipt__summary-label">
                    Discount
                    {order.discountType === 'percent' && order.discountValue > 0
                ? ` (${order.discountValue}%)`
                : ''}
                    :
                  </span>
                  <span className="thermal-receipt__summary-val">
                    −{formatCurrency(order.discountAmount, sym)}
                  </span>
                </div>)}

              {order.taxAmount > 0 && (<>
                  <div className="thermal-receipt__summary-row">
                    <span className="thermal-receipt__summary-label">CGST:</span>
                    <span className="thermal-receipt__muted">{halfRateLabel}</span>
                    <span className="thermal-receipt__summary-val">
                      {formatCurrency(cgst, sym)}
                    </span>
                  </div>
                  <div className="thermal-receipt__summary-row">
                    <span className="thermal-receipt__summary-label">SGST:</span>
                    <span className="thermal-receipt__muted">{halfRateLabel}</span>
                    <span className="thermal-receipt__summary-val">
                      {formatCurrency(sgst, sym)}
                    </span>
                  </div>
                </>)}

              {order.roundOff !== 0 && (<div className="thermal-receipt__summary-row thermal-receipt__summary-row--2col">
                  <span className="thermal-receipt__summary-label">Round Off:</span>
                  <span className="thermal-receipt__summary-val">
                    {order.roundOff > 0
                ? `+${order.roundOff.toFixed(2)}`
                : order.roundOff.toFixed(2)}
                  </span>
                </div>)}
            </div>
          </div>

          {/* Payment Mode + Single-Line Bold Total */}
          <div className="thermal-receipt__payment-total">
            <span className="thermal-receipt__pay-mode">
              Mode: <strong>{modeLabel}</strong>
            </span>
            <span className="thermal-receipt__grand-inline">
              Total: {formatCurrency(order.total, sym)}
            </span>
          </div>

          {order.cashReceived !== undefined && order.cashReceived > 0 && (<div className="thermal-receipt__row thermal-receipt__muted thermal-receipt__pay-extra">
              <span>Cash Given: {formatCurrency(order.cashReceived, sym)}</span>
              <span>
                Change: <strong>{formatCurrency(order.changeDue ?? 0, sym)}</strong>
              </span>
            </div>)}

          <div className="thermal-receipt__divider"/>

          {/* Clean Centered Footer + Time */}
          <div className="thermal-receipt__center">
            {settings.receiptFooter && (<div className="thermal-receipt__footer">{settings.receiptFooter}</div>)}
            <div className="thermal-receipt__time">
              Time: {dayjs(order.createdAt).format('hh:mm A')}
            </div>
          </div>
        </div>
      </div>
    </Modal>);
};
