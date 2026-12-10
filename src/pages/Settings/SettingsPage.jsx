import React, { useRef, useState } from 'react';
import { Col, Form, Row, message } from 'antd';
import dayjs from 'dayjs';
import { usePos } from '../../context/PosContext.jsx';
import { downloadFile, posStorage } from '../../js/services/storage.js';
import { DEFAULT_THEME, resolveThemeConfig } from '../../js/utils/themes.js';
import { Loader } from '../../components/common/Loader.jsx';
import { BackupRestoreCard } from './components/BackupRestoreCard.jsx';
import { ShopProfileFormCard } from './components/ShopProfileFormCard.jsx';
import { StaffUsersCard } from './components/StaffUsersCard.jsx';
import { ThemeSettingsCard } from './components/ThemeSettingsCard.jsx';
import { CatalogLayoutCard } from './components/CatalogLayoutCard.jsx';
import { DEFAULT_CATALOG_LAYOUT } from '../../js/utils/catalogLayouts.js';
export const SettingsPage = () => {
    const { settings, dbStatus, refreshFromDb, updateSettings, restoreBackup, resetDemo } = usePos();
    const [form] = Form.useForm();
    const fileInputRef = useRef(null);
    const [restoring, setRestoring] = useState(false);
    const currentTheme = resolveThemeConfig(settings.theme);
    const updateTheme = (patch) => {
        updateSettings({
            ...settings,
            theme: {
                ...currentTheme,
                ...patch,
            },
        });
    };
    const handleSave = async () => {
        const values = await form.validateFields();
        updateSettings({
            ...settings,
            ...values,
            ownerPin: String(values.ownerPin || settings.ownerPin).trim(),
        });
        message.success('Shop settings saved');
    };
    const handleExportBackup = () => {
        const payload = posStorage.exportBackup();
        downloadFile(`temptcafe-backup-${dayjs().format('YYYY-MM-DD-HHmm')}.json`, JSON.stringify(payload, null, 2), 'application/json');
        message.success('Full JSON backup downloaded');
    };
    const handleImportFile = async (e) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        setRestoring(true);
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            const res = restoreBackup(parsed);
            if (res.ok) {
                form.setFieldsValue(posStorage.loadSettings());
                message.success('Backup restored successfully');
            }
            else {
                message.error(res.error ?? 'Restore failed');
            }
        }
        catch {
            message.error('Could not read JSON backup file');
        }
        finally {
            setRestoring(false);
            e.target.value = '';
        }
    };
    return (<div className="page-scroll">
      {restoring && <Loader variant="fullscreen" label="Restoring backup..."/>}
      <div className="orders">
        <div className="orders__head">
          <div>
            <h2 className="orders__title">Settings</h2>
            <p className="orders__sub">Shop profile, theme, catalog layout, staff and backup</p>
          </div>
        </div>
      <Row gutter={[14, 14]}>
        <Col xs={24}>
          <ThemeSettingsCard currentTheme={currentTheme} onApplyPreset={(preset) => {
            updateSettings({ ...settings, theme: preset.config });
            message.success(`Applied ${preset.name}`);
        }} onResetDefault={() => {
            updateSettings({ ...settings, theme: DEFAULT_THEME });
            message.success('Theme reset to Classic Mono');
        }} onUpdateTheme={updateTheme}/>
        </Col>

        <Col xs={24}>
          <CatalogLayoutCard layout={settings.catalogLayout} onChange={(id) => {
            updateSettings({ ...settings, catalogLayout: id });
            message.success(`Layout applied`);
        }} onReset={() => {
            updateSettings({ ...settings, catalogLayout: DEFAULT_CATALOG_LAYOUT });
            message.success('Layout reset to Classic Grid');
        }}/>
        </Col>

        <Col xs={24} lg={15}>
          <ShopProfileFormCard form={form} initialValues={settings} onSave={handleSave}/>
        </Col>

        <Col xs={24} lg={9}>
          <BackupRestoreCard fileInputRef={fileInputRef} restoring={restoring} dbStatus={dbStatus} onSyncDb={async () => {
            const ok = await refreshFromDb();
            if (ok)
                message.success('Synced with database');
            else
                message.warning('Could not reach the database server');
        }} onExportBackup={handleExportBackup} onImportFile={handleImportFile} onResetDemo={() => {
            resetDemo();
            form.setFieldsValue(posStorage.loadSettings());
            message.success('Default menu restored');
        }}/>
        </Col>

        <Col xs={24}>
          <StaffUsersCard />
        </Col>
      </Row>
      </div>
    </div>);
};
