import React, { useCallback, useEffect, useState } from 'react';
import { Button, Card, Col, Form, Input, Modal, Popconfirm, Row, Select, Space, Switch, Table, Tag, message } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, TeamOutlined } from '@ant-design/icons';
import { authApi } from '../../../js/services/api.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useBackClose } from '../../../js/utils/backClose.js';

const ROLE_OPTIONS = [
  { label: 'Owner (Full Access)', value: 'owner' },
  { label: 'Cashier (POS + KOT + Orders)', value: 'cashier' },
  { label: 'Kitchen (KOT Display)', value: 'kitchen' },
];

/** SQLite-backed staff & role management card (Owner only). */
export const StaffUsersCard = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  useBackClose(modalOpen, () => setModalOpen(false));

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authApi.listUsers();
      setUsers(res.users || []);
    } catch (err) {
      message.error(err?.message || 'Could not load staff users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openAdd = () => {
    setEditingUser(null);
    form.resetFields();
    form.setFieldsValue({ role: 'cashier', active: true });
    setModalOpen(true);
  };

  const openEdit = (rec) => {
    setEditingUser(rec);
    form.setFieldsValue({
      username: rec.username,
      name: rec.name,
      role: rec.role,
      pinCode: rec.pinCode || '',
      password: '',
      active: rec.active,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      await authApi.saveUser({
        id: editingUser?.id,
        username: values.username,
        name: values.name,
        role: values.role,
        pinCode: values.pinCode || '',
        password: values.password || undefined,
        active: values.active !== false,
      });
      message.success(editingUser ? 'Staff account updated' : 'Staff account created');
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      message.error(err?.message || 'Could not save user');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec) => {
    try {
      await authApi.deleteUser(rec.id);
      message.success(`Deleted ${rec.username}`);
      await loadUsers();
    } catch (err) {
      message.error(err?.message || 'Could not delete user');
    }
  };

  const columns = [
    {
      title: 'Staff',
      key: 'name',
      render: (_, rec) => (
        <div>
          <strong>{rec.name}</strong>
          <div className="master-meta">@{rec.username}</div>
        </div>
      ),
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (r) => <Tag>{String(r).toUpperCase()}</Tag>,
    },
    {
      title: 'PIN',
      dataIndex: 'pinCode',
      key: 'pinCode',
      render: (p) => (p ? '••••' : '—'),
    },
    {
      title: 'Status',
      dataIndex: 'active',
      key: 'active',
      render: (a) => (a ? <Tag>Active</Tag> : <Tag>Disabled</Tag>),
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'right',
      render: (_, rec) => (
        <Space size={4}>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(rec)} />
          <Popconfirm
            title={`Delete "${rec.username}"?`}
            disabled={rec.id === currentUser?.id}
            onConfirm={() => handleDelete(rec)}
          >
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              disabled={rec.id === currentUser?.id}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card
      title={
        <Space>
          <TeamOutlined />
          <span>Staff Logins (SQLite DB)</span>
        </Space>
      }
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>
          Add Staff
        </Button>
      }
    >
      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={users}
        pagination={false}
        scroll={{ x: 'max-content' }}
        size="small"
      />

      <Modal
        open={modalOpen}
        title={editingUser ? `Edit Staff — ${editingUser.name}` : 'Add Staff Account'}
        onCancel={() => setModalOpen(false)}
        onOk={handleSave}
        confirmLoading={saving}
        okText="Save Account"
        width={480}
      >
        <Form form={form} layout="vertical" className="master-modal-form">
          <Row gutter={12}>
            <Col xs={24} sm={12}>
              <Form.Item label="Full Name" name="name" rules={[{ required: true, message: 'Required' }]}>
                <Input placeholder="e.g. Arun Kumar" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Username" name="username" rules={[{ required: true, message: 'Required' }]}>
                <Input placeholder="e.g. arun" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} sm={14}>
              <Form.Item label="Role" name="role" rules={[{ required: true, message: 'Required' }]}>
                <Select options={ROLE_OPTIONS} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={10}>
              <Form.Item label="Quick PIN (Optional)" name="pinCode">
                <Input inputMode="numeric" maxLength={8} placeholder="e.g. 4321" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12} align="middle">
            <Col xs={24} sm={16}>
              <Form.Item
                label={editingUser ? 'New Password (leave blank to keep)' : 'Password'}
                name="password"
                rules={editingUser ? [] : [{ required: true, min: 4, message: 'Min 4 characters' }]}
              >
                <Input.Password placeholder="Enter password" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item label="Active" name="active" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Card>
  );
};
