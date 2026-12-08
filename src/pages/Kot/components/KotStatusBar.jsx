import React from 'react';
import { Button, Card, Space, Switch } from 'antd';
import { LinkOutlined, SoundOutlined } from '@ant-design/icons';
/** Top connection & action bar displaying SignalR / local pairing health. */
export const KotStatusBar = ({ soundEnabled, onSoundToggle, onOpenPairModal, onOpenKdsWindow, }) => {
    return (<Card size="small" className="kot-bar">
      <div className="kot-bar__row">
        <Space wrap size={10}>
          <Space size={5}>
            <SoundOutlined className="kot-pair-info"/>
            <span className="kot-pair-info">Sound</span>
            <Switch size="small" checked={soundEnabled} onChange={onSoundToggle}/>
          </Space>
        </Space>

        <Space wrap size={10}>
          <Button size="small" icon={<LinkOutlined />} onClick={onOpenPairModal}>
            Pair Setup
          </Button>
          <Button size="small" type="primary" onClick={onOpenKdsWindow}>
            Open Kitchen Screen
          </Button>
        </Space>
      </div>
    </Card>);
};
