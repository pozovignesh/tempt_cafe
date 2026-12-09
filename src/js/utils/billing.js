import dayjs from 'dayjs';
/** Round currency reliably to 2 decimal places to avoid IEEE-754 drift. */
export function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}
export function formatCurrency(amount, symbol = '₹') {
    const safe = Number.isFinite(amount) ? roundMoney(amount) : 0;
    return `${symbol}${safe.toLocaleString('en-IN', {
        minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
    })}`;
}
/**
 * Compute full bill totals from cart lines.
 * Discounts apply proportionally before GST so tax is never overcharged.
 */
export function calculateBillTotals(items, discountType, discountValue, enableTax) {
    const subtotal = roundMoney(items.reduce((sum, item) => sum + roundMoney(item.price * item.qty), 0));
    const safeDiscountVal = Math.max(0, Number.isFinite(discountValue) ? discountValue : 0);
    let discountAmount = discountType === 'percent'
        ? roundMoney((subtotal * Math.min(safeDiscountVal, 100)) / 100)
        : roundMoney(Math.min(safeDiscountVal, subtotal));
    discountAmount = Math.min(discountAmount, subtotal);
    const taxableAmount = roundMoney(subtotal - discountAmount);
    let taxAmount = 0;
    if (enableTax && subtotal > 0) {
        const discountRatio = taxableAmount / subtotal;
        taxAmount = roundMoney(items.reduce((sum, item) => {
            const lineSub = item.price * item.qty * discountRatio;
            return sum + (lineSub * item.taxRate) / 100;
        }, 0));
    }
    const rawTotal = roundMoney(taxableAmount + taxAmount);
    const total = Math.round(rawTotal);
    const roundOff = roundMoney(total - rawTotal);
    return {
        subtotal,
        discountAmount,
        taxableAmount,
        taxAmount,
        rawTotal,
        roundOff,
        total,
    };
}
/** Generate sequential bill number: TC-001, TC-002, ... (global, short) */
export function generateBillNo(existingOrders) {
    let maxSeq = 0;
    for (const order of existingOrders || []) {
        const m = String(order?.billNo ?? '').match(/(\d+)$/);
        if (m) {
            const seq = Number.parseInt(m[1], 10);
            if (Number.isFinite(seq) && seq > maxSeq) {
                maxSeq = seq;
            }
        }
    }
    return `TC-${String(maxSeq + 1).padStart(3, '0')}`;
}
/** Short display form of a bill number: trailing digits with a # prefix. */
export function shortBillNo(billNo) {
    if (!billNo) return '';
    const m = String(billNo).match(/(\d+)$/);
    return m ? `#${m[1]}` : String(billNo);
}
export function generateKotNo(existingKots) {
    const today = dayjs();
    let maxSeq = 0;
    for (const k of existingKots) {
        if (dayjs(k.createdAt).isSame(today, 'day') && k.kotNo.startsWith('KOT-')) {
            const seq = Number.parseInt(k.kotNo.slice(4), 10);
            if (Number.isFinite(seq) && seq > maxSeq) {
                maxSeq = seq;
            }
        }
    }
    return `KOT-${String(maxSeq + 1).padStart(3, '0')}`;
}
export function createId(prefix = 'id') {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
