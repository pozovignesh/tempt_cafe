import React from 'react';
import { Input, Modal, Space, Typography } from 'antd';
import { useBackClose } from '../../../js/utils/backClose.js';
/** Confirmation modal capturing a reason before voiding a completed bill. */
export const VoidOrderModal = ({ order, reason, onReasonChange, onCancel, onConfirm, }) => {
    useBackClose(Boolean(order), onCancel);
    return (<Modal open={Boolean(order)} title={`Void Bill ${order?.billNo ?? ''}`} onCancel={onCancel} onOk={onConfirm} okText="Confirm Void" okButtonProps={{ danger: true }}>
    <Space direction="vertical" className="w-full" size={10}>
      <Typography.Text type="secondary" className="owner-gate__desc">
        Voided bills remain in audit history and are excluded from net sales totals.
      </Typography.Text>
      <Input placeholder="Reason (e.g. Wrong order, Customer cancelled)" value={reason} onChange={(e) => onReasonChange(e.target.value)}/>
    </Space>
  </Modal>);
};
