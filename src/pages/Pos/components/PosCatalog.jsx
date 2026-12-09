import React, { memo } from 'react';
import { Input, Segmented } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { formatCurrency } from '../../../js/utils/billing.js';
import { getCategoryImage, getItemImage } from '../../../js/utils/images.js';
/** Left-hand POS catalog panel: search toolbar, category strip, and product tiles. */
export const PosCatalog = memo(({ searchRef, search, onSearchChange, dietFilter, onDietFilterChange, posCategories, categories, selectedCategory, onSelectCategory, filteredMenu, qtyByItemId, currencySymbol, onSelectItem, layout = 'classic', }) => (<div className={`pos-catalog pos-catalog--${layout}`}>
    <div className="pos-catalog__toolbar">
      <Input ref={searchRef} className="pos-catalog__search" prefix={<SearchOutlined className="pos-search-icon"/>} placeholder="Search item or category (F2 /)" allowClear value={search} onChange={(e) => onSearchChange(e.target.value)}/>
      <Segmented value={dietFilter} onChange={(v) => onDietFilterChange(v)} options={[
        { label: 'All', value: 'all' },
        { label: 'Veg', value: 'veg' },
        { label: 'Non-Veg', value: 'nonveg' },
    ]}/>
    </div>

    <div className="pos-catalog__categories">
      {posCategories.map((cat) => (<button key={cat} type="button" className={`cat-card ${selectedCategory === cat ? 'cat-card--active' : ''}`} onClick={() => onSelectCategory(cat)}>
          <img src={getCategoryImage(cat, categories)} alt={cat} className="cat-card__img" decoding="async"/>
          <span className="cat-card__name">{cat}</span>
        </button>))}
    </div>

    <div className="pos-catalog__grid-wrap">
      <div className="pos-catalog__grid">
        {filteredMenu.map((item) => {
        const inCartQty = qtyByItemId.get(item.id) ?? 0;
        const isOut = !item.available || Boolean(item.trackStock && (item.stockQty ?? 0) <= 0);
        const isLowStock = !isOut &&
            Boolean(item.trackStock && (item.stockQty ?? 0) <= (item.lowStockAlert ?? 5));
        return (<button key={item.id} type="button" disabled={isOut} className={`menu-tile ${inCartQty > 0 ? 'menu-tile--selected' : ''} ${isOut ? 'menu-tile--disabled' : ''}`} onClick={() => onSelectItem(item)}>
              <div className="menu-tile__media">
                <img src={getItemImage(item, categories)} alt={item.name} className="menu-tile__img" decoding="async"/>
                {isOut && <span className="menu-tile__out-overlay">OUT</span>}
              </div>

              {inCartQty > 0 && <span className="menu-tile__qty">{inCartQty}</span>}

              <div className="menu-tile__body">
                <div className="menu-tile__name">{item.name}</div>
                <div className="menu-tile__bottom">
                  <span className="menu-tile__price">
                    {formatCurrency(item.price, currencySymbol)}
                  </span>
                  <span className="menu-tile__sub">
                    {isLowStock ? `${item.stockQty} left` : item.veg ? 'Veg' : 'Non-Veg'}
                  </span>
                </div>
              </div>
            </button>);
    })}
      </div>
    </div>
  </div>));
