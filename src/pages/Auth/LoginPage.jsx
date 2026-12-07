import React, { useState } from 'react';
import { Alert, Button, Form, Input } from 'antd';
import { AndroidOutlined, ArrowLeftOutlined, CrownOutlined, DownloadOutlined, KeyOutlined, LockOutlined, ShopOutlined, SnippetsOutlined, UserOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext.jsx';

const QUICK_ROLES = [
  { key: 'owner', label: 'Owner', username: 'admin', password: 'admin123', pin: '1234', icon: <CrownOutlined /> },
  { key: 'cashier', label: 'Cashier', username: 'cashier', password: 'cashier123', pin: '1111', icon: <ShopOutlined /> },
  { key: 'kitchen', label: 'Kitchen', username: 'kitchen', password: 'kitchen123', pin: '2222', icon: <SnippetsOutlined /> },
];

/** Theme-adaptive split curved Sign In screen inspired by modern food POS cards. */
export const LoginPage = ({ shopName = 'TemptCafe', onBack }) => {
  const { login } = useAuth();
  const [mode, setMode] = useState('password');
  const [selectedRole, setSelectedRole] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [form] = Form.useForm();

  const handleSubmit = async (values) => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (mode === 'pin') {
        await login({ pin: String(values.pin || '').trim() });
      } else {
        await login({
          username: String(values.username || '').trim(),
          password: String(values.password || ''),
        });
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Invalid login credentials');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = (preset) => {
    setSelectedRole(preset.key);
    setErrorMsg('');
    if (mode === 'pin') {
      form.setFieldsValue({ pin: preset.pin });
    } else {
      form.setFieldsValue({ username: preset.username, password: preset.password });
    }
  };

  const toggleMode = () => {
    setMode((prev) => (prev === 'password' ? 'pin' : 'password'));
    setSelectedRole('');
    setErrorMsg('');
    form.resetFields();
  };

  return (
    <div className="login-page">
      <div className="login-shell">
        <div className="login-left">
          {onBack && (
            <button type="button" className="login-left__back" onClick={onBack}>
              <ArrowLeftOutlined /> Home
            </button>
          )}
          <img src="./temptlogo.JPG" alt={shopName} className="login-left__logo" />
          <h1 className="login-left__title">Sign In</h1>

          <div className="login-role-dots" aria-label="Quick fill role">
            {QUICK_ROLES.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`login-role-dot ${selectedRole === item.key ? 'login-role-dot--active' : ''}`}
                onClick={() => handleQuickFill(item)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <p className="login-left__hint">
            {mode === 'password' ? 'Or use your username & password' : 'Or enter your 4-digit staff PIN'}
          </p>

          {errorMsg && <Alert type="error" showIcon message={errorMsg} className="login-left__alert" />}

          <Form form={form} layout="vertical" onFinish={handleSubmit} className="login-left__form">
            {mode === 'password' ? (
              <>
                <Form.Item name="username" rules={[{ required: true, message: 'Enter username' }]}>
                  <Input
                    prefix={<UserOutlined />}
                    placeholder="Username (e.g. admin)"
                    autoComplete="username"
                    className="login-pill-input"
                  />
                </Form.Item>
                <Form.Item name="password" rules={[{ required: true, message: 'Enter password' }]}>
                  <Input.Password
                    prefix={<LockOutlined />}
                    placeholder="Password"
                    autoComplete="current-password"
                    className="login-pill-input"
                  />
                </Form.Item>
              </>
            ) : (
              <Form.Item name="pin" rules={[{ required: true, message: 'Enter staff PIN' }]}>
                <Input.Password
                  prefix={<KeyOutlined />}
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="4-Digit Staff PIN"
                  className="login-pill-input"
                />
              </Form.Item>
            )}

            <div className="login-left__submit-wrap">
              <Button type="primary" htmlType="submit" loading={submitting} className="login-pill-btn">
                SIGN IN
              </Button>
            </div>

            <button type="button" className="login-left__switch-link" onClick={toggleMode}>
              {mode === 'password' ? 'Login with Staff PIN instead?' : 'Login with Username & Password?'}
            </button>
          </Form>
        </div>

        <div className="login-right">
          <h2 className="login-right__title">Hello, {shopName}!</h2>
          <p className="login-right__desc">
            {mode === 'password'
              ? 'Switch to your 4-digit counter PIN for instant staff access'
              : 'Use your full staff username & password for account login'}
          </p>
          <button type="button" className="login-right__outline-btn" onClick={toggleMode}>
            {mode === 'password' ? 'USE QUICK PIN' : 'USE PASSWORD'}
          </button>

          <div className="login-download-card">
            <img src="./temptlogo.JPG" alt="TemptCafe" className="login-download-card__logo" />
            <div className="login-download-card__body">
              <div className="login-download-card__title">Get the Android App</div>
              <div className="login-download-card__sub">Install on your phone &amp; bill anywhere.</div>
              <a
                className="login-download-card__btn"
                href="https://github.com/pozovignesh/tempt_cafe/releases/latest/download/app-debug.apk"
                target="_blank"
                rel="noopener noreferrer"
              >
                <DownloadOutlined /> Download APK
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
