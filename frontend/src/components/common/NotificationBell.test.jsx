import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationApi } from '../../api/notificationApi';
import NotificationBell from './NotificationBell';

vi.mock('../../api/notificationApi', async () => {
  const actual = await vi.importActual('../../api/notificationApi');
  return {
    ...actual,
    notificationApi: { list: vi.fn(), markRead: vi.fn(), markAllRead: vi.fn() },
  };
});

const items = [
  { id: 'n1', title: 'Đơn TP1 đã được xác nhận', message: 'Đang chuẩn bị hàng.', link: '/account?tab=orders', readAt: null, createdAt: '2026-12-11T03:00:00.000Z' },
  { id: 'n2', title: 'Đã nhận thanh toán đơn TP0', message: 'Đã nhận tiền.', link: '/account?tab=orders', readAt: '2026-12-10T03:00:00.000Z', createdAt: '2026-12-10T03:00:00.000Z' },
];

const renderBell = () => render(
  <MemoryRouter initialEntries={['/']}>
    <Routes>
      <Route path="/" element={<NotificationBell />} />
      <Route path="/account" element={<p>Trang tài khoản</p>} />
    </Routes>
  </MemoryRouter>,
);

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationApi.list.mockResolvedValue({ items, unread: 1 });
    notificationApi.markRead.mockResolvedValue({ ...items[0], readAt: '2026-12-11T04:00:00.000Z' });
    notificationApi.markAllRead.mockResolvedValue({ updated: 1 });
  });
  afterEach(cleanup);

  it('shows the unread count and lists notifications in a panel', async () => {
    renderBell();

    const bell = await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' });
    fireEvent.click(bell);

    expect(screen.getByRole('dialog', { name: 'Thông báo' })).toBeInTheDocument();
    expect(screen.getByText('Đơn TP1 đã được xác nhận')).toBeInTheDocument();
    expect(screen.getByText('Đã nhận thanh toán đơn TP0')).toBeInTheDocument();
    expect(screen.getAllByText('Chưa đọc')).toHaveLength(1);
  });

  it('marks a notification read and opens its link', async () => {
    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' }));

    await act(async () => {
      fireEvent.click(screen.getByText('Đơn TP1 đã được xác nhận'));
    });

    expect(notificationApi.markRead).toHaveBeenCalledWith('n1');
    expect(await screen.findByText('Trang tài khoản')).toBeInTheDocument();
  });

  it('marks everything read and refreshes the count', async () => {
    renderBell();
    fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' }));
    notificationApi.list.mockResolvedValue({ items: items.map((item) => ({ ...item, readAt: item.readAt || 'x' })), unread: 0 });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc tất cả' }));
    });

    expect(notificationApi.markAllRead).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Thông báo' })).toBeInTheDocument());
  });
});
