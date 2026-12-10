import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Drawer, Modal, Space, message } from 'antd';
import { ShoppingCartOutlined } from '@ant-design/icons';
import { usePos } from '../../context/PosContext.jsx';
import { calculateBillTotals, formatCurrency, roundMoney, shortBillNo } from '../../js/utils/billing.js';
import { KotPrintModal } from '../../components/modals/KotPrintModal.jsx';
import { ReceiptModal } from '../../components/modals/ReceiptModal.jsx';
import { HeldOrdersDrawer } from './components/HeldOrdersDrawer.jsx';
import { KotRecallDrawer } from './components/KotRecallDrawer.jsx';
import { PosCartPanel } from './components/PosCartPanel.jsx';
import { PosCatalog } from './components/PosCatalog.jsx';
import { resolveCatalogLayout } from '../../js/utils/catalogLayouts.js';
import { useBackClose } from '../../js/utils/backClose.js';
import '../../styles/pos.scss';
export const PosPage = () => {
    const { settings, categories, menu, heldOrders, kotTickets, sendKot, linkKotBill, completeOrder, holdOrder, removeHeldOrder, } = usePos();
    const searchRef = useRef(null);
    const [search, setSearch] = useState('');
    const deferredSearch = useDeferredValue(search);
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [dietFilter, setDietFilter] = useState('all');
    const [cart, setCart] = useState([]);
    const [orderType, setOrderType] = useState('dine-in');
    const [tableNo, setTableNo] = useState('');
    const [showCustomer, setShowCustomer] = useState(false);
    const [customerName, setCustomerName] = useState('');
    const [customerPhone, setCustomerPhone] = useState('');
    const [showDiscount, setShowDiscount] = useState(false);
    const [discountType, setDiscountType] = useState('percent');
    const [discountValue, setDiscountValue] = useState(0);
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [showCashCalc, setShowCashCalc] = useState(false);
    const [cashReceived, setCashReceived] = useState(undefined);
    const [paymentSplit, setPaymentSplit] = useState({ cash: 0, upi: 0, card: 0 });
    const [editingNoteKey, setEditingNoteKey] = useState(null);
    const [mobileCartOpen, setMobileCartOpen] = useState(false);
    const [heldDrawerOpen, setHeldDrawerOpen] = useState(false);
    const [kotDrawerOpen, setKotDrawerOpen] = useState(false);
    const [kotTableModalOpen, setKotTableModalOpen] = useState(false);
    const [activeKot, setActiveKot] = useState(null);
    const [receiptOrder, setReceiptOrder] = useState(null);
    const [kotTicketPreview, setKotTicketPreview] = useState(null);
    const sym = settings.currencySymbol;
    // Back button closes the open bill drawer or table picker first.
    useBackClose(mobileCartOpen, () => setMobileCartOpen(false));
    useBackClose(kotTableModalOpen, () => setKotTableModalOpen(false));
    useEffect(() => {
        const onKeyDown = (e) => {
            const target = e.target;
            const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
            if (e.key === 'F2' || (e.key === '/' && !inInput)) {
                e.preventDefault();
                searchRef.current?.focus();
            }
            else if (e.key === 'Escape' && document.activeElement === searchRef.current?.input) {
                setSearch('');
                searchRef.current?.blur();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);
    const activeCategoryNames = useMemo(() => {
        const activeSet = new Set(categories.filter((c) => c.active).map((c) => c.name));
        for (const item of menu) {
            if (!categories.some((c) => c.name === item.category)) {
                activeSet.add(item.category);
            }
        }
        return activeSet;
    }, [categories, menu]);
    const posCategories = useMemo(() => {
        const orderedActive = categories
            .filter((c) => c.active)
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((c) => c.name);
        const extra = Array.from(new Set(menu.map((m) => m.category).filter((name) => !categories.some((c) => c.name === name))));
        return ['All', ...orderedActive, ...extra];
    }, [categories, menu]);
    const filteredMenu = useMemo(() => {
        const q = deferredSearch.trim().toLowerCase();
        return menu.filter((item) => {
            if (!activeCategoryNames.has(item.category))
                return false;
            if (dietFilter === 'veg' && !item.veg)
                return false;
            if (dietFilter === 'nonveg' && item.veg)
                return false;
            if (selectedCategory !== 'All' && item.category !== selectedCategory)
                return false;
            if (!q)
                return true;
            return (item.name.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q));
        })
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
    }, [menu, activeCategoryNames, deferredSearch, selectedCategory, dietFilter]);
    const qtyByItemId = useMemo(() => {
        const map = new Map();
        for (const c of cart) {
            map.set(c.menuItemId, (map.get(c.menuItemId) ?? 0) + c.qty);
        }
        return map;
    }, [cart]);
    const totals = useMemo(() => calculateBillTotals(cart, discountType, discountValue, settings.enableTax), [cart, discountType, discountValue, settings.enableTax]);
    const totalItemCount = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart]);
    // Latest cart map behind a ref, so the tile click handler keeps one identity.
    // A new handler on every cart change made the whole catalog re-render on each tap.
    const qtyRef = useRef(qtyByItemId);
    qtyRef.current = qtyByItemId;
    const pushToCart = useCallback((item) => {
        if (item.trackStock) {
            const currentlyInCart = qtyRef.current.get(item.id) ?? 0;
            const availableStock = item.stockQty ?? 0;
            if (currentlyInCart + 1 > availableStock) {
                message.warning(`Only ${availableStock} left in stock for ${item.name}`);
                return;
            }
        }
        const unitPrice = roundMoney(item.price);
        const lineKey = item.id;
        setCart((prev) => {
            const idx = prev.findIndex((c) => (c.lineKey ?? c.menuItemId) === lineKey);
            if (idx >= 0) {
                return prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + 1 } : c));
            }
            return [
                ...prev,
                {
                    lineKey,
                    menuItemId: item.id,
                    code: item.code,
                    name: item.name,
                    price: unitPrice,
                    taxRate: item.taxRate,
                    qty: 1,
                },
            ];
        });
    }, []);
    const handleTileClick = useCallback((item) => {
        const isOut = !item.available || Boolean(item.trackStock && (item.stockQty ?? 0) <= 0);
        if (isOut)
            return;
        pushToCart(item);
    }, [pushToCart]);
    const updateCartQty = (lineKey, delta) => {
        if (delta > 0) {
            const line = cart.find((c) => (c.lineKey ?? c.menuItemId) === lineKey);
            if (line) {
                const prod = menu.find((m) => m.id === line.menuItemId);
                if (prod?.trackStock) {
                    const inCart = qtyByItemId.get(prod.id) ?? 0;
                    if (inCart + delta > (prod.stockQty ?? 0)) {
                        message.warning(`Only ${prod.stockQty ?? 0} in stock for ${prod.name}`);
                        return;
                    }
                }
            }
        }
        setCart((prev) => prev
            .map((c) => (c.lineKey ?? c.menuItemId) === lineKey ? { ...c, qty: c.qty + delta } : c)
            .filter((c) => c.qty > 0));
    };
    const updateCartNote = (lineKey, note) => {
        setCart((prev) => prev.map((c) => (c.lineKey ?? c.menuItemId) === lineKey ? { ...c, note: note || undefined } : c));
    };
    const resetCurrentCart = () => {
        setCart([]);
        setTableNo('');
        setCustomerName('');
        setCustomerPhone('');
        setShowCustomer(false);
        setShowDiscount(false);
        setDiscountValue(0);
        setShowCashCalc(false);
        setCashReceived(undefined);
        setPaymentSplit({ cash: 0, upi: 0, card: 0 });
        setPaymentMethod('cash');
        setEditingNoteKey(null);
        setActiveKot(null);
    };
    const menuById = useMemo(() => new Map(menu.map((m) => [m.id, m])), [menu]);
    const unpaidKots = useMemo(() => kotTickets.filter((k) => k && k.status !== 'cancelled' && !k.billNo), [kotTickets]);
    const handleSendKot = (overrideTableNo) => {
        if (cart.length === 0) {
            message.warning('Add items before sending KOT');
            return;
        }
        const chosenTable = overrideTableNo !== undefined ? overrideTableNo : tableNo;
        const ticket = sendKot({
            items: cart,
            orderType,
            tableNo: chosenTable,
            customerName,
        });
        resetCurrentCart();
        setMobileCartOpen(false);
        setKotTicketPreview(ticket);
        message.success(`${ticket.kotNo} sent to Kitchen — recall from KOTs when ready to pay`);
    };
    const handleOpenKotTableModal = () => {
        if (cart.length === 0) {
            message.warning('Add items before sending KOT');
            return;
        }
        setKotTableModalOpen(true);
    };
    const handleConfirmKotTable = (tno) => {
        handleSendKot(String(tno));
        setKotTableModalOpen(false);
        setMobileCartOpen(false);
    };
    const handleHoldOrder = () => {
        if (cart.length === 0) {
            message.warning('Cart is empty');
            return;
        }
        const label = orderType === 'dine-in' && tableNo.trim()
            ? `Table ${tableNo.trim()}`
            : customerName.trim() || `${orderType.toUpperCase()} (${totalItemCount} items)`;
        holdOrder({
            label,
            orderType,
            tableNo: tableNo.trim() || undefined,
            customerName: customerName.trim() || undefined,
            customerPhone: customerPhone.trim() || undefined,
            items: cart,
            discountType,
            discountValue,
        });
        const kotToLink = activeKot?.id;
        resetCurrentCart();
        if (kotToLink) {
            linkKotBill(kotToLink, saved.billNo);
        }
        setMobileCartOpen(false);
        message.success(`Held "${label}"`);
    };
    const handleRecallHeld = (held) => {
        if (cart.length > 0) {
            message.warning('Clear or hold the current cart before recalling another order');
            return;
        }
        setCart(held.items.map((item) => ({
            ...item,
            lineKey: item.lineKey ?? item.menuItemId,
        })));
        setOrderType(held.orderType);
        setTableNo(held.tableNo ?? '');
        setCustomerName(held.customerName ?? '');
        setCustomerPhone(held.customerPhone ?? '');
        setShowCustomer(Boolean(held.customerName || held.customerPhone));
        setDiscountType(held.discountType);
        setDiscountValue(held.discountValue);
        setShowDiscount(held.discountValue > 0);
        setActiveKot(null);
        removeHeldOrder(held.id);
        setHeldDrawerOpen(false);
        message.success(`Recalled "${held.label}"`);
    };
    const handleRecallKot = (ticket) => {
        if (cart.length > 0) {
            message.warning('Clear or hold the current cart before recalling a KOT');
            return;
        }
        const recalledItems = (ticket.items || []).map((line) => {
            const prod = menuById.get(line.menuItemId);
            return {
                lineKey: line.lineKey ?? line.menuItemId,
                menuItemId: line.menuItemId,
                code: line.code || prod?.code || 'ITEM',
                name: line.name || prod?.name || 'Item',
                price: prod?.price ?? 0,
                taxRate: prod?.taxRate ?? settings.defaultTaxRate ?? 5,
                qty: line.qty || 1,
                note: line.note,
            };
        });
        setCart(recalledItems);
        setOrderType(ticket.orderType || 'dine-in');
        setTableNo(ticket.tableNo ?? '');
        setCustomerName(ticket.customerName ?? '');
        setCustomerPhone('');
        setShowCustomer(Boolean(ticket.customerName));
        setShowDiscount(false);
        setDiscountValue(0);
        setActiveKot({ id: ticket.id, kotNo: ticket.kotNo });
        setKotDrawerOpen(false);
        message.success(`Recalled ${ticket.kotNo} for billing`);
    };
    const handleCheckout = () => {
        if (cart.length === 0) {
            message.warning('Add at least one item to bill');
            return;
        }
        if (paymentMethod === 'cash' && cashReceived !== undefined && cashReceived < totals.total) {
            message.error(`Cash received (${formatCurrency(cashReceived, sym)}) is less than bill total`);
            return;
        }
        if (paymentMethod === 'split') {
            const splitSum = roundMoney(paymentSplit.cash + paymentSplit.upi + paymentSplit.card);
            if (Math.abs(splitSum - totals.total) > 0.01) {
                message.error(`Split sum (${formatCurrency(splitSum, sym)}) must equal Total (${formatCurrency(totals.total, sym)})`);
                return;
            }
        }
        const saved = completeOrder({
            items: cart,
            orderType,
            tableNo,
            customerName,
            customerPhone,
            discountType,
            discountValue,
            paymentMethod,
            paymentSplit,
            cashReceived,
        });
        const kotToLink = activeKot?.id;
        resetCurrentCart();
        if (kotToLink) {
            linkKotBill(kotToLink, saved.billNo);
        }
        setMobileCartOpen(false);
        setReceiptOrder(saved);
        message.success(`Bill ${shortBillNo(saved.billNo)} completed!`);
    };
    const changeDue = paymentMethod === 'cash' && cashReceived !== undefined
        ? Math.max(0, roundMoney(cashReceived - totals.total))
        : 0;
    const cartPanelProps = {
        cart,
        totalItemCount,
        heldCount: heldOrders.length,
        unpaidKotCount: unpaidKots.length,
        activeKotNo: activeKot?.kotNo || '',
        orderType,
        onOrderTypeChange: setOrderType,
        tableNo,
        onTableNoChange: setTableNo,
        showCustomer,
        onToggleCustomer: () => setShowCustomer((s) => !s),
        customerName,
        onCustomerNameChange: setCustomerName,
        customerPhone,
        onCustomerPhoneChange: setCustomerPhone,
        editingNoteKey,
        onToggleNoteEdit: (key) => setEditingNoteKey((cur) => (cur === key ? null : key)),
        onCloseNoteEdit: () => setEditingNoteKey(null),
        onUpdateQty: updateCartQty,
        onUpdateNote: updateCartNote,
        onClearCart: resetCurrentCart,
        onHoldOrder: handleHoldOrder,
        onOpenHeldDrawer: () => setHeldDrawerOpen(true),
        onOpenKotDrawer: () => setKotDrawerOpen(true),
        showDiscount,
        onToggleDiscount: () => {
            if (showDiscount) {
                setDiscountValue(0);
                setShowDiscount(false);
            }
            else {
                setShowDiscount(true);
            }
        },
        discountType,
        onDiscountTypeChange: (type) => {
            setDiscountType(type);
            setDiscountValue(0);
        },
        discountValue,
        onDiscountValueChange: setDiscountValue,
        enableTax: settings.enableTax,
        totals,
        currencySymbol: sym,
        paymentMethod,
        onPaymentMethodChange: setPaymentMethod,
        showCashCalc,
        onOpenCashCalc: () => setShowCashCalc(true),
        cashReceived,
        onCashReceivedChange: setCashReceived,
        changeDue,
        paymentSplit,
        onPaymentSplitChange: (patch) => setPaymentSplit((prev) => ({ ...prev, ...patch })),
        onSendKot: handleOpenKotTableModal,
        onCheckout: handleCheckout,
    };
    return (<div className="pos-layout">
      <PosCatalog searchRef={searchRef} search={search} onSearchChange={setSearch} dietFilter={dietFilter} onDietFilterChange={setDietFilter} posCategories={posCategories} categories={categories} selectedCategory={selectedCategory} onSelectCategory={setSelectedCategory} filteredMenu={filteredMenu} qtyByItemId={qtyByItemId} currencySymbol={sym} onSelectItem={handleTileClick} layout={resolveCatalogLayout(settings.catalogLayout)}/>

      <div className="pos-cart--desktop">
        <PosCartPanel {...cartPanelProps}/>
      </div>

      <div className="mobile-cart-bar">
        <div>
          <div className="pos-mobile-count">{totalItemCount} items in bill</div>
          <div className="pos-mobile-total">{formatCurrency(totals.total, sym)}</div>
        </div>
        <Space>
          <Badge count={heldOrders.length} size="small" color="var(--accent)" classNames={{ indicator: 'pos-cart-badge' }}>
            <Button onClick={() => setHeldDrawerOpen(true)}>Hold</Button>
          </Badge>
          <Button type="primary" icon={<ShoppingCartOutlined />} onClick={() => setMobileCartOpen(true)}>
            View Bill
          </Button>
        </Space>
      </div>

      <Drawer open={mobileCartOpen} onClose={() => setMobileCartOpen(false)} title="Current Bill" placement="bottom" height="88vh" classNames={{ body: 'pos-cart-drawer-body' }}>
        <PosCartPanel {...cartPanelProps}/>
      </Drawer>

      <HeldOrdersDrawer open={heldDrawerOpen} heldOrders={heldOrders} enableTax={settings.enableTax} currencySymbol={sym} onClose={() => setHeldDrawerOpen(false)} onRecall={handleRecallHeld} onDiscard={removeHeldOrder}/>

      <KotRecallDrawer open={kotDrawerOpen} tickets={unpaidKots} menuById={menuById} enableTax={settings.enableTax} currencySymbol={sym} onClose={() => setKotDrawerOpen(false)} onRecall={handleRecallKot}/>

      <ReceiptModal order={receiptOrder} settings={settings} onClose={() => setReceiptOrder(null)}/>

      <KotPrintModal ticket={kotTicketPreview} settings={settings} onClose={() => setKotTicketPreview(null)}/>

      <Modal open={kotTableModalOpen} title="Select Table for KOT" onCancel={() => setKotTableModalOpen(false)} footer={null} width={360}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {[1, 2, 3, 4, 5, 6, 7].map((t) => (
            <Button key={t} type="primary" onClick={() => handleConfirmKotTable(t)} style={{ height: 56, fontSize: 18, fontWeight: 700 }}>
              {t}
            </Button>
          ))}
        </div>
        <div style={{ marginTop: 12, textAlign: 'center' }}>
          <Button type="link" onClick={() => { handleSendKot(''); setKotTableModalOpen(false); setMobileCartOpen(false); }}>
            Send without table
          </Button>
        </div>
      </Modal>
    </div>);
};
