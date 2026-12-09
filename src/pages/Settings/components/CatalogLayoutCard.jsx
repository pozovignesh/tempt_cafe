import React from 'react';
import { Button, Card, Col, Row, Space, Tag, Typography } from 'antd';
import { AppstoreOutlined, CheckOutlined } from '@ant-design/icons';
import { CATALOG_LAYOUTS, resolveCatalogLayout } from '../../../js/utils/catalogLayouts.js';
/** POS menu card & category layout selector (2 built-in presets). */
export const CatalogLayoutCard = ({ layout, onChange, onReset }) => {
    const current = resolveCatalogLayout(layout);
    return (<Card title={<Space>
        <AppstoreOutlined />
        <span>POS Card &amp; Category Layout</span>
        <Tag>{CATALOG_LAYOUTS.find((l) => l.id === current)?.name}</Tag>
      </Space>} extra={<Button size="small" onClick={onReset}>
        Reset Default
      </Button>}>
    <Typography.Text type="secondary" className="theme-intro">
      Choose one of the {CATALOG_LAYOUTS.length} built-in layouts for the billing screen cards and category strip:
    </Typography.Text>

    <Row gutter={[10, 10]} className="theme-preset-row">
      {CATALOG_LAYOUTS.map((option) => {
            const selected = current === option.id;
            return (<Col xs={24} sm={12} lg={8} key={option.id}>
            <button type="button" onClick={() => onChange(option.id)} className={`theme-preset-card ${selected ? 'theme-preset-card--active' : ''}`}>
              <div className="theme-preset-card__info">
                <div className={`catalog-layout-preview catalog-layout-preview--${option.id}`}>
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <div>
                  <div className="theme-preset-card__name">{option.name}</div>
                  <div className="theme-preset-card__sub">{option.subtitle}</div>
                </div>
              </div>
              {selected && <CheckOutlined className="theme-preset-card__check" />}
            </button>
          </Col>);
        })}
    </Row>
  </Card>);
};