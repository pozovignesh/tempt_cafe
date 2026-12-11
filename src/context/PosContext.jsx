import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, } from 'react';
import { posApi, kotEventsUrl, getStoredAuthToken } from '../js/services/api.js';
import { posStorage } from '../js/services/storage.js';
import { KotRealtimeClient, playKotChime, playKotChimeKitchen, } from '../js/services/kotRealtime.js';
import { getSyncStatus, queueKot, queueOrder, setKotListProvider, startSync, subscribeSync, } from '../js/services/syncEngine.js';
import { calculateBillTotals, createId, generateBillNo, generateKotNo, roundMoney, } from '../js/utils/billing.js';
import { useAuth } from './AuthContext.jsx';
const PosContext = createContext(null);
export const PosProvider = ({ children }) => {
    const { user } = useAuth();
    const [settings, setSettings] = useState(() => ({ ...posStorage.loadSettings(), enableTax: false }));
    const [categories, setCategories] = useState(() => posStorage.loadCategories());
    const [menu, setMenu] = useState(() => posStorage.loadMenu());
    const [orders, setOrders] = useState(() => posStorage.loadOrders());
    const [heldOrders, setHeldOrders] = useState(() => posStorage.loadHeldOrders());
    const [kotTickets, setKotTickets] = useState(() => posStorage.loadKots());
    const [lastKotNotice, setLastKotNotice] = useState(null);
    const [role, setRole] = useState(() => user?.role || 'cashier');
    const [dbStatus, setDbStatus] = useState('syncing');
    const [syncStatus, setSyncStatus] = useState(() => getSyncStatus());
    const [kotConnectionState, setKotConnectionState] = useState('local-paired');
    const [kotConnectionDetail, setKotConnectionDetail] = useState('');
    const kotTicketsRef = useRef(kotTickets);
    kotTicketsRef.current = kotTickets;
    const prevKotSnapshotRef = useRef(new Map(kotTickets.map((k) => [k.id, k.status])));
    const soundEnabledRef = useRef(settings.kotSoundEnabled ?? true);
    soundEnabledRef.current = settings.kotSoundEnabled ?? true;
    // Merge cloud tickets into the local list by id (newest updatedAt wins).
    // Devices never wipe each other's tickets: a ticket only seen locally
    // (e.g. sent while offline) stays on screen until the cloud confirms it.
    const mergeKotTickets = useCallback((incoming) => {
        if (!Array.isArray(incoming))
            return [];
        const byId = new Map();
        for (const t of kotTicketsRef.current) {
            if (t && typeof t.id === 'string')
                byId.set(t.id, t);
        }
        for (const t of incoming) {
            if (!t || typeof t !== 'object' || typeof t.id !== 'string')
                continue;
            const current = byId.get(t.id);
            if (!current) {
                byId.set(t.id, t);
            }
            else {
                const incomingTime = Date.parse(t.updatedAt || t.createdAt || 0) || 0;
                const currentTime = Date.parse(current.updatedAt || current.createdAt || 0) || 0;
                if (incomingTime >= currentTime)
                    byId.set(t.id, t);
            }
        }
        return [...byId.values()].sort((a, b) => (Date.parse(b.createdAt || 0) || 0) - (Date.parse(a.createdAt || 0) || 0));
    }, []);
    // Old hosted builds have no single-ticket endpoint; they get the whole list.
    useEffect(() => {
        setKotListProvider(() => kotTicketsRef.current);
        return () => setKotListProvider(null);
    }, []);
    const syncDb = useCallback((collection, data, params) => {
        void posApi.saveCollection(collection, data, params)
            .then(() => setDbStatus('connected'))
            .catch(() => setDbStatus('offline'));
    }, []);
    const refreshFromDb = useCallback(async () => {
        setDbStatus('syncing');
        try {
            const data = await posApi.bootstrap();
            if (!data)
                return false;
            if (data.settings) {
                const normalized = { ...data.settings, enableTax: false };
                posStorage.saveSettings(normalized);
                setSettings({ ...posStorage.loadSettings(), enableTax: false });
            }
            if (Array.isArray(data.categories)) {
                posStorage.saveCategories(data.categories);
                setCategories(posStorage.loadCategories());
            }
            if (Array.isArray(data.menu)) {
                posStorage.saveMenu(data.menu);
                setMenu(posStorage.loadMenu());
            }
            if (Array.isArray(data.orders)) {
                posStorage.saveOrders(data.orders);
                setOrders(posStorage.loadOrders());
            }
            if (Array.isArray(data.heldOrders)) {
                posStorage.saveHeldOrders(data.heldOrders);
                setHeldOrders(posStorage.loadHeldOrders());
            }
            if (Array.isArray(data.kotTickets)) {
                const merged = mergeKotTickets(data.kotTickets);
                posStorage.saveKots(merged);
                kotTicketsRef.current = merged;
                prevKotSnapshotRef.current = new Map(merged.map((k) => [k.id, k.status]));
                setKotTickets(merged);
            }
            setDbStatus('connected');
            return true;
        }
        catch {
            setDbStatus('offline');
            return false;
        }
    }, [mergeKotTickets]);
    useEffect(() => {
        if (!user)
            return;
        setRole(user.role);
        void refreshFromDb();
    }, [user, refreshFromDb]);
    // Offline bill queue: retry background sync and expose its status to the UI
    useEffect(() => {
        startSync();
        return subscribeSync(setSyncStatus);
    }, []);
    const applyKotSync = useCallback((tickets) => {
        if (!Array.isArray(tickets))
            return;
        const merged = mergeKotTickets(tickets);
                const prev = prevKotSnapshotRef.current;
                const soundOn = soundEnabledRef.current;
                let newPending = false;
                let newReady = false;
                for (const t of merged) {
                    const oldStatus = prev.get(t.id);
                    if (oldStatus === undefined) {
                        if (t.status === 'pending') newPending = true;
                    } else if (oldStatus !== t.status && t.status === 'ready') {
                        newReady = true;
                    }
                }
                prevKotSnapshotRef.current = new Map(merged.map((t) => [t.id, t.status]));
                kotTicketsRef.current = merged;
                posStorage.saveKots(merged);
                setKotTickets(merged);
                if (soundOn) {
                    if (newPending) playKotChimeKitchen();
                    if (newReady) playKotChime();
                }
    }, [mergeKotTickets]);
    const realtimeRef = useRef(null);
    // Sync cross-tab localStorage writes automatically when paired on same terminal
    useEffect(() => {
        const onStorage = (e) => {
            if (e.key === 'temptcafe_pos_kot_v1' && e.newValue) {
                try {
                    const parsed = JSON.parse(e.newValue);
                    if (Array.isArray(parsed)) {
                        const clean = mergeKotTickets(parsed);
                        kotTicketsRef.current = clean;
                        prevKotSnapshotRef.current = new Map(clean.map((k) => [k.id, k.status]));
                        setKotTickets(clean);
                    }
                }
                catch {
                    // Ignore malformed external write
                }
            }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [mergeKotTickets]);
    // Initialize SignalR / BroadcastChannel KOT pairing client
    useEffect(() => {
        const client = new KotRealtimeClient({
            onStateChange: (state, detail) => {
                setKotConnectionState(state);
                setKotConnectionDetail(detail ?? '');
            },
            onKotReceived: (incoming) => {
                if (!incoming || typeof incoming !== 'object' || !incoming.id)
                    return;
                setKotTickets((prev) => {
                    if (prev.some((k) => k && k.id === incoming.id))
                        return prev;
                    const next = [incoming, ...prev];
                    kotTicketsRef.current = next;
                    prevKotSnapshotRef.current = new Map(next.map((k) => [k.id, k.status]));
                    posStorage.saveKots(next);
                    return next;
                });
                if (soundEnabledRef.current) {
                    playKotChimeKitchen();
                }
                setLastKotNotice({
                    id: createId('notice'),
                    type: 'info',
                    text: `New ${incoming.kotNo} received (${incoming.orderType.toUpperCase()})`,
                });
            },
            onKotStatusReceived: (payload) => {
                if (!payload || !payload.id)
                    return;
                const matched = kotTicketsRef.current.find((k) => k && k.id === payload.id);
                setKotTickets((prev) => {
                    const next = prev.map((k) => k && k.id === payload.id
                        ? {
                            ...k,
                            status: payload.status,
                            cancelReason: payload.cancelReason ?? k.cancelReason,
                            updatedAt: payload.updatedAt,
                        }
                        : k);
                    kotTicketsRef.current = next;
                    prevKotSnapshotRef.current = new Map(next.map((k) => [k.id, k.status]));
                    posStorage.saveKots(next);
                    return next;
                });
                if (payload.status === 'ready' && matched) {
                    if (soundEnabledRef.current)
                        playKotChime();
                    setLastKotNotice({
                        id: createId('notice'),
                        type: 'success',
                        text: `${matched.kotNo} is READY in Kitchen!`,
                    });
                }
            },
            onKotSyncReceived: (tickets) => {
                applyKotSync(tickets);
            },
        });
        realtimeRef.current = client;
        void client.connect(settings.signalRHubUrl ?? '', settings.kotPairingCode ?? 'TC-KITCHEN-01');
        return () => {
            void client.disconnect();
            realtimeRef.current = null;
        };
    }, [settings.signalRHubUrl, settings.kotPairingCode]);
    // KOT real-time sync: SSE push with auto-reconnect + adaptive polling fallback
    // (reconnects when the phone wakes up or the network changes, so tickets are never late)
    useEffect(() => {
        const pair = (settings.kotPairingCode || 'TC-KITCHEN-01').trim().toUpperCase();
        let stopped = false;
        // Old server without the light endpoint: poll slower, the payload is big.
        let legacyPoll = false;
        let es = null;
        let pollTimer = 0;
        let reconnectTimer = 0;
        let retryDelay = 1500;
        let connected = false;

        const syncKot = async () => {
            try {
                const data = await posApi.kotTickets();
                if (!data || !Array.isArray(data.tickets))
                    return;
                legacyPoll = Boolean(data.legacy);
                applyKotSync(data.tickets);
            }
            catch {
                // Offline: keep the local tickets and retry on the next tick
            }
        };

        const schedulePoll = () => {
            window.clearTimeout(pollTimer);
            pollTimer = window.setTimeout(async () => {
                if (stopped)
                    return;
                if (!document.hidden)
                    await syncKot();
                schedulePoll();
            }, legacyPoll ? 15000 : connected ? 8000 : 4000);
        };

        const connect = () => {
            if (stopped)
                return;
            const token = getStoredAuthToken();
            if (!token)
                return;
            try {
                es = new EventSource(kotEventsUrl(pair, token));
            }
            catch {
                return;
            }
            es.onopen = () => {
                connected = true;
                retryDelay = 1500;
                schedulePoll();
                void syncKot();
            };
            es.onmessage = (event) => {
                try {
                    const payload = JSON.parse(event.data);
                    if (payload && payload.type === 'KOT_SYNC')
                        applyKotSync(payload.tickets);
                    else if (payload && payload.type === 'KOT_CREATED' && payload.ticket)
                        applyKotSync([payload.ticket, ...kotTicketsRef.current]);
                    else if (payload && payload.type === 'KOT_STATUS' && payload.payload)
                        applyKotSync(kotTicketsRef.current.map((k) => k.id === payload.payload.id ? { ...k, status: payload.payload.status, cancelReason: payload.payload.cancelReason ?? k.cancelReason, updatedAt: payload.payload.updatedAt } : k));
                }
                catch {
                    // Ignore malformed event
                }
            };
            es.onerror = () => {
                connected = false;
                try {
                    es?.close();
                }
                catch {
                    // Ignore close errors
                }
                es = null;
                schedulePoll();
                window.clearTimeout(reconnectTimer);
                reconnectTimer = window.setTimeout(connect, retryDelay);
                retryDelay = Math.min(retryDelay * 2, 15000);
            };
        };

        const wake = () => {
            retryDelay = 1500;
            window.clearTimeout(reconnectTimer);
            if (!es)
                connect();
            void syncKot();
        };
        const onVisibility = () => {
            if (document.visibilityState === 'visible')
                wake();
        };

        connect();
        schedulePoll();
        void syncKot();

        window.addEventListener('online', wake);
        window.addEventListener('focus', wake);
        window.addEventListener('pageshow', wake);
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            stopped = true;
            window.clearTimeout(pollTimer);
            window.clearTimeout(reconnectTimer);
            window.removeEventListener('online', wake);
            window.removeEventListener('focus', wake);
            window.removeEventListener('pageshow', wake);
            document.removeEventListener('visibilitychange', onVisibility);
            try {
                es?.close();
            }
            catch {
                // Ignore close errors
            }
        };
    }, [settings.kotPairingCode, applyKotSync]);
    const reconnectKotSignalR = useCallback((hubUrl, pairingCode) => {
        const nextSettings = {
            ...settings,
            enableTax: false,
            signalRHubUrl: hubUrl !== undefined ? hubUrl.trim() : settings.signalRHubUrl,
            kotPairingCode: pairingCode !== undefined ? pairingCode.trim().toUpperCase() : settings.kotPairingCode,
        };
        setSettings(nextSettings);
        posStorage.saveSettings(nextSettings);
        syncDb('settings', nextSettings);
    }, [settings]);
    const switchToOwner = useCallback((pin) => {
        if (pin.trim() === settings.ownerPin) {
            setRole('owner');
            return true;
        }
        return false;
    }, [settings.ownerPin]);
    const switchToCashier = useCallback(() => {
        setRole('cashier');
    }, []);
    const updateSettings = useCallback((next) => {
        const normalized = { ...next, enableTax: false };
        setSettings(normalized);
        posStorage.saveSettings(normalized);
        syncDb('settings', normalized);
    }, []);
    // Category Master CRUD
    const addCategory = useCallback((cat) => {
        setCategories((prev) => {
            const maxOrder = prev.reduce((max, c) => Math.max(max, c.sortOrder), 0);
            const next = [...prev, { ...cat, id: createId('cat'), sortOrder: maxOrder + 1 }];
            posStorage.saveCategories(next);
            syncDb('categories', next);
            return next;
        });
    }, []);
    const updateCategory = useCallback((updated, previousName) => {
        setCategories((prev) => {
            const next = prev
                .map((c) => (c.id === updated.id ? updated : c))
                .sort((a, b) => a.sortOrder - b.sortOrder);
            posStorage.saveCategories(next);
            syncDb('categories', next);
            return next;
        });
        if (previousName && previousName !== updated.name) {
            setMenu((prevMenu) => {
                const nextMenu = prevMenu.map((m) => m.category === previousName ? { ...m, category: updated.name } : m);
                posStorage.saveMenu(nextMenu);
                syncDb('menu', nextMenu);
                return nextMenu;
            });
        }
    }, []);
    const deleteCategory = useCallback((id) => {
        setCategories((prev) => {
            const next = prev.filter((c) => c.id !== id);
            posStorage.saveCategories(next);
            syncDb('categories', next);
            return next;
        });
    }, []);
    const toggleCategoryActive = useCallback((id) => {
        setCategories((prev) => {
            const next = prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c));
            posStorage.saveCategories(next);
            syncDb('categories', next);
            return next;
        });
    }, []);
    const moveCategoryOrder = useCallback((id, direction) => {
        setCategories((prev) => {
            const sorted = [...prev].sort((a, b) => a.sortOrder - b.sortOrder);
            const idx = sorted.findIndex((c) => c.id === id);
            if (idx < 0)
                return prev;
            const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
            if (swapIdx < 0 || swapIdx >= sorted.length)
                return prev;
            const temp = sorted[idx];
            sorted[idx] = sorted[swapIdx];
            sorted[swapIdx] = temp;
            const reindexed = sorted.map((c, i) => ({ ...c, sortOrder: i + 1 }));
            posStorage.saveCategories(reindexed);
            syncDb('categories', reindexed);
            return reindexed;
        });
    }, []);
    // Product Master CRUD & Stock
    const addMenuItem = useCallback((item) => {
        setMenu((prev) => {
            const next = [...prev, { ...item, id: createId('m') }];
            posStorage.saveMenu(next);
            syncDb('menu', next);
            return next;
        });
    }, []);
    const updateMenuItem = useCallback((updated) => {
        setMenu((prev) => {
            const next = prev.map((m) => (m.id === updated.id ? updated : m));
            posStorage.saveMenu(next);
            syncDb('menu', next);
            return next;
        });
    }, []);
    const deleteMenuItem = useCallback((id) => {
        setMenu((prev) => {
            const next = prev.filter((m) => m.id !== id);
            posStorage.saveMenu(next);
            syncDb('menu', next);
            return next;
        });
    }, []);
    const toggleMenuAvailability = useCallback((id) => {
        setMenu((prev) => {
            const next = prev.map((m) => (m.id === id ? { ...m, available: !m.available } : m));
            posStorage.saveMenu(next);
            syncDb('menu', next);
            return next;
        });
    }, []);
    const bulkUpdateMenu = useCallback((ids, patch) => {
        const idSet = new Set(ids);
        setMenu((prev) => {
            const next = prev.map((m) => (idSet.has(m.id) ? { ...m, ...patch } : m));
            posStorage.saveMenu(next);
            syncDb('menu', next);
            return next;
        });
    }, []);
    const bulkDeleteMenu = useCallback((ids) => {
        const idSet = new Set(ids);
        setMenu((prev) => {
            const next = prev.filter((m) => !idSet.has(m.id));
            posStorage.saveMenu(next);
            syncDb('menu', next);
            return next;
        });
    }, []);
    const adjustStock = useCallback((id, delta) => {
        setMenu((prev) => {
            const next = prev.map((m) => {
                if (m.id !== id)
                    return m;
                const nextQty = Math.max(0, (m.stockQty ?? 0) + delta);
                return { ...m, stockQty: nextQty };
            });
            posStorage.saveMenu(next);
            syncDb('menu', next);
            return next;
        });
    }, []);
    // KOT Dispatch & Status Updates (SignalR + Local Pair)
    const sendKot = useCallback((input) => {
        const menuById = new Map(menu.map((m) => [m.id, m]));
        const kotItems = input.items.map((c) => {
            const prod = menuById.get(c.menuItemId);
            return {
                lineKey: c.lineKey ?? c.menuItemId,
                menuItemId: c.menuItemId,
                code: c.code,
                name: c.name,
                qty: c.qty,
                note: c.note,
                prepStation: prod?.prepStation ?? 'Kitchen',
            };
        });
        const stations = Array.from(new Set(kotItems.map((i) => i.prepStation)));
        const nowIso = new Date().toISOString();
        const createdTicket = {
            id: createId('kot'),
            kotNo: generateKotNo(kotTicketsRef.current),
            createdAt: nowIso,
            updatedAt: nowIso,
            orderType: input.orderType,
            tableNo: input.tableNo?.trim() || undefined,
            customerName: input.customerName?.trim() || undefined,
            billNo: input.billNo,
            items: kotItems,
            stations,
            status: 'pending',
            priority: input.priority ?? 'normal',
        };
        const next = [createdTicket, ...kotTicketsRef.current];
        kotTicketsRef.current = next;
        posStorage.saveKots(next);
        void queueKot(createdTicket);
        setKotTickets(next);
        void realtimeRef.current?.sendKot(createdTicket);
        return createdTicket;
    }, [menu, settings.kotPairingCode]);
    const updateKotStatus = useCallback((kotId, status, cancelReason) => {
        const updatedAt = new Date().toISOString();
        setKotTickets((prev) => {
            const next = prev.map((k) => k.id === kotId
                ? {
                    ...k,
                    status,
                    cancelReason: cancelReason ?? k.cancelReason,
                    updatedAt,
                }
                : k);
            kotTicketsRef.current = next;
            prevKotSnapshotRef.current = new Map(next.map((k) => [k.id, k.status]));
            posStorage.saveKots(next);
            const updated = next.find((k) => k.id === kotId);
            if (updated) void queueKot(updated);
            return next;
        });
        void realtimeRef.current?.sendStatusUpdate({
            id: kotId,
            status,
            cancelReason,
            updatedAt,
        });
    }, [settings.kotPairingCode]);
    const linkKotBill = useCallback((kotId, billNo) => {
        if (!kotId || !billNo)
            return;
        const updatedAt = new Date().toISOString();
        setKotTickets((prev) => {
            const next = prev.map((k) => k.id === kotId ? { ...k, billNo, updatedAt } : k);
            kotTicketsRef.current = next;
            posStorage.saveKots(next);
            const updated = next.find((k) => k.id === kotId);
            if (updated) void queueKot(updated);
            return next;
        });
    }, []);
    const completeOrder = useCallback((input) => {
        const totals = calculateBillTotals(input.items, input.discountType, input.discountValue, settings.enableTax);
        let paymentSplit = { cash: 0, upi: 0, card: 0 };
        if (input.paymentMethod === 'cash')
            paymentSplit = { cash: totals.total, upi: 0, card: 0 };
        else if (input.paymentMethod === 'upi')
            paymentSplit = { cash: 0, upi: totals.total, card: 0 };
        else if (input.paymentMethod === 'card')
            paymentSplit = { cash: 0, upi: 0, card: totals.total };
        else
            paymentSplit = input.paymentSplit;
        const cashReceived = input.paymentMethod === 'cash' && input.cashReceived !== undefined
            ? roundMoney(input.cashReceived)
            : undefined;
        const changeDue = cashReceived !== undefined ? Math.max(0, roundMoney(cashReceived - totals.total)) : undefined;
        const newOrder = {
            id: createId('ord'),
            billNo: generateBillNo(orders),
            createdAt: new Date().toISOString(),
            orderType: input.orderType,
            tableNo: input.tableNo?.trim() || undefined,
            customerName: input.customerName?.trim() || undefined,
            customerPhone: input.customerPhone?.trim() || undefined,
            items: input.items,
            subtotal: totals.subtotal,
            discountType: input.discountType,
            discountValue: input.discountValue,
            discountAmount: totals.discountAmount,
            taxAmount: totals.taxAmount,
            roundOff: totals.roundOff,
            total: totals.total,
            paymentMethod: input.paymentMethod,
            paymentSplit,
            cashReceived,
            changeDue,
            status: 'completed',
            createdByRole: role,
        };
        const soldQtyByItem = new Map();
        for (const line of input.items) {
            soldQtyByItem.set(line.menuItemId, (soldQtyByItem.get(line.menuItemId) ?? 0) + line.qty);
        }
        setMenu((prevMenu) => {
            let changed = false;
            const nextMenu = prevMenu.map((m) => {
                const sold = soldQtyByItem.get(m.id);
                if (!sold || !m.trackStock)
                    return m;
                changed = true;
                const remaining = Math.max(0, (m.stockQty ?? 0) - sold);
                return { ...m, stockQty: remaining };
            });
            if (changed) {
                posStorage.saveMenu(nextMenu);
                syncDb('menu', nextMenu);
            }
            return changed ? nextMenu : prevMenu;
        });
        const nextOrders = [newOrder, ...orders];
        setOrders(nextOrders);
        posStorage.saveOrders(nextOrders);
        void queueOrder(newOrder);
        return newOrder;
    }, [orders, role, settings.enableTax]);
    const voidOrder = useCallback((orderId, reason) => {
        setOrders((prev) => {
            const target = prev.find((o) => o.id === orderId);
            if (target && target.status === 'completed') {
                const restoreQty = new Map();
                for (const line of target.items) {
                    restoreQty.set(line.menuItemId, (restoreQty.get(line.menuItemId) ?? 0) + line.qty);
                }
                setMenu((prevMenu) => {
                    let changed = false;
                    const nextMenu = prevMenu.map((m) => {
                        const addBack = restoreQty.get(m.id);
                        if (!addBack || !m.trackStock)
                            return m;
                        changed = true;
                        return { ...m, stockQty: (m.stockQty ?? 0) + addBack };
                    });
                    if (changed) {
                        posStorage.saveMenu(nextMenu);
                        syncDb('menu', nextMenu);
                    }
                    return changed ? nextMenu : prevMenu;
                });
            }
            const next = prev.map((ord) => ord.id === orderId
                ? {
                    ...ord,
                    status: 'voided',
                    voidReason: reason.trim() || 'Cancelled by owner',
                    voidedAt: new Date().toISOString(),
                }
                : ord);
            posStorage.saveOrders(next);
            const updatedOrder = next.find((ord) => ord.id === orderId);
            if (updatedOrder)
                void queueOrder(updatedOrder);
            return next;
        });
    }, []);
    const holdOrder = useCallback((data) => {
        const entry = {
            ...data,
            id: createId('hold'),
            createdAt: new Date().toISOString(),
        };
        setHeldOrders((prev) => {
            const next = [entry, ...prev];
            posStorage.saveHeldOrders(next);
            syncDb('heldOrders', next);
            return next;
        });
        return entry;
    }, []);
    const removeHeldOrder = useCallback((id) => {
        setHeldOrders((prev) => {
            const next = prev.filter((h) => h.id !== id);
            posStorage.saveHeldOrders(next);
            syncDb('heldOrders', next);
            return next;
        });
    }, []);
    const restoreBackup = useCallback((raw) => {
        const res = posStorage.restoreBackup(raw);
        if (res.ok) {
            setSettings(posStorage.loadSettings());
            setCategories(posStorage.loadCategories());
            setMenu(posStorage.loadMenu());
            setOrders(posStorage.loadOrders());
            setHeldOrders(posStorage.loadHeldOrders());
            const restoredKots = posStorage.loadKots();
            kotTicketsRef.current = restoredKots;
            prevKotSnapshotRef.current = new Map(restoredKots.map((k) => [k.id, k.status]));
            setKotTickets(restoredKots);
            void posApi.restoreBackup(raw).catch(() => {});
        }
        return res;
    }, []);
    const resetDemo = useCallback(() => {
        posStorage.resetToDemo();
        setSettings(posStorage.loadSettings());
        setCategories(posStorage.loadCategories());
        setMenu(posStorage.loadMenu());
        setOrders(posStorage.loadOrders());
        setHeldOrders(posStorage.loadHeldOrders());
        const resetKots = posStorage.loadKots();
        kotTicketsRef.current = resetKots;
        prevKotSnapshotRef.current = new Map(resetKots.map((k) => [k.id, k.status]));
        setKotTickets(resetKots);
        void posApi.resetDemo().catch(() => {});
    }, []);
    const value = useMemo(() => ({
        settings,
        categories,
        menu,
        orders,
        heldOrders,
        kotTickets,
        dbStatus,
        syncStatus,
        refreshFromDb,
        kotConnectionState,
        kotConnectionDetail,
        lastKotNotice,
        role,
        switchToOwner,
        switchToCashier,
        updateSettings,
        reconnectKotSignalR,
        addCategory,
        updateCategory,
        deleteCategory,
        toggleCategoryActive,
        moveCategoryOrder,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        toggleMenuAvailability,
        bulkUpdateMenu,
        bulkDeleteMenu,
        adjustStock,
        sendKot,
        updateKotStatus,
        linkKotBill,
        completeOrder,
        voidOrder,
        holdOrder,
        removeHeldOrder,
        restoreBackup,
        resetDemo,
    }), [
        settings,
        categories,
        menu,
        orders,
        heldOrders,
        kotTickets,
        dbStatus,
        syncStatus,
        refreshFromDb,
        kotConnectionState,
        kotConnectionDetail,
        lastKotNotice,
        role,
        switchToOwner,
        switchToCashier,
        updateSettings,
        reconnectKotSignalR,
        addCategory,
        updateCategory,
        deleteCategory,
        toggleCategoryActive,
        moveCategoryOrder,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        toggleMenuAvailability,
        bulkUpdateMenu,
        bulkDeleteMenu,
        adjustStock,
        sendKot,
        updateKotStatus,
        linkKotBill,
        completeOrder,
        voidOrder,
        holdOrder,
        removeHeldOrder,
        restoreBackup,
        resetDemo,
    ]);
    return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
};
export function usePos() {
    const ctx = useContext(PosContext);
    if (!ctx)
        throw new Error('usePos must be used within PosProvider');
    return ctx;
}
