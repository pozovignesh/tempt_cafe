import React, { useEffect, useState } from 'react';
import { Button, Col, Divider, Form, Input, InputNumber, Modal, Row, Select, Space, Switch, Tabs } from 'antd';
import { GlobalOutlined, PictureOutlined, UploadOutlined } from '@ant-design/icons';
import { formatCurrency } from '../../../js/utils/billing.js';
import { roundMoney } from '../../../js/utils/billing.js';
import { PRESET_ITEM_IMAGES } from '../../../js/utils/images.js';
import { useBackClose } from '../../../js/utils/backClose.js';
import { OnlineImagePickerModal } from './OnlineImagePickerModal.jsx';
/** Multi-tab Add/Edit Product Master modal covering info, pricing, inventory, and modifiers. */
export const ProductFormModal = ({ open, editingProduct, form, currencySymbol, categoryNames, uploadingImage = false, imageInputRef, onImageUpload, onCancel, onSave, }) => {
    const [activeTab, setActiveTab] = useState('basic');
    useBackClose(open, onCancel);
    const watchedPrice = Form.useWatch('price', form);
    const watchedCost = Form.useWatch('costPrice', form);
    const watchedTrackStock = Form.useWatch('trackStock', form);
    const watchedProductImage = Form.useWatch('image', form);
    const watchedName = Form.useWatch('name', form);
    const [onlinePickerOpen, setOnlinePickerOpen] = useState(false);
    useEffect(() => {
        if (open) {
            setActiveTab('basic');
            setOnlinePickerOpen(false);
        }
    }, [open]);
    const liveProfit = watchedPrice !== undefined && watchedPrice !== null && watchedCost !== undefined && watchedCost !== null
        ? roundMoney(Number(watchedPrice) - Number(watchedCost))
        : null;
    const liveMarginPct = liveProfit !== null && watchedPrice && watchedPrice > 0
        ? Math.round((liveProfit / watchedPrice) * 100)
        : null;

    return (<Modal open={open} title={editingProduct ? `Edit Product — ${editingProduct.name}` : 'Add New Product'} onCancel={onCancel} onOk={onSave} okText="Save Product" width={640}>
    <Form form={form} layout="vertical" className="master-modal-form">
      <Tabs size="small" activeKey={activeTab} onChange={setActiveTab} items={[
        {
            key: 'basic',
            label: 'Basic Info',
            forceRender: true,
            children: (<>
                <Row gutter={12}>
                  <Col xs={24} sm={14}>
                    <Form.Item label="Product Name" name="name" rules={[{ required: true, message: 'Required' }]}>
                      <Input placeholder="e.g. Filter Coffee"/>
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={10}>
                    <Form.Item label="Category" name="category" rules={[{ required: true, message: 'Required' }]}>
                      <Select showSearch allowClear placeholder="Select category" options={categoryNames.map((c) => ({ label: c, value: c }))}/>
                    </Form.Item>
                  </Col>
                </Row>

                <Form.Item label="Short Description" name="description">
                  <Input placeholder="Optional description shown in master"/>
                </Form.Item>
              </>),
        },
        {
            key: 'pricing',
            label: 'Pricing',
            forceRender: true,
            children: (<>
                <Row gutter={12}>
                  <Col xs={12} sm={8}>
                    <Form.Item label={`Selling Price (${currencySymbol})`} name="price" rules={[{ required: true, message: 'Required' }]}>
                      <InputNumber controls={false} inputMode="decimal" prefix={currencySymbol} placeholder="0" min={0} className="w-full"/>
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={8}>
                    <Form.Item label={`Making Cost (${currencySymbol})`} name="costPrice">
                      <InputNumber controls={false} inputMode="decimal" prefix={currencySymbol} placeholder="0" min={0} className="w-full"/>
                    </Form.Item>
                  </Col>
                </Row>

                {liveProfit !== null && (<div className="master-profit-box">
                    <span>Estimated Profit per Unit:</span>
                    <strong>
                      {formatCurrency(liveProfit, currencySymbol)}
                      {liveMarginPct !== null ? ` (${liveMarginPct}% margin)` : ''}
                    </strong>
                  </div>)}

                <Form.Item label="HSN / SAC Code (Optional)" name="hsnCode">
                  <Input inputMode="numeric" placeholder="e.g. 996331"/>
                </Form.Item>
              </>),
        },
        {
            key: 'stock',
            label: 'Stock & Image',
            forceRender: true,
            children: (<>
                <Row gutter={12} align="middle">
                  <Col xs={24} sm={8}>
                    <Form.Item label="Track Stock Inventory" name="trackStock" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                  </Col>
                  {watchedTrackStock && (<>
                      <Col xs={12} sm={8}>
                        <Form.Item label="Current Stock Qty" name="stockQty">
                          <InputNumber controls={false} inputMode="numeric" precision={0} placeholder="0" min={0} className="w-full"/>
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8}>
                        <Form.Item label="Low Stock Alert At" name="lowStockAlert">
                          <InputNumber controls={false} inputMode="numeric" precision={0} placeholder="0" min={0} className="w-full"/>
                        </Form.Item>
                      </Col>
                    </>)}
                </Row>

                <Divider className="settings-divider"/>

                <div className="master-img-picker">
                  {watchedProductImage ? (<img
                      src={watchedProductImage}
                      alt="Preview"
                      className="master-img-picker__preview"
                    />) : (<div className="master-img-picker__empty">
                      <PictureOutlined />
                      <span>No image</span>
                    </div>)}
                  <div className="master-img-picker__fields">
                    <Form.Item label="Preset Image (PNG)" name="image" className="mb-0">
                      <Select showSearch allowClear placeholder="Choose preset PNG" options={PRESET_ITEM_IMAGES} />
                    </Form.Item>
                    <Space wrap size={8}>
                      <Button size="small" icon={<UploadOutlined />} loading={uploadingImage} onClick={() => imageInputRef.current?.click()}>
                        Upload Custom Photo
                      </Button>
                      <Button size="small" icon={<GlobalOutlined />} onClick={() => setOnlinePickerOpen(true)}>
                        Browse Online PNG
                      </Button>
                      <input ref={imageInputRef} type="file" accept="image/*" hidden className="hidden-input" onChange={onImageUpload} />
                    </Space>
                  </div>
                </div>
              </>),
        },
    ]}/>
    </Form>

      <OnlineImagePickerModal
        open={onlinePickerOpen}
        initialQuery={String(watchedName ?? editingProduct?.name ?? '')}
        onCancel={() => setOnlinePickerOpen(false)}
        onSelect={(dataUrl) => {
            form.setFieldValue('image', dataUrl);
            setOnlinePickerOpen(false);
        }}
      />
  </Modal>);
};
