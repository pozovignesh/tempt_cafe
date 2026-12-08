import React from 'react';
import { Button, Card, Col, Form, Input, InputNumber, Row, Segmented, Switch } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
/** Shop identity, tax, thermal printer width, and SignalR KOT pairing settings form. */
export const ShopProfileFormCard = ({ form, initialValues, onSave, }) => (<Card title="Shop Profile & Receipt Settings">
    <Form form={form} layout="vertical" initialValues={initialValues} onFinish={onSave}>
      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item label="Shop Name" name="shopName" rules={[{ required: true, message: 'Shop name is required' }]}>
            <Input />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item label="Tagline" name="tagline">
            <Input />
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item label="Phone" name="phone">
            <Input type="tel" inputMode="tel"/>
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item label="GSTIN (Optional)" name="gstin">
            <Input placeholder="e.g. 33AAAAA0000A1Z5"/>
          </Form.Item>
        </Col>
      </Row>

      <Form.Item label="Shop Address" name="address">
        <Input />
      </Form.Item>

      <Form.Item label="Receipt Footer Note" name="receiptFooter">
        <Input />
      </Form.Item>

      <Row gutter={12}>
        <Col xs={24} sm={8}>
          <Form.Item label="Thermal Paper Width" name="paperWidth">
            <Segmented options={['58mm', '80mm']}/>
          </Form.Item>
        </Col>
      </Row>

      <Row gutter={12}>
        <Col xs={12} sm={8}>
          <Form.Item label="Currency Symbol" name="currencySymbol">
            <Input maxLength={4}/>
          </Form.Item>
        </Col>
        <Col xs={12} sm={8}>
          <Form.Item label="Owner PIN" name="ownerPin" rules={[{ required: true, min: 4, message: 'Min 4 characters' }]}>
            <Input.Password inputMode="numeric" maxLength={12}/>
          </Form.Item>
        </Col>
        <Col xs={24} sm={8}>
          <Form.Item label="Kitchen Pairing Code" name="kotPairingCode">
            <Input placeholder="TC-KITCHEN-01"/>
          </Form.Item>
        </Col>
      </Row>

      <Form.Item label="SignalR Hub URL (Optional — for multi-device KOT sync)" name="signalRHubUrl">
        <Input placeholder="https://your-server.com/hubs/kot"/>
      </Form.Item>

      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item label="KOT Sound Alert" name="kotSoundEnabled" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Col>
      </Row>

      <Button type="primary" htmlType="submit" icon={<SaveOutlined />}>
        Save Settings
      </Button>
    </Form>
  </Card>);
