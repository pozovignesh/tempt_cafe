import React from 'react';
import { Input, Modal, Space, Typography } from 'antd';
import { useBackClose } from '../../../js/utils/backClose.js';
/** Modal to configure SignalR Hub URL and Kitchen Pairing Code. */
export const KotPairingModal = ({ open, codeInput, onCodeChange, hubInput, onHubChange, onCancel, onSave, }) => {
    useBackClose(open, onCancel);
    return (<Modal open={open} title="SignalR & Kitchen Pairing Setup" onCancel={onCancel} onOk={onSave} okText="Save & Connect" width={480}>
    <Space direction="vertical" className="w-full" size={12}>
      <Typography.Text type="secondary" className="owner-gate__desc">
        Connect Counter POS and Kitchen Display via ASP.NET Core SignalR Hub, or leave Hub URL
        empty to pair instantly across tabs/windows on the same device using the Pairing Code.
      </Typography.Text>

      <div>
        <div className="pos-option-label">Kitchen Pairing Code</div>
        <Input placeholder="e.g. TC-KITCHEN-01" value={codeInput} onChange={(e) => onCodeChange(e.target.value)}/>
      </div>

      <div>
        <div className="pos-option-label">
          SignalR Hub URL (Optional — for multi-device Wi-Fi / Cloud sync)
        </div>
        <Input placeholder="e.g. https://your-api.com/hubs/kot" value={hubInput} onChange={(e) => onHubChange(e.target.value)}/>
      </div>

      <div className="kot-pair-hint">
        Expected SignalR Hub methods: <code>PairKitchen(code)</code>,{' '}
        <code>SendKot(code, ticket)</code>, <code>UpdateKotStatus(code, payload)</code> · Events:{' '}
        <code>KotCreated</code>, <code>KotStatusUpdated</code>.
      </div>
    </Space>
  </Modal>);
};
