import React from 'react';
import { Button, Card, Col, Divider, Popconfirm, Row, Space, Tag, Typography } from 'antd';
import { CloudSyncOutlined, DatabaseOutlined, DownloadOutlined, ReloadOutlined, UploadOutlined } from '@ant-design/icons';
/** SQLite database sync status & JSON export/import backup panel. */
export const BackupRestoreCard = ({ fileInputRef, restoring = false, dbStatus = 'connected', onSyncDb, onExportBackup, onImportFile, onResetDemo, }) => (<Card title={<Space>
      <DatabaseOutlined />
      <span>Database &amp; Backup</span>
      <Tag color={dbStatus === 'connected' ? 'green' : dbStatus === 'syncing' ? 'blue' : 'orange'}>
        {dbStatus === 'connected' ? 'SQLite Connected' : dbStatus === 'syncing' ? 'Syncing...' : 'Offline Cache'}
      </Tag>
    </Space>}>
    <Space direction="vertical" className="w-full" size={12}>
      <Typography.Text type="secondary" className="owner-gate__desc">
        All bills, menu items and staff accounts live in one SQLite file — <code>data/temptcafe.db</code>. Bills taken offline sync automatically.
      </Typography.Text>

      <Row gutter={[8, 8]}>
        <Col xs={24} sm={12}>
          <Button block icon={<CloudSyncOutlined />} loading={dbStatus === 'syncing'} onClick={onSyncDb}>
            Sync with Database
          </Button>
        </Col>
        <Col xs={24} sm={12}>
          <Button block type="primary" icon={<DownloadOutlined />} onClick={onExportBackup}>
            Download Backup (.json)
          </Button>
        </Col>
      </Row>

      <Button block icon={<UploadOutlined />} loading={restoring} onClick={() => fileInputRef.current?.click()}>
        Restore From Backup (.json)
      </Button>
      <input ref={fileInputRef} type="file" accept="application/json,.json" hidden className="hidden-input" onChange={onImportFile}/>

      <Divider className="settings-divider"/>

      <Popconfirm title="Reset all data to Tempt Cafe defaults?" description="Export a backup first if you want to keep existing bills." onConfirm={onResetDemo}>
        <Button block danger icon={<ReloadOutlined />}>
          Reset to Default Menu
        </Button>
      </Popconfirm>
    </Space>
  </Card>);