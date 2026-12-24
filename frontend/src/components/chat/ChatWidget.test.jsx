import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatApi } from '../../api/chatApi';
import { AuthContext } from '../../context/AuthContext';
import { useCart } from '../../hooks/useCart';
import ChatWidget, { CHAT_STORAGE_KEYS } from './ChatWidget';

vi.mock('../../api/chatApi', () => ({
  DEFAULT_CHAT_CONFIG: {
    enabled: true,
    greeting: 'Xin chào! Mình là **trợ lý AI**.',
    quickQuestions: ['Tư vấn điện thoại dưới 10 triệu', 'Chính sách bảo hành thế nào?'],
  },
  chatApi: {
    sendMessage: vi.fn(),
    streamMessage: vi.fn(),
    getConfig: vi.fn(),
    getSession: vi.fn(),
    sendFeedback: vi.fn(),
  },
}));
vi.mock('../../hooks/useCart', () => ({ useCart: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const reply = {
  sessionId: 'session-1',
  message: {
    id: 'msg-1',
    role: 'assistant',
    source: 'gemini',
    content: 'Gợi ý cho bạn:\n- **Redmi Note 14**: 6.990.000đ',
    feedback: null,
    products: [{
      id: 'p-redmi', type: 'product', name: 'Redmi Note 14', price: 6990000, oldPrice: 7990000,
      image: 'redmi.png', url: '/products/p-redmi', stock: 3,
    }],
  },
};

const streamReply = async (_payload, onEvent) => {
  onEvent({ type: 'session', sessionId: reply.sessionId });
  onEvent({ type: 'delta', text: 'Gợi ý cho bạn:' });
  onEvent({ type: 'done', ...reply });
  return reply;
};

const renderWidget = () => render(<MemoryRouter><ChatWidget /></MemoryRouter>);
const openWidget = async () => fireEvent.click(await screen.findByRole('button', { name: 'Mở trợ lý AI tư vấn' }));

describe('ChatWidget', () => {
  let cart;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    cart = { addToCart: vi.fn() };
    useCart.mockReturnValue(cart);
    chatApi.getConfig.mockResolvedValue({
      enabled: true,
      greeting: 'Chào bạn, mình là **PhoneShop AI**!',
      quickQuestions: ['Máy nào pin trâu?', 'Có mã giảm giá nào không?'],
    });
    chatApi.streamMessage.mockImplementation(streamReply);
    chatApi.sendMessage.mockResolvedValue(reply);
    chatApi.sendFeedback.mockResolvedValue({});
  });
  afterEach(cleanup);

  it('uses the admin-configured greeting and quick questions', async () => {
    renderWidget();
    await openWidget();

    expect(screen.getByRole('dialog', { name: 'Trợ lý AI tư vấn' })).toBeInTheDocument();
    expect(await screen.findByText('PhoneShop AI')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Máy nào pin trâu?' })).toBeInTheDocument();
  });

  it('renders nothing when the chatbot is disabled', async () => {
    chatApi.getConfig.mockResolvedValue({ enabled: false, greeting: '', quickQuestions: [] });
    renderWidget();

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mở trợ lý AI tư vấn' })).not.toBeInTheDocument());
  });

  it('streams the answer, then shows product cards with a persistent visitor id', async () => {
    let finish;
    chatApi.streamMessage.mockImplementation((_payload, onEvent) => new Promise((resolve) => {
      onEvent({ type: 'session', sessionId: 'session-1' });
      onEvent({ type: 'delta', text: 'Đang tìm ' });
      onEvent({ type: 'delta', text: 'máy phù hợp' });
      finish = () => resolve(reply);
    }));
    renderWidget();
    await openWidget();
    fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung tin nhắn' }), { target: { value: 'Máy dưới 8 triệu' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));

    expect(await screen.findByText('Đang tìm máy phù hợp')).toBeInTheDocument();
    expect(screen.queryByLabelText('Trợ lý đang trả lời')).not.toBeInTheDocument();

    await act(async () => finish());
    expect(await screen.findByRole('link', { name: 'Redmi Note 14' })).toHaveAttribute('href', '/products/p-redmi');
    expect(screen.queryByText('Đang tìm máy phù hợp')).not.toBeInTheDocument();
    const payload = chatApi.streamMessage.mock.calls[0][0];
    expect(payload).toMatchObject({ message: 'Máy dưới 8 triệu', sessionId: null });
    expect(payload.visitorId).toMatch(/^v-/);
    expect(JSON.parse(localStorage.getItem(CHAT_STORAGE_KEYS.visitorId))).toBe(payload.visitorId);
    expect(JSON.parse(localStorage.getItem(CHAT_STORAGE_KEYS.sessionId))).toBe('session-1');
  });

  it('falls back to the JSON endpoint when streaming is unavailable', async () => {
    chatApi.streamMessage.mockRejectedValue(new Error('Failed to fetch'));
    renderWidget();
    await openWidget();
    fireEvent.click(screen.getByRole('button', { name: 'Máy nào pin trâu?' }));

    expect(await screen.findByRole('link', { name: 'Redmi Note 14' })).toBeInTheDocument();
    expect(chatApi.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('does not resend a message the server already stored and keeps its session', async () => {
    chatApi.streamMessage.mockImplementationOnce(async (_payload, onEvent) => {
      onEvent({ type: 'session', sessionId: 'session-new' });
      throw Object.assign(new Error('Gateway Timeout'), { status: 504 });
    });
    renderWidget();
    await openWidget();
    fireEvent.click(screen.getByRole('button', { name: 'Máy nào pin trâu?' }));

    expect(await screen.findByText(/trợ lý đang gặp sự cố/)).toBeInTheDocument();
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(CHAT_STORAGE_KEYS.sessionId))).toBe('session-new');

    // The next question continues the same conversation.
    fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung tin nhắn' }), { target: { value: 'Còn máy nào khác?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));
    await waitFor(() => expect(chatApi.streamMessage).toHaveBeenCalledTimes(2));
    expect(chatApi.streamMessage.mock.calls[1][0]).toMatchObject({ sessionId: 'session-new' });
  });

  it('adds suggested products to the cart and records feedback', async () => {
    renderWidget();
    await openWidget();
    fireEvent.click(screen.getByRole('button', { name: 'Có mã giảm giá nào không?' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Thêm Redmi Note 14 vào giỏ' }));
    expect(cart.addToCart).toHaveBeenCalledWith(expect.objectContaining({ id: 'p-redmi', stock: 3 }), 1, 'product', null);

    fireEvent.click(screen.getByRole('button', { name: 'Câu trả lời hữu ích' }));
    await waitFor(() => expect(chatApi.sendFeedback).toHaveBeenCalledWith('msg-1', 'up', expect.stringMatching(/^v-/)));
    expect(screen.getByRole('button', { name: 'Câu trả lời hữu ích' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('offers to order in a phone the shop does not sell', async () => {
    const notSold = {
      sessionId: 'session-1',
      message: {
        id: 'msg-2',
        role: 'assistant',
        source: 'offline',
        content: 'Cửa hàng chưa bán **Nokia 3310**.',
        feedback: null,
        products: [{ id: 'special-order-nokia-3310', type: 'special_order', name: 'Nokia 3310', price: 0, url: '/dat-hang-theo-yeu-cau?product=Nokia%203310' }],
      },
    };
    chatApi.streamMessage.mockImplementation(async (_payload, onEvent) => {
      onEvent({ type: 'done', ...notSold });
      return notSold;
    });
    renderWidget();
    await openWidget();
    fireEvent.click(screen.getByRole('button', { name: 'Máy nào pin trâu?' }));

    const link = await screen.findByRole('link', { name: 'Gửi yêu cầu đặt hàng' });
    expect(link).toHaveAttribute('href', '/dat-hang-theo-yeu-cau?product=Nokia%203310');
    expect(screen.getByText('Cửa hàng chưa bán, có thể đặt nhập về')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /vào giỏ/ })).not.toBeInTheDocument();
  });

  it('names the version a card is priced at and writes "Từ" only for several prices', async () => {
    const card = (id, name, extra) => ({
      id, type: 'product', name, price: 37990000, oldPrice: 0, url: `/products/${id}`, stock: 2, hasVariants: true, ...extra,
    });
    const versions = {
      sessionId: 'session-1',
      message: {
        id: 'msg-3',
        role: 'assistant',
        source: 'offline',
        content: 'Các bản 512GB:',
        feedback: null,
        products: [
          card('p-desert', 'iPhone 16 Pro Max', { versionLabel: '512GB Titan Sa Mạc', priceFrom: false }),
          card('p-s25', 'Galaxy S25 Ultra', { priceFrom: true }),
          // Saved before priceFrom existed: several versions still read as a "from" price.
          card('p-old', 'Xiaomi 15 Ultra', {}),
        ],
      },
    };
    chatApi.streamMessage.mockImplementation(async (_payload, onEvent) => {
      onEvent({ type: 'done', ...versions });
      return versions;
    });
    renderWidget();
    await openWidget();
    fireEvent.click(screen.getByRole('button', { name: 'Máy nào pin trâu?' }));

    expect(await screen.findByText('Bản 512GB Titan Sa Mạc')).toBeInTheDocument();
    const prices = screen.getAllByText(/37\.990\.000/).map((element) => element.textContent.trim());
    expect(prices).toEqual([expect.not.stringMatching(/^Từ/), expect.stringMatching(/^Từ/), expect.stringMatching(/^Từ/)]);
  });

  it('restores the previous session history when reopened', async () => {
    localStorage.setItem(CHAT_STORAGE_KEYS.sessionId, JSON.stringify('session-9'));
    localStorage.setItem(CHAT_STORAGE_KEYS.visitorId, JSON.stringify('v-existing-visitor'));
    chatApi.getSession.mockResolvedValue({
      session: { id: 'session-9' },
      messages: [
        { id: 'm1', role: 'user', content: 'Câu hỏi cũ' },
        { id: 'm2', role: 'assistant', content: 'Câu trả lời cũ', products: [] },
      ],
    });

    renderWidget();
    await openWidget();

    expect(await screen.findByText('Câu hỏi cũ')).toBeInTheDocument();
    expect(chatApi.getSession).toHaveBeenCalledWith('session-9', 'v-existing-visitor');
  });

  it('shows friendly errors without retrying rate-limited or paused requests', async () => {
    chatApi.streamMessage.mockRejectedValueOnce(Object.assign(new Error('slow down'), { status: 429 }));
    renderWidget();
    await openWidget();
    fireEvent.click(screen.getByRole('button', { name: 'Máy nào pin trâu?' }));
    expect(await screen.findByText(/gửi hơi nhanh/)).toBeInTheDocument();

    chatApi.streamMessage.mockRejectedValueOnce(Object.assign(new Error('paused'), { status: 503 }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung tin nhắn' }), { target: { value: 'Alo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));
    expect(await screen.findByText(/đang tạm ngưng/)).toBeInTheDocument();
    expect(chatApi.sendMessage).not.toHaveBeenCalled();
  });

  it('keeps the conversation when a guest logs in and starts a new one after logout', async () => {
    chatApi.streamMessage.mockImplementation(streamReply);
    const view = (user) => (
      <AuthContext.Provider value={{ user }}>
        <MemoryRouter><ChatWidget /></MemoryRouter>
      </AuthContext.Provider>
    );
    const { rerender } = render(view(null));
    await openWidget();
    fireEvent.click(screen.getByRole('button', { name: 'Máy nào pin trâu?' }));
    expect(await screen.findByText('Máy nào pin trâu?', { selector: '.chat-bubble' })).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(localStorage.getItem(CHAT_STORAGE_KEYS.sessionId))).toBe('session-1'));

    rerender(view({ id: 'user-1' }));
    expect(screen.getByText('Máy nào pin trâu?', { selector: '.chat-bubble' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(CHAT_STORAGE_KEYS.sessionId))).toBe('session-1');

    rerender(view(null));
    await waitFor(() => expect(screen.queryByText('Máy nào pin trâu?', { selector: '.chat-bubble' })).not.toBeInTheDocument());
    expect(localStorage.getItem(CHAT_STORAGE_KEYS.sessionId)).toBeNull();
  });
});
