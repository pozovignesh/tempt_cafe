import React, { memo } from 'react';
import { Badge, Button, Card, Space, Tag, Typography } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  PrinterOutlined,
  SnippetsOutlined,
  StopOutlined,
} from '@ant-design/icons';

/** Single Kitchen Order Ticket card with item checklist and lifecycle transitions. */
export const KotTicketCard = memo(({
  ticket,
  stationFilter,
  nowTick,
  elapsedLabel,
  onPrint,
  onCancel,
  onAdvanceStatus,
}) => {
  const visibleItems = stationFilter === 'All'
    ? ticket.items
    : ticket.items.filter((i) => i.prepStation === stationFilter);

  const minsElapsed = Math.floor((nowTick - new Date(ticket.createdAt).getTime()) / 60000);
  const isOverdue = (ticket.status === 'pending' || ticket.status === 'preparing') && minsElapsed >= 12;
  const elapsedColor = isOverdue ? '#ef4444' : minsElapsed >= 8 ? '#f59e0b' : undefined;

  const badgeStatus = ticket.status === 'preparing'
    ? 'processing'
    : ticket.status === 'ready'
      ? 'success'
      : 'default';

  const primaryAction = ticket.status === 'pending'
    ? { label: 'Start Preparing', icon: <SnippetsOutlined />, next: 'preparing' }
    : ticket.status === 'preparing'
      ? { label: 'Mark Ready', icon: <CheckCircleOutlined />, next: 'ready' }
      : ticket.status === 'ready'
        ? { label: 'Mark Served', icon: null, next: 'served' }
        : null;

  return (
    <Card
      size="small"
      className={`kot-card ${isOverdue ? 'kot-card--overdue' : ''}`}
      classNames={{ body: 'kot-card__body' }}
    >
      <div className="kot-card__head">
        <div className="kot-card__ident">
          <Space size={6}>
            <Typography.Text strong className="kot-card__no">
              {ticket.kotNo}
            </Typography.Text>
            {ticket.priority === 'rush' && <Tag className="kot-card__rush">RUSH</Tag>}
          </Space>
          <div className="kot-card__meta">
            {ticket.orderType.toUpperCase()}
            {ticket.tableNo ? ` · Table #${ticket.tableNo}` : ''}
            {ticket.customerName ? ` · ${ticket.customerName}` : ''}
          </div>
        </div>

        <div
          className="kot-card__elapsed"
          style={elapsedColor ? { color: elapsedColor } : undefined}
        >
          <ClockCircleOutlined /> {elapsedLabel}
        </div>
      </div>

      <div className="kot-card__items">
        {visibleItems.map((item) => (
          <div key={item.lineKey} className="kot-card__item">
            <div className="kot-card__item-info">
              <div className="kot-card__item-name">
                {item.qty} × {item.name}
              </div>
              <div className="kot-card__item-meta">
                {item.prepStation}
                {item.note ? ` · Note: "${item.note}"` : ''}
              </div>
            </div>
          </div>
        ))}
      </div>

      {ticket.cancelReason && (
        <div className="kot-card__cancel-reason">Cancelled: {ticket.cancelReason}</div>
      )}

      <div className="kot-card__foot">
        <span className="kot-card__status">
          <Badge status={badgeStatus} />
          <span className="kot-card__status-text">{ticket.status.toUpperCase()}</span>
        </span>

        <Space size={4}>
          <Button size="small" icon={<PrinterOutlined />} onClick={() => onPrint(ticket)} />
          {(ticket.status === 'pending' || ticket.status === 'preparing') && (
            <Button size="small" icon={<StopOutlined />} onClick={() => onCancel(ticket)} />
          )}
          {primaryAction && (
            <Button
              size="small"
              type="primary"
              icon={primaryAction.icon}
              onClick={() => onAdvanceStatus(ticket, primaryAction.next)}
            >
              {primaryAction.label}
            </Button>
          )}
        </Space>
      </div>
    </Card>
  );
});
