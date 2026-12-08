import * as signalR from '@microsoft/signalr';
/** Play a brief gentle chime when kitchen marks a KOT ready (notifies biller). */
export function playKotChime() {
    try {
        const AudioCtx = window.AudioContext ||
            window.webkitAudioContext;
        if (!AudioCtx)
            return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1174.66, now + 0.11);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.34);
        osc.onended = () => {
            void ctx.close();
        };
    }
    catch {
        // Ignore autoplay restrictions before user interaction
    }
}
/** Distinct, more urgent chime for new KOT arriving on the kitchen display. */
export function playKotChimeKitchen() {
    try {
        const AudioCtx = window.AudioContext ||
            window.webkitAudioContext;
        if (!AudioCtx)
            return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(660, now);
        osc.frequency.setValueAtTime(880, now + 0.12);
        osc.frequency.setValueAtTime(660, now + 0.24);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.42);
        osc.onended = () => {
            void ctx.close();
        };
    }
    catch {
        // Ignore autoplay restrictions before user interaction
    }
}
/**
 * Dual-mode KOT Real-Time Transport:
 * 1) Uses @microsoft/signalr HubConnection when `hubUrl` is configured.
 * 2) Falls back cleanly to BroadcastChannel (`temptcafe_kot_<pair>`) for zero-server local pairing across browser tabs/windows.
 */
export class KotRealtimeClient {
    hubConnection = null;
    channel = null;
    senderId = `client_${Math.random().toString(36).slice(2, 9)}`;
    pairingCode = 'TC-KITCHEN-01';
    hubUrl = '';
    handlers;
    constructor(handlers) {
        this.handlers = handlers;
    }
    async connect(hubUrl, pairingCode) {
        await this.disconnect();
        this.hubUrl = hubUrl.trim();
        this.pairingCode = (pairingCode || 'TC-KITCHEN-01').trim().toUpperCase();
        // Always bind local BroadcastChannel for instant multi-tab pairing on the same terminal
        if (typeof BroadcastChannel !== 'undefined') {
            this.channel = new BroadcastChannel(`temptcafe_kot_${this.pairingCode}`);
            this.channel.onmessage = (event) => {
                const msg = event.data;
                if (!msg || msg.senderId === this.senderId || msg.pairingCode !== this.pairingCode)
                    return;
                if (msg.type === 'KOT_CREATED' && msg.ticket && msg.ticket.id) {
                    this.handlers.onKotReceived(msg.ticket);
                }
                else if (msg.type === 'KOT_STATUS' && msg.payload && msg.payload.id) {
                    this.handlers.onKotStatusReceived(msg.payload);
                }
                else if (msg.type === 'KOT_SYNC' && Array.isArray(msg.tickets)) {
                    this.handlers.onKotSyncReceived(msg.tickets);
                }
            };
        }
        if (!this.hubUrl) {
            this.handlers.onStateChange('local-paired', `Channel ${this.pairingCode}`);
            return;
        }
        // Connect to ASP.NET Core SignalR Hub
        this.handlers.onStateChange('connecting', this.hubUrl);
        const connection = new signalR.HubConnectionBuilder()
            .withUrl(this.hubUrl)
            .withAutomaticReconnect([0, 2000, 5000, 10000])
            .configureLogging(signalR.LogLevel.Warning)
            .build();
        connection.on('KotCreated', (ticket) => {
            if (ticket)
                this.handlers.onKotReceived(ticket);
        });
        connection.on('KotStatusUpdated', (payload) => {
            if (payload)
                this.handlers.onKotStatusReceived(payload);
        });
        connection.on('KotSynced', (tickets) => {
            if (Array.isArray(tickets))
                this.handlers.onKotSyncReceived(tickets);
        });
        connection.onreconnecting(() => {
            this.handlers.onStateChange('reconnecting', 'Reconnecting to SignalR...');
        });
        connection.onreconnected(async () => {
            await this.joinPairGroup(connection);
            this.handlers.onStateChange('connected', `SignalR · ${this.pairingCode}`);
        });
        connection.onclose((err) => {
            this.handlers.onStateChange(err ? 'error' : 'local-paired', err ? err.message : `Local Pair · ${this.pairingCode}`);
        });
        this.hubConnection = connection;
        try {
            await connection.start();
            await this.joinPairGroup(connection);
            this.handlers.onStateChange('connected', `SignalR · ${this.pairingCode}`);
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : 'SignalR connection failed';
            this.handlers.onStateChange('error', `${msg} (Local Pair fallback active)`);
        }
    }
    async joinPairGroup(connection) {
        try {
            await connection.invoke('PairKitchen', this.pairingCode);
        }
        catch {
            // Optional hub method depending on server implementation
        }
    }
    async sendKot(ticket) {
        if (!ticket || !ticket.id)
            return;
        this.channel?.postMessage({
            type: 'KOT_CREATED',
            senderId: this.senderId,
            pairingCode: this.pairingCode,
            ticket,
        });
        if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
            try {
                await this.hubConnection.invoke('SendKot', this.pairingCode, ticket);
            }
            catch {
                // Keep local queue safe even if hub method fails transiently
            }
        }
    }
    async sendStatusUpdate(payload) {
        this.channel?.postMessage({
            type: 'KOT_STATUS',
            senderId: this.senderId,
            pairingCode: this.pairingCode,
            payload,
        });
        if (this.hubConnection?.state === signalR.HubConnectionState.Connected) {
            try {
                await this.hubConnection.invoke('UpdateKotStatus', this.pairingCode, payload);
            }
            catch {
                // Ignore transient disconnect; automatic reconnect handles recovery
            }
        }
    }
    async broadcastSync(tickets) {
        this.channel?.postMessage({
            type: 'KOT_SYNC',
            senderId: this.senderId,
            pairingCode: this.pairingCode,
            tickets,
        });
    }
    async disconnect() {
        if (this.channel) {
            this.channel.close();
            this.channel = null;
        }
        if (this.hubConnection) {
            try {
                await this.hubConnection.stop();
            }
            catch {
                // Ignore stop errors
            }
            this.hubConnection = null;
        }
    }
}
