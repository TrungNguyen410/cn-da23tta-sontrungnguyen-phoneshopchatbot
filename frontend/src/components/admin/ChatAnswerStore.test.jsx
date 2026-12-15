import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'react-toastify';
import { chatApi } from '../../api/chatApi';
import ChatAnswerStore from './ChatAnswerStore';

vi.mock('../../api/chatApi', () => ({
  chatApi: {
    getStoredAnswers: vi.fn(),
    removeStoredAnswer: vi.fn(),
    clearStoredAnswers: vi.fn(),
  },
}));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const ANSWER = {
  id: 'a1',
  question: 'Có mã giảm giá nào không?',
  reply: 'Shop có mã **TECH10**.',
  hits: 7,
  updatedAt: '2026-12-15T08:00:00.000Z',
};

describe('ChatAnswerStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal ||= function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close ||= function close() { this.removeAttribute('open'); };
    chatApi.getStoredAnswers.mockResolvedValue({ items: [ANSWER], total: 1 });
    chatApi.removeStoredAnswer.mockResolvedValue({ id: 'a1', deleted: true });
    chatApi.clearStoredAnswers.mockResolvedValue({ deleted: 1 });
  });
  afterEach(cleanup);

  it('lists stored answers and shows one', async () => {
    render(<ChatAnswerStore />);

    expect(await screen.findByText('Có mã giảm giá nào không?')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem câu trả lời Có mã giảm giá nào không?' }));
    expect(await screen.findByText('TECH10')).toBeInTheDocument();
  });

  it('searches, deletes one answer and clears the store after confirmation', async () => {
    render(<ChatAnswerStore />);
    await screen.findByText('Có mã giảm giá nào không?');

    fireEvent.change(screen.getByLabelText('Tìm câu hỏi đã lưu'), { target: { value: 'voucher' } });
    await waitFor(() => expect(chatApi.getStoredAnswers).toHaveBeenLastCalledWith({ page: 1, limit: 10, search: 'voucher' }));

    fireEvent.click(screen.getByRole('button', { name: 'Xoá câu trả lời Có mã giảm giá nào không?' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xoá' }));
    await waitFor(() => expect(chatApi.removeStoredAnswer).toHaveBeenCalledWith('a1'));
    expect(toast.success).toHaveBeenCalledWith('Đã xoá câu trả lời đã lưu');

    fireEvent.click(screen.getByRole('button', { name: 'Xoá tất cả' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xoá' }));
    await waitFor(() => expect(chatApi.clearStoredAnswers).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Đã xoá 1 câu trả lời đã lưu');
  });
});
