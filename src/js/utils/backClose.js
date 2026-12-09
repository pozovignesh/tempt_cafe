import { useEffect, useRef } from 'react';
/**
 * Phone / browser Back closes only the top open modal or drawer, not the page.
 * Each open layer pushes one history entry, so Back steps back one layer at a time.
 * When a layer closes from its own button, its history entry is removed again.
 */
const layerStack = [];
let idSeq = 0;
let listening = false;
let skipPops = 0;

const handlePopState = () => {
    if (skipPops > 0) {
        skipPops -= 1;
        return;
    }
    const top = layerStack[layerStack.length - 1];
    if (!top)
        return;
    layerStack.pop();
    top.close();
};

export function useBackClose(open, onClose) {
    const closeRef = useRef(onClose);
    closeRef.current = onClose;
    useEffect(() => {
        if (!open)
            return undefined;
        const id = ++idSeq;
        layerStack.push({ id, close: () => closeRef.current?.() });
        if (!listening) {
            window.addEventListener('popstate', handlePopState);
            listening = true;
        }
        try {
            const base = window.history.state;
            window.history.pushState({ ...(base && typeof base === 'object' ? base : {}), __backCloseLayer: id }, '');
        }
        catch {
            // No history API: the modal still closes from its own buttons.
        }
        return () => {
            const idx = layerStack.findIndex((layer) => layer.id === id);
            if (idx === -1)
                return; // Back already closed this layer.
            layerStack.splice(idx, 1);
            // Closed from the UI: drop this history entry so Back counts stay correct.
            const state = window.history.state;
            if (state && state.__backCloseLayer === id) {
                skipPops += 1;
                window.history.back();
            }
        };
    }, [open]);
}
