import React from 'react';
import { Button, Modal, Space } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { formatCurrency } from '../../../js/utils/billing.js';
import { useBackClose } from '../../../js/utils/backClose.js';
/** Thermal printable Day-Close Z-Report preview modal. */
export const ZReportModal = ({ open, shopName, presetLabel, currencySymbol, report, onClose, }) => {
    useBackClose(open, onClose);
    return (<Modal open={open} onCancel={onClose} title="Day-Close Z-Report" width={440} footer={<Space>
        <Button onClick={onClose}>Close</Button>
        <Button type="primary" icon={<PrinterOutlined />} onClick={() => window.print()}>
          Print Z-Report
        </Button>
      </Space>}>
    <div className="receipt-preview-wrap">
      <div id="printable-receipt" className="thermal-receipt thermal-receipt--80mm">
        <div className="thermal-receipt__center">
          <div className="thermal-receipt__shop">{shopName}</div>
          <div className="thermal-receipt__sub">DAY-CLOSE Z-REPORT</div>
          <div className="thermal-receipt__sub">{presetLabel}</div>
        </div>

        <div className="thermal-receipt__divider"/>

        <div className="thermal-receipt__row">
          <span>Paid Bills</span>
          <strong>{report.paidCount}</strong>
        </div>
        <div className="thermal-receipt__row">
          <span>Voided Bills</span>
          <span>
            {report.voidedCount} ({formatCurrency(report.voidedTotal, currencySymbol)})
          </span>
        </div>

        <div className="thermal-receipt__divider"/>

        <div className="thermal-receipt__row">
          <span>Gross Item Sales</span>
          <span>{formatCurrency(report.grossSubtotal, currencySymbol)}</span>
        </div>
        <div className="thermal-receipt__row">
          <span>Discounts</span>
          <span>−{formatCurrency(report.totalDiscount, currencySymbol)}</span>
        </div>
        <div className="thermal-receipt__row">
          <span>Net Taxable</span>
          <span>{formatCurrency(report.netTaxable, currencySymbol)}</span>
        </div>
        <div className="thermal-receipt__row">
          <span>Round Off</span>
          <span>{report.totalRoundOff.toFixed(2)}</span>
        </div>

        <div className="thermal-receipt__payment-total">
          <strong>TOTAL COLLECTED</strong>
          <span className="thermal-receipt__grand-inline">
            {formatCurrency(report.totalCollected, currencySymbol)}
          </span>
        </div>

        <div className="thermal-receipt__divider"/>

        <div className="thermal-receipt__row">
          <span>Cash</span>
          <strong>{formatCurrency(report.cashTotal, currencySymbol)}</strong>
        </div>
        <div className="thermal-receipt__row">
          <span>UPI / QR</span>
          <strong>{formatCurrency(report.upiTotal, currencySymbol)}</strong>
        </div>
        <div className="thermal-receipt__row">
          <span>Card</span>
          <strong>{formatCurrency(report.cardTotal, currencySymbol)}</strong>
        </div>

        <div className="thermal-receipt__divider"/>

        <div className="thermal-receipt__row">
          <span>Est. Gross Profit</span>
          <strong>
            {formatCurrency(report.estGrossProfit, currencySymbol)} ({report.profitMarginPct}%)
          </strong>
        </div>

        <div className="thermal-receipt__center thermal-receipt__time">
          Generated: {dayjs().format('DD MMM YYYY, hh:mm A')}
        </div>
      </div>
    </div>
  </Modal>);
};
