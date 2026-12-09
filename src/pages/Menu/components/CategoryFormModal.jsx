import React from 'react';
import { Button, Col, Form, Input, Modal, Row, Select, Switch } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { PRESET_CATEGORY_IMAGES } from '../../../js/utils/images.js';
import { useBackClose } from '../../../js/utils/backClose.js';

/** Add/Edit Category Master modal with slug auto-fill and icon selection. */
export const CategoryFormModal = ({
  open,
  editingCategory,
  form,
  uploadingImage = false,
  imageInputRef,
  onImageUpload,
  onSlugify,
  onCancel,
  onSave,
}) => {
  const watchedImage = Form.useWatch('image', form);
  useBackClose(open, onCancel);
  return (
  <Modal
    open={open}
    title={editingCategory ? `Edit Category — ${editingCategory.name}` : 'Add Category'}
    onCancel={onCancel}
    onOk={onSave}
    okText="Save Category"
    width={480}
  >
    <Form form={form} layout="vertical" className="master-modal-form">
      <Row gutter={12}>
        <Col span={14}>
          <Form.Item
            label="Category Name"
            name="name"
            rules={[{ required: true, message: 'Required' }]}
          >
            <Input
              placeholder="e.g. Milkshakes"
              onChange={(e) => {
                if (!editingCategory) {
                  form.setFieldValue('slug', onSlugify(e.target.value));
                }
              }}
            />
          </Form.Item>
        </Col>
        <Col span={10}>
          <Form.Item label="Slug" name="slug">
            <Input placeholder="milkshakes" />
          </Form.Item>
        </Col>
      </Row>

      <Form.Item label="Description" name="description">
        <Input placeholder="Optional note about this category" />
      </Form.Item>

      <div className="master-img-picker">
        <img
          src={watchedImage || './images/categories/all.png'}
          alt="Category Preview"
          className="master-img-picker__preview"
        />
        <div className="master-img-picker__fields">
          <Form.Item label="Category Image (PNG)" name="image" className="mb-0">
            <Select options={PRESET_CATEGORY_IMAGES} />
          </Form.Item>
          <div>
            <Button
              size="small"
              icon={<UploadOutlined />}
              loading={uploadingImage}
              onClick={() => imageInputRef.current?.click()}
            >
              Upload Custom Icon
            </Button>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              hidden
              className="hidden-input"
              onChange={onImageUpload}
            />
          </div>
        </div>
      </div>

      <div className="master-switch-row">
        <div>
          <div className="master-switch-row__title">Show in POS Billing</div>
          <div className="master-switch-row__sub">
            Visible in the quick category strip on the billing screen
          </div>
        </div>
        <Form.Item name="active" valuePropName="checked" className="mb-0">
          <Switch />
        </Form.Item>
      </div>
    </Form>
  </Modal>
  );
};
