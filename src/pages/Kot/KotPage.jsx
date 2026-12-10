import React, { useEffect, useMemo, useState } from 'react';
import { Button, Space, Typography, message } from 'antd';
import { usePos } from '../../context/PosContext.jsx';
import { playKotChime, playKotChimeKitchen } from '../../js/services/kotRealtime.js';
import { posApi } from '../../js/services/api.js';
import { KotPrintModal } from '../../components/modals/KotPrintModal.jsx';
import { KotBoardColumn } from './components/KotBoardColumn.jsx';
import { KotCancelModal } from './components/KotCancelModal.jsx';
import { KotPairingModal } from './components/KotPairingModal.jsx';
import { KotStatusBar } from './components/KotStatusBar.jsx';
const STATIONS = [
    'All',
    'Kitchen',
    'Beverage Bar',
    'Grill',
    'Bakery',
    'Counter',
];
const KOT_COLUMNS = [
    { status: 'pending', title: 'Pending' },
    { status: 'preparing', title: 'Preparing' },
    { status: 'ready', title: 'Ready' },
    { status: 'served', title: 'Served' },
    { status: 'cancelled', title: 'Cancelled' },
];
export const KotPage = () => {
    const { settings, updateSettings, kotTickets, reconnectKotSignalR, updateKotStatus, refreshFromDb, } = usePos();
    // Pull the latest tickets from the server when the kitchen screen opens,
    // so a device never waits for the next poll to see new KOTs.
    useEffect(() => {
        void refreshFromDb();
    }, [refreshFromDb]);
    const [stationFilter, setStationFilter] = useState('All');
    const [nowTick, setNowTick] = useState(() => Date.now());
    const [printTicket, setPrintTicket] = useState(null);
    const [pairModalOpen, setPairModalOpen] = useState(false);
    const [hubInput, setHubInput] = useState(settings.signalRHubUrl ?? '');
    const [codeInput, setCodeInput] = useState(settings.kotPairingCode ?? 'TC-KITCHEN-01');
    const [cancelTarget, setCancelTarget] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    useEffect(() => {
        const timer = window.setInterval(() => setNowTick(Date.now()), 30000);
        return () => window.clearInterval(timer);
    }, []);
    const stationFilteredTickets = useMemo(() => {
        if (stationFilter === 'All')
            return kotTickets;
        return kotTickets.filter((k) => k.stations.includes(stationFilter));
    }, [kotTickets, stationFilter]);
    const ticketsByStatus = useMemo(() => {
        const grouped = {
            pending: [],
            preparing: [],
            ready: [],
            served: [],
            cancelled: [],
        };
        for (const ticket of stationFilteredTickets) {
            grouped[ticket.status].push(ticket);
        }
        return grouped;
    }, [stationFilteredTickets]);
    // Looping kitchen alert while pending KOTs are unacknowledged (sound enabled)
    useEffect(() => {
        const soundOn = settings.kotSoundEnabled ?? true;
        const pending = ticketsByStatus.pending.length;
        if (!soundOn || pending === 0)
            return;
        playKotChimeKitchen();
        const interval = window.setInterval(() => {
            playKotChimeKitchen();
        }, 3500);
        return () => window.clearInterval(interval);
    }, [settings.kotSoundEnabled, ticketsByStatus.pending.length]);


    const handleOpenPairModal = () => {
        setHubInput(settings.signalRHubUrl ?? '');
        setCodeInput(settings.kotPairingCode ?? 'TC-KITCHEN-01');
        setPairModalOpen(true);
    };
    const handleSavePairing = () => {
        if (!codeInput.trim()) {
            message.warning('Pairing code is required');
            return;
        }
        reconnectKotSignalR(hubInput, codeInput);
        setPairModalOpen(false);
        message.success(`Paired to ${codeInput.trim().toUpperCase()}`);
    };
    const handleOpenKdsWindow = () => {
        const code = encodeURIComponent(settings.kotPairingCode ?? 'TC-KITCHEN-01');
        window.open(`${window.location.pathname}?view=kds&pair=${code}`, '_blank');
    };
    const handleAdvanceStatus = (ticket, nextStatus) => {
        updateKotStatus(ticket.id, nextStatus);
        message.success(`${ticket.kotNo} → ${nextStatus.toUpperCase()}`);
    };
    const confirmCancel = () => {
        if (!cancelTarget)
            return;
        updateKotStatus(cancelTarget.id, 'cancelled', cancelReason.trim() || 'Cancelled at kitchen');
        message.info(`${cancelTarget.kotNo} cancelled`);
        setCancelTarget(null);
        setCancelReason('');
    };
    const formatElapsed = (iso) => {
        const mins = Math.max(0, Math.floor((nowTick - new Date(iso).getTime()) / 60000));
        if (mins < 1)
            return 'Just now';
        if (mins < 60)
            return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        return `${hrs}h ${mins % 60}m`;
    };
    return (<div className="page-scroll">
      <div className="kot-wrap">
        <KotStatusBar soundEnabled={settings.kotSoundEnabled ?? true} onSoundToggle={(checked) => updateSettings({ ...settings, kotSoundEnabled: checked })} onOpenPairModal={handleOpenPairModal} onOpenKdsWindow={handleOpenKdsWindow}/>

        <div className="kot-controls-bar">
          <Space wrap size={6}>
            {STATIONS.map((st) => (<Button key={st} size="small" type={stationFilter === st ? 'primary' : 'default'} onClick={() => setStationFilter(st)}>
                {st}
              </Button>))}
          </Space>

          <Typography.Text type="secondary" className="kot-summary-text">
            Total: <strong>{stationFilteredTickets.length}</strong> tickets
          </Typography.Text>
        </div>

        <div className="kot-board">
          {KOT_COLUMNS.map((col) => (<KotBoardColumn key={col.status} title={col.title} status={col.status} tickets={ticketsByStatus[col.status]} stationFilter={stationFilter} nowTick={nowTick} formatElapsed={formatElapsed} onPrint={setPrintTicket} onCancel={setCancelTarget} onAdvanceStatus={handleAdvanceStatus}/>))}
        </div>
      </div>

      <KotPairingModal open={pairModalOpen} codeInput={codeInput} onCodeChange={setCodeInput} hubInput={hubInput} onHubChange={setHubInput} onCancel={() => setPairModalOpen(false)} onSave={handleSavePairing}/>

      <KotCancelModal ticket={cancelTarget} reason={cancelReason} onReasonChange={setCancelReason} onCancel={() => {
            setCancelTarget(null);
            setCancelReason('');
        }} onConfirm={confirmCancel}/>

      <KotPrintModal ticket={printTicket} settings={settings} onClose={() => setPrintTicket(null)}/>
    </div>);
};
