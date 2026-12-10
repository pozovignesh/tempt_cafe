import React from 'react';
import { Button, Empty, Input, Popconfirm, Select, Space, Table, Tag } from 'antd';
import { DeleteOutlined, EditOutlined, SearchOutlined } from '@ant-design/icons';
import { formatCurrency } from '../../../js/utils/billing.js';
import { getItemImage } from '../../../js/utils/images.js';

/** Products Master tab: filter bar, bulk actions, table and phone cards. */
export const ProductsMasterTab = ({ search, onSearchChange, catFilter, onCatFilterChange, dietFilter, onDietFilterChange, stockFilter, onStockFilterChange, categoryNames, selectedRowKeys, onSelectedRowKeysChange, bulkMoveCat, onBulkMoveCategory, onBulkEnable, onBulkDelete, columns, filteredProducts, total, currencySymbol, isFiltered, onResetFilters, onEditProduct, onDeleteProduct, }) => {
    const isOut = (rec) => !rec.available || Boolean(rec.trackStock && (rec.stockQty ?? 0) <= 0);
    return (<>
    <div className="filter-bar">
      <Input prefix={<SearchOutlined />} placeholder="Search product name or category..." allowClear value={search} onChange={(e) => onSearchChange(e.target.value)} className="filter-bar__search"/>
      <Select value={catFilter} onChange={onCatFilterChange} className="filter-bar__select" options={['All', ...categoryNames].map((c) => ({ label: c, value: c }))}/>
      <Select value={dietFilter} onChange={onDietFilterChange} className="filter-bar__select" options={[
        { label: 'All Diet', value: 'all' },
        { label: 'Veg', value: 'veg' },
        { label: 'Non-Veg', value: 'nonveg' },
    ]}/>
      <Select value={stockFilter} onChange={onStockFilterChange} className="filter-bar__select" options={[
        { label: 'All Stock', value: 'all' },
        { label: 'In Stock', value: 'in' },
        { label: 'Low Stock', value: 'low' },
        { label: 'Out of Stock', value: 'out' },
    ]}/>
    </div>

    {isFiltered && (<div className="orders__count">
        <span>Showing {filteredProducts.length} of {total} products</span>
        <Button size="small" type="link" onClick={onResetFilters}>
          Reset
        </Button>
      </div>)}

    {selectedRowKeys.length > 0 && (<div className="master-bulk-bar">
        <strong>{selectedRowKeys.length} selected</strong>
        <Space wrap size={6}>
          <Button size="small" onClick={() => onBulkEnable(true)}>
            Enable
          </Button>
          <Button size="small" onClick={() => onBulkEnable(false)}>
            Disable
          </Button>
          <Select size="small" placeholder="Move category..." value={bulkMoveCat} className="master-bulk-select" onChange={onBulkMoveCategory} options={categoryNames.map((c) => ({ label: c, value: c }))}/>
          <Popconfirm title={`Delete ${selectedRowKeys.length} selected products?`} onConfirm={onBulkDelete}>
            <Button size="small" danger>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      </div>)}

    <div className="orders__table">
      <Table rowKey="id" rowSelection={{
            selectedRowKeys,
            onChange: onSelectedRowKeysChange,
        }} columns={columns} dataSource={filteredProducts} pagination={{ pageSize: 10, showSizeChanger: false }} scroll={{ x: 760 }} size="small" locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No products match this filter"/> }}/>
    </div>

    <div className="orders__list">
      {filteredProducts.length === 0 && (<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No products match this filter" className="orders__empty"/>)}
      {filteredProducts.map((rec) => {
            const out = isOut(rec);
            const low = Boolean(rec.trackStock && !out && (rec.stockQty ?? 0) <= (rec.lowStockAlert ?? 5));
            return (<div className="orders-item" key={rec.id}>
            <div className="orders-item__top">
              <div className="master-item__id">
                <img src={getItemImage(rec)} alt={rec.name} className="master-thumb"/>
                <div>
                  <strong className="orders-item__bill">{rec.name}</strong>
                  <div className="orders-item__time">{rec.category}</div>
                </div>
              </div>
              <span className={`orders-badge ${out ? 'orders-badge--void' : 'orders-badge--paid'}`}>
                {out ? 'OUT' : 'ACTIVE'}
              </span>
            </div>
            <div className="orders-item__tags">
              <Tag className="orders-tag">{rec.veg ? 'VEG' : 'NON-VEG'}</Tag>
              {rec.trackStock && (<Tag className="orders-tag">
                  {out ? 'Out of stock' : `${rec.stockQty ?? 0} left`}
                </Tag>)}
              {low && <Tag className="orders-tag">LOW</Tag>}
            </div>
            <div className="orders-item__foot">
              <span className="orders-item__items">
                {rec.trackStock ? 'Stock tracked' : 'Made to order'}
                {rec.costPrice !== undefined && rec.price > 0
                    ? ` · Cost ${formatCurrency(rec.costPrice, currencySymbol)}`
                    : ''}
              </span>
              <span className="orders-total">{formatCurrency(rec.price, currencySymbol)}</span>
            </div>
            <div className="orders-item__actions">
              <Button size="small" icon={<EditOutlined />} onClick={() => onEditProduct(rec)}>
                Edit
              </Button>
              <Popconfirm title={`Delete "${rec.name}"?`} onConfirm={() => onDeleteProduct(rec)}>
                <Button size="small" danger icon={<DeleteOutlined />}>
                  Delete
                </Button>
              </Popconfirm>
            </div>
          </div>);
        })}
    </div>
  </>);
};
