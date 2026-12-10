import React, { useMemo, useRef, useState } from 'react';
import { Button, Card, Form, Popconfirm, Space, Switch, Tabs, Tag, Tooltip, message, } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, CopyOutlined, DeleteOutlined, DownloadOutlined, EditOutlined, MinusOutlined, PlusOutlined, } from '@ant-design/icons';
import dayjs from 'dayjs';
import { usePos } from '../../context/PosContext.jsx';
import { createId, formatCurrency } from '../../js/utils/billing.js';
import { exportCsv } from '../../js/utils/csv.js';
import { compressImageFile, getItemImage } from '../../js/utils/images.js';
import { CategoriesMasterTab } from './components/CategoriesMasterTab.jsx';
import { CategoryFormModal } from './components/CategoryFormModal.jsx';
import { MenuStatsRow } from './components/MenuStatsRow.jsx';
import { ProductFormModal } from './components/ProductFormModal.jsx';
import { ProductsMasterTab } from './components/ProductsMasterTab.jsx';
function slugify(text) {
    return text
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}
export const MenuPage = () => {
    const { categories, menu, settings, addCategory, updateCategory, deleteCategory, toggleCategoryActive, moveCategoryOrder, addMenuItem, updateMenuItem, deleteMenuItem, bulkUpdateMenu, bulkDeleteMenu, adjustStock, } = usePos();
    const sym = settings.currencySymbol;
    const [activeMasterTab, setActiveMasterTab] = useState('products');
    const [search, setSearch] = useState('');
    const [catFilter, setCatFilter] = useState('All');
    const [dietFilter, setDietFilter] = useState('all');
    const [stockFilter, setStockFilter] = useState('all');
    const [selectedRowKeys, setSelectedRowKeys] = useState([]);
    const [bulkMoveCat, setBulkMoveCat] = useState(undefined);
    const [productModalOpen, setProductModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [productForm] = Form.useForm();
    const productImgInputRef = useRef(null);
    const [uploadingProductImg, setUploadingProductImg] = useState(false);
    const [catModalOpen, setCatModalOpen] = useState(false);
    const [editingCat, setEditingCat] = useState(null);
    const [catForm] = Form.useForm();
    const catImgInputRef = useRef(null);
    const [uploadingCatImg, setUploadingCatImg] = useState(false);
    const productCountByCategory = useMemo(() => {
        const map = new Map();
        for (const item of menu) {
            map.set(item.category, (map.get(item.category) ?? 0) + 1);
        }
        return map;
    }, [menu]);
    const masterStats = useMemo(() => {
        let activeCount = 0;
        let outCount = 0;
        let lowCount = 0;
        let marginSum = 0;
        let marginCount = 0;
        for (const item of menu) {
            const isOutByStock = Boolean(item.trackStock && (item.stockQty ?? 0) <= 0);
            if (item.available && !isOutByStock)
                activeCount += 1;
            if (!item.available || isOutByStock)
                outCount += 1;
            if (item.trackStock && (item.stockQty ?? 0) <= (item.lowStockAlert ?? 5)) {
                lowCount += 1;
            }
            if (item.price > 0 && item.costPrice !== undefined && item.costPrice >= 0) {
                marginSum += ((item.price - item.costPrice) / item.price) * 100;
                marginCount += 1;
            }
        }
        return {
            total: menu.length,
            activeCount,
            outCount,
            lowCount,
            avgMargin: marginCount > 0 ? Math.round(marginSum / marginCount) : 0,
        };
    }, [menu]);
    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        return menu.filter((m) => {
            if (catFilter !== 'All' && m.category !== catFilter)
                return false;
            if (dietFilter === 'veg' && !m.veg)
                return false;
            if (dietFilter === 'nonveg' && m.veg)
                return false;
            const isOut = !m.available || Boolean(m.trackStock && (m.stockQty ?? 0) <= 0);
            const isLow = Boolean(m.trackStock && (m.stockQty ?? 0) <= (m.lowStockAlert ?? 5));
            if (stockFilter === 'in' && isOut)
                return false;
            if (stockFilter === 'out' && !isOut)
                return false;
            if (stockFilter === 'low' && !isLow)
                return false;
            if (!q)
                return true;
            return (m.name.toLowerCase().includes(q) ||
                m.category.toLowerCase().includes(q));
        })
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    }, [menu, search, catFilter, dietFilter, stockFilter]);
    const categoryNames = useMemo(() => Array.from(new Set([...categories.map((c) => c.name), ...menu.map((m) => m.category)])), [categories, menu]);
    const openAddProduct = () => {
        setEditingProduct(null);
        productForm.resetFields();
        setProductModalOpen(true);
    };
    const openEditProduct = (item) => {
        setEditingProduct(item);
        productForm.setFieldsValue({
            ...item,
            image: item.image || '',
            trackStock: Boolean(item.trackStock),
            stockQty: item.stockQty ?? 0,
            lowStockAlert: item.lowStockAlert ?? 5,
        });
        setProductModalOpen(true);
    };
    const handleDeleteProduct = (item) => {
        deleteMenuItem(item.id);
        message.success('Product deleted');
    };
    const resetFilters = () => {
        setSearch('');
        setCatFilter('All');
        setDietFilter('all');
        setStockFilter('all');
    };
    const isProductFiltered = Boolean(search.trim()) || catFilter !== 'All' || dietFilter !== 'all' || stockFilter !== 'all';
    const handleDuplicateProduct = (item) => {
        addMenuItem({
            ...item,
            code: createId('item').toUpperCase(),
            name: `${item.name} (Copy)`,
            featured: false,
        });
        message.success(`Duplicated "${item.name}"`);
    };
    const handleSaveProduct = async () => {
        let values;
        try {
            values = await productForm.validateFields();
        }
        catch {
            message.warning('Please fill all required fields (Name, Category & Selling Price)');
            return;
        }
        const payload = {
            code: editingProduct?.code || createId('item').toUpperCase(),
            name: String(values.name).trim(),
            category: String(values.category).trim(),
            description: values.description ? String(values.description).trim() : undefined,
            price: Number(values.price),
            costPrice: values.costPrice !== undefined && values.costPrice !== null
                ? Number(values.costPrice)
                : undefined,
            taxRate: Number(values.taxRate ?? 0),
            hsnCode: values.hsnCode ? String(values.hsnCode).trim() : undefined,
            trackStock: Boolean(values.trackStock),
            stockQty: values.trackStock ? Number(values.stockQty ?? 0) : undefined,
            lowStockAlert: values.trackStock ? Number(values.lowStockAlert ?? 5) : undefined,
            image: values.image ? String(values.image).trim() : undefined,
            available: editingProduct?.available ?? true,
            veg: editingProduct?.veg ?? true,
            featured: editingProduct?.featured ?? false,
        };
        if (editingProduct) {
            updateMenuItem({ ...payload, id: editingProduct.id });
            message.success('Product updated');
        }
        else {
            addMenuItem(payload);
            message.success('Product added');
        }
        setProductModalOpen(false);
    };
    const handleProductImageUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        setUploadingProductImg(true);
        try {
            const dataUrl = await compressImageFile(file);
            productForm.setFieldValue('image', dataUrl);
            message.success('Product image loaded');
        }
        catch {
            message.error('Could not load image file');
        }
        finally {
            setUploadingProductImg(false);
            e.target.value = '';
        }
    };
    const handleExportProductsCsv = () => {
        const headers = [
            'Name',
            'Category',
            'SellingPrice',
            'CostPrice',
            'GST%',
            'Veg',
            'TrackStock',
            'StockQty',
            'Available',
        ];
        const rows = filteredProducts.map((m) => [
            m.name,
            m.category,
            m.price,
            m.costPrice ?? '',
            m.taxRate,
            m.veg ? 'Yes' : 'No',
            m.trackStock ? 'Yes' : 'No',
            m.trackStock ? m.stockQty ?? 0 : 'Unlimited',
            m.available ? 'Yes' : 'No',
        ]);
        exportCsv(`temptcafe-products-${dayjs().format('YYYY-MM-DD')}.csv`, headers, rows);
        message.success('Product Master CSV exported');
    };
    const openAddCategory = () => {
        setEditingCat(null);
        catForm.setFieldsValue({
            name: '',
            slug: '',
            description: '',
            image: './images/categories/snacks.png',
            active: true,
        });
        setCatModalOpen(true);
    };
    const openEditCategory = (cat) => {
        setEditingCat(cat);
        catForm.setFieldsValue(cat);
        setCatModalOpen(true);
    };
    const handleSaveCategory = async () => {
        const values = await catForm.validateFields();
        const name = String(values.name).trim();
        const dup = categories.find((c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== editingCat?.id);
        if (dup) {
            message.error(`Category "${name}" already exists`);
            return;
        }
        const slug = values.slug?.trim() ? slugify(String(values.slug)) : slugify(name);
        if (editingCat) {
            updateCategory({
                ...editingCat,
                name,
                slug,
                description: values.description ? String(values.description).trim() : undefined,
                image: values.image || './images/categories/all.png',
                active: Boolean(values.active),
            }, editingCat.name);
            message.success('Category updated');
        }
        else {
            addCategory({
                name,
                slug,
                description: values.description ? String(values.description).trim() : undefined,
                image: values.image || './images/categories/all.png',
                active: Boolean(values.active),
            });
            message.success('Category created');
        }
        setCatModalOpen(false);
    };
    const handleCatImageUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        setUploadingCatImg(true);
        try {
            const dataUrl = await compressImageFile(file, 200);
            catForm.setFieldValue('image', dataUrl);
            message.success('Category image loaded');
        }
        catch {
            message.error('Could not load image file');
        }
        finally {
            setUploadingCatImg(false);
            e.target.value = '';
        }
    };
    const productColumns = [
        {
            title: 'Product',
            dataIndex: 'name',
            key: 'name',
            render: (name, rec) => (<Space size={10}>
          <img src={getItemImage(rec)} alt={name} className="master-thumb"/>
          <div>
            <Space size={4}>
              <strong>{name}</strong>
            </Space>
            <div className="master-meta">
              {rec.veg ? 'Veg' : 'Non-Veg'}
            </div>
          </div>
        </Space>),
        },
        {
            title: 'Category',
            dataIndex: 'category',
            key: 'category',
            render: (c) => <Tag>{c}</Tag>,
        },
        {
            title: 'Price & Margin',
            key: 'pricing',
            align: 'right',
            render: (_, rec) => {
                const hasCost = rec.costPrice !== undefined && rec.costPrice >= 0 && rec.price > 0;
                const margin = hasCost
                    ? Math.round(((rec.price - (rec.costPrice ?? 0)) / rec.price) * 100)
                    : null;
                return (<div>
            <div className="master-price">{formatCurrency(rec.price, sym)}</div>
            {margin !== null && (<div className="master-meta">
                Cost {formatCurrency(rec.costPrice ?? 0, sym)} · {margin}%
              </div>)}
          </div>);
            },
        },
        {
            title: 'Stock',
            key: 'stock',
            render: (_, rec) => {
                if (!rec.trackStock) {
                    return <span className="master-meta">Made to order</span>;
                }
                const qty = rec.stockQty ?? 0;
                const isLow = qty <= (rec.lowStockAlert ?? 5);
                return (<Space size={4}>
            <Button size="small" icon={<MinusOutlined />} onClick={() => adjustStock(rec.id, -1)}/>
            <Tag className={`master-stock-tag ${qty <= 0 ? 'master-stock-tag--out' : isLow ? 'master-stock-tag--low' : ''}`}>
              {qty <= 0 ? 'OUT (0)' : `${qty} left`}
            </Tag>
            <Button size="small" icon={<PlusOutlined />} onClick={() => adjustStock(rec.id, 1)}/>
          </Space>);
            },
        },
        {
            title: 'Actions',
            key: 'actions',
            align: 'right',
            render: (_, rec) => (<Space size={4}>
          <Tooltip title="Edit">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEditProduct(rec)}/>
          </Tooltip>
          <Tooltip title="Duplicate">
            <Button size="small" icon={<CopyOutlined />} onClick={() => handleDuplicateProduct(rec)}/>
          </Tooltip>
          <Popconfirm title={`Delete "${rec.name}"?`} onConfirm={() => {
                    deleteMenuItem(rec.id);
                    message.success('Product deleted');
                }}>
            <Button size="small" icon={<DeleteOutlined />}/>
          </Popconfirm>
        </Space>),
        },
    ];
    const categoryColumns = [
        {
            title: 'Order',
            key: 'sortOrder',
            width: 100,
            render: (_, rec, index) => (<Space size={4}>
          <Tag className="master-order-tag">{rec.sortOrder}</Tag>
          <Button size="small" icon={<ArrowUpOutlined />} disabled={index === 0} onClick={() => moveCategoryOrder(rec.id, 'up')}/>
          <Button size="small" icon={<ArrowDownOutlined />} disabled={index === categories.length - 1} onClick={() => moveCategoryOrder(rec.id, 'down')}/>
        </Space>),
        },
        {
            title: 'Category',
            dataIndex: 'name',
            key: 'name',
            render: (name, rec) => (<Space size={10}>
          <img src={getItemImage(rec)} alt={name} className="master-thumb"/>
          <div>
            <strong>{name}</strong>
            <div className="master-meta">
              /{rec.slug}
              {rec.description ? ` · ${rec.description}` : ''}
            </div>
          </div>
        </Space>),
        },
        {
            title: 'Products',
            key: 'count',
            render: (_, rec) => <Tag>{productCountByCategory.get(rec.name) ?? 0} items</Tag>,
        },
        {
            title: 'Show in POS',
            dataIndex: 'active',
            key: 'active',
            render: (active, rec) => (<Switch size="small" checked={active} onChange={() => toggleCategoryActive(rec.id)}/>),
        },
        {
            title: 'Actions',
            key: 'actions',
            align: 'right',
            render: (_, rec) => {
                const linkedCount = productCountByCategory.get(rec.name) ?? 0;
                return (<Space size={4}>
            <Button size="small" icon={<EditOutlined />} onClick={() => openEditCategory(rec)}/>
            <Popconfirm title={linkedCount > 0
                        ? `${linkedCount} products use "${rec.name}". Move or delete them first.`
                        : `Delete category "${rec.name}"?`} okButtonProps={{ disabled: linkedCount > 0 }} onConfirm={() => {
                        if (linkedCount > 0)
                            return;
                        deleteCategory(rec.id);
                        message.success('Category deleted');
                    }}>
              <Button size="small" icon={<DeleteOutlined />}/>
            </Popconfirm>
          </Space>);
            },
        },
    ];
    return (<div className="page-scroll">
      <div className="orders">
        <div className="orders__head">
          <div>
            <h2 className="orders__title">
              {activeMasterTab === 'products' ? 'Product Master' : 'Category Master'}
            </h2>
            <p className="orders__sub">
              {activeMasterTab === 'products'
            ? `${menu.length} product${menu.length === 1 ? '' : 's'} in ${categories.length} categor${categories.length === 1 ? 'y' : 'ies'}`
            : `${categories.length} categor${categories.length === 1 ? 'y' : 'ies'} in this menu`}
            </p>
          </div>
          <Space wrap size={8}>
            {activeMasterTab === 'products' && (<Button icon={<DownloadOutlined />} onClick={handleExportProductsCsv}>
                Export CSV
              </Button>)}
            {activeMasterTab === 'products' ? (<Button type="primary" icon={<PlusOutlined />} onClick={openAddProduct}>
                Add Product
              </Button>) : (<Button type="primary" icon={<PlusOutlined />} onClick={openAddCategory}>
                Add Category
              </Button>)}
          </Space>
        </div>

        {activeMasterTab === 'products' && (<MenuStatsRow total={masterStats.total} activeCount={masterStats.activeCount} lowOrOutCount={masterStats.lowCount + masterStats.outCount} avgMargin={masterStats.avgMargin}/>)}

        <Card className="orders-card" variant="borderless">
        <Tabs activeKey={activeMasterTab} onChange={(k) => setActiveMasterTab(k)} items={[
            {
                key: 'products',
                label: `Products (${menu.length})`,
                children: (<ProductsMasterTab search={search} onSearchChange={setSearch} catFilter={catFilter} onCatFilterChange={setCatFilter} dietFilter={dietFilter} onDietFilterChange={setDietFilter} stockFilter={stockFilter} onStockFilterChange={setStockFilter} categoryNames={categoryNames} selectedRowKeys={selectedRowKeys} onSelectedRowKeysChange={setSelectedRowKeys} bulkMoveCat={bulkMoveCat} onBulkMoveCategory={(val) => {
                        bulkUpdateMenu(selectedRowKeys, { category: val });
                        setBulkMoveCat(undefined);
                        setSelectedRowKeys([]);
                        message.success(`Moved to ${val}`);
                    }} onBulkEnable={(available) => {
                        bulkUpdateMenu(selectedRowKeys, { available });
                        setSelectedRowKeys([]);
                        message.success(available ? 'Selected products enabled' : 'Selected products disabled');
                    }} onBulkDelete={() => {
                        bulkDeleteMenu(selectedRowKeys);
                        setSelectedRowKeys([]);
                        message.success('Selected products deleted');
                    }} columns={productColumns} filteredProducts={filteredProducts} total={menu.length} currencySymbol={sym} isFiltered={isProductFiltered} onResetFilters={resetFilters} onEditProduct={openEditProduct} onDeleteProduct={handleDeleteProduct}/>),
            },
            {
                key: 'categories',
                label: `Categories (${categories.length})`,
                children: (<CategoriesMasterTab categories={categories} columns={categoryColumns}/>),
            },
        ]}/>
        </Card>
      </div>

      <ProductFormModal open={productModalOpen} editingProduct={editingProduct} form={productForm} currencySymbol={sym} categoryNames={categoryNames} uploadingImage={uploadingProductImg} imageInputRef={productImgInputRef} onImageUpload={handleProductImageUpload} onCancel={() => setProductModalOpen(false)} onSave={handleSaveProduct}/>

      <CategoryFormModal open={catModalOpen} editingCategory={editingCat} form={catForm} uploadingImage={uploadingCatImg} imageInputRef={catImgInputRef} onImageUpload={handleCatImageUpload} onSlugify={slugify} onCancel={() => setCatModalOpen(false)} onSave={handleSaveCategory}/>
    </div>);
};
