import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { FiSend, FiShoppingCart, FiThumbsDown, FiThumbsUp, FiRefreshCw, FiX } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { chatApi, DEFAULT_CHAT_CONFIG } from '../../api/chatApi';
import { AuthContext } from '../../context/AuthContext';
import { useCart } from '../../hooks/useCart';
import { APP_NAME } from '../../utils/constants';
import { formatCurrency } from '../../utils/formatCurrency';
import { storage } from '../../utils/storage';
import { OPEN_ASSISTANT_EVENT } from '../../utils/assistant';
import RichText from './RichText';
import RobotMascot from './RobotMascot';

export const CHAT_STORAGE_KEYS = {
  visitorId: 'chat_visitor_id',
  sessionId: 'chat_session_id',
};

// The welcome bubble's text comes from the admin-configured greeting at render time.
const WELCOME = { id: 'welcome', role: 'assistant', content: '', products: [] };
const STREAMING_ID = 'streaming-reply';
const NO_FALLBACK_STATUSES = [404, 422, 429, 503];

const ensureVisitorId = () => {
  let visitorId = storage.get(CHAT_STORAGE_KEYS.visitorId);
  if (typeof visitorId !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(visitorId)) {
    visitorId = `v-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`}`;
    try {
      storage.set(CHAT_STORAGE_KEYS.visitorId, visitorId);
    } catch {
      // Chat still works for this page view when storage is unavailable.
    }
  }
  return visitorId;
};

function ProductCard({ product, onAdd }) {
  // A phone the shop does not sell: opens the "Đặt hàng theo yêu cầu" form (login required there).
  if (product.type === 'special_order') {
    return (
      <article className="chat-product-card chat-special-order">
        <FiSend aria-hidden="true" />
        <div>
          <b>{product.name}</b>
          <small>Cửa hàng chưa bán, có thể đặt nhập về</small>
        </div>
        <Link className="chat-product-choose" to={product.url}>Gửi yêu cầu đặt hàng</Link>
      </article>
    );
  }
  return (
    <article className="chat-product-card">
      {product.image && <img src={product.image} alt="" loading="lazy" />}
      <div>
        <Link to={product.url}>{product.name}</Link>
        {/* The version the card is priced at ("1TB", "512GB Titan Sa Mạc"). */}
        {product.versionLabel && <small className="chat-product-version">Bản {product.versionLabel}</small>}
        {/* Cards saved before priceFrom existed fall back to "several versions". */}
        <strong>{(product.priceFrom ?? product.hasVariants) ? 'Từ ' : ''}{formatCurrency(product.price)}</strong>
        {product.oldPrice > product.price && <del>{formatCurrency(product.oldPrice)}</del>}
      </div>
      {product.hasVariants ? (
        <Link className="chat-product-choose" to={product.url} aria-label={`Chọn phiên bản ${product.name}`}>
          Chọn bản
        </Link>
      ) : <button
        type="button"
        aria-label={`Thêm ${product.name} vào giỏ`}
        disabled={!product.stock}
        onClick={() => onAdd(product)}
      >
        <FiShoppingCart />
      </button>}
    </article>
  );
}

export default function ChatWidget() {
  const cart = useCart();
  const userId = useContext(AuthContext)?.user?.id || null;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionId, setSessionId] = useState(() => storage.get(CHAT_STORAGE_KEYS.sessionId));
  const [config, setConfig] = useState(DEFAULT_CHAT_CONFIG);
  const historyRequestedRef = useRef(false);
  const visitorIdRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const visitorId = () => {
    visitorIdRef.current ||= ensureVisitorId();
    return visitorIdRef.current;
  };

  const rememberSession = useCallback((id) => {
    setSessionId(id);
    try {
      if (id) storage.set(CHAT_STORAGE_KEYS.sessionId, id);
      else storage.remove(CHAT_STORAGE_KEYS.sessionId);
    } catch {
      // Ignore unavailable storage.
    }
  }, []);

  // A guest who logs in keeps the conversation (the server moves it to the account). After logging out
  // or switching accounts the old conversation belongs to someone else, so a new one starts.
  const previousUserRef = useRef(userId);
  useEffect(() => {
    const previous = previousUserRef.current;
    previousUserRef.current = userId;
    if (!previous || previous === userId) return;
    rememberSession(null);
    setMessages([WELCOME]);
    historyRequestedRef.current = false;
  }, [rememberSession, userId]);

  useEffect(() => {
    let active = true;
    chatApi.getConfig()
      .then((next) => {
        if (active && next) setConfig({ ...DEFAULT_CHAT_CONFIG, ...next });
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!open || historyRequestedRef.current) return;
    historyRequestedRef.current = true;
    if (!sessionId) return;
    chatApi.getSession(sessionId, visitorId())
      .then((data) => {
        if (data?.messages?.length) setMessages((current) => (current.length === 1 ? [WELCOME, ...data.messages] : current));
      })
      .catch(() => rememberSession(null));
  }, [open, rememberSession, sessionId]);

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, sending]);

  const send = async (text) => {
    const message = String(text || '').trim();
    if (!message || sending) return;
    if (message.length > 1000) {
      toast.error('Tin nhắn tối đa 1000 ký tự');
      return;
    }
    setInput('');
    setMessages((current) => [...current, { id: `local-${Date.now()}`, role: 'user', content: message }]);
    setSending(true);
    const payload = { message, sessionId, visitorId: visitorId() };
    const updateStreaming = (update) => setMessages((current) => (
      current.some((item) => item.id === STREAMING_ID)
        ? current.map((item) => (item.id === STREAMING_ID ? update(item) : item))
        : [...current, update({ id: STREAMING_ID, role: 'assistant', content: '', products: [] })]
    ));
    let streamedText = false;
    // Set once the server has stored the message; after that a retry would save it twice.
    let serverStored = false;
    try {
      let result;
      try {
        result = await chatApi.streamMessage(payload, (event) => {
          if (event.type === 'session') {
            serverStored = true;
            if (event.sessionId && event.sessionId !== sessionId) rememberSession(event.sessionId);
          } else if (event.type === 'delta') {
            streamedText = true;
            updateStreaming((item) => ({ ...item, content: item.content + event.text }));
          } else if (event.type === 'reset') {
            updateStreaming((item) => ({ ...item, content: '' }));
          }
        });
      } catch (streamError) {
        const status = streamError.response?.status ?? streamError.status;
        // Retry over the JSON endpoint (it refreshes expired tokens) only when the server never received
        // the message; once it sent the session event the question is already saved and being answered.
        if (serverStored || streamedText || NO_FALLBACK_STATUSES.includes(status)) throw streamError;
        result = await chatApi.sendMessage(payload);
      }
      if (result.sessionId !== sessionId) rememberSession(result.sessionId);
      setMessages((current) => [...current.filter((item) => item.id !== STREAMING_ID), result.message]);
    } catch (error) {
      const status = error.response?.status ?? error.status;
      if (status === 404 && sessionId) rememberSession(null);
      setMessages((current) => [...current.filter((item) => item.id !== STREAMING_ID), {
        id: `error-${Date.now()}`,
        role: 'assistant',
        error: true,
        content: status === 429
          ? 'Bạn gửi hơi nhanh, vui lòng chờ một chút rồi thử lại nhé.'
          : status === 503
            ? 'Chatbot đang tạm ngưng. Bạn vui lòng liên hệ hotline để được hỗ trợ nhé.'
            : 'Xin lỗi, trợ lý đang gặp sự cố. Bạn thử lại sau hoặc gọi hotline nhé.',
      }]);
    } finally {
      setSending(false);
    }
  };

  // Other parts of the store (hero ask box, mobile tab bar) open the assistant through a window event.
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });
  useEffect(() => {
    const openFromEvent = (event) => {
      setOpen(true);
      const text = event.detail?.text;
      if (text) sendRef.current(text);
    };
    window.addEventListener(OPEN_ASSISTANT_EVENT, openFromEvent);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, openFromEvent);
  }, []);

  const rate = async (message, value) => {
    const next = message.feedback === value ? null : value;
    setMessages((current) => current.map((item) => (item.id === message.id ? { ...item, feedback: next } : item)));
    try {
      await chatApi.sendFeedback(message.id, next, visitorId());
    } catch {
      toast.error('Không gửi được đánh giá');
    }
  };

  const addToCart = (product) => {
    const type = product.type === 'accessory' ? 'accessory' : 'product';
    // A phone with a single version: the card carries its id so the cart line is that version.
    const variant = type === 'product' && product.variantId
      ? { id: product.variantId, price: product.price, oldPrice: product.oldPrice, stock: product.stock }
      : null;
    if (!cart.addToCart(product, 1, type, variant)) return;
    toast.success(`Đã thêm ${product.name} vào giỏ hàng`);
  };

  const reset = () => {
    rememberSession(null);
    setMessages([WELCOME]);
  };

  const freshChat = messages.length === 1;
  const showQuickQuestions = freshChat && !sending && config.quickQuestions.length > 0;
  const streaming = messages.some((message) => message.id === STREAMING_ID);

  if (!config.enabled) return null;

  return (
    <div className={`chat-widget ${open ? 'is-open' : ''}`}>
      {open && (
        <section className="chat-panel panel" role="dialog" aria-label="Trợ lý AI tư vấn">
          <header className={`chat-header ${freshChat ? 'is-fresh' : ''}`.trim()}>
            <div className="chat-header-bar">
              <span className="chat-avatar"><RobotMascot thinking={sending} /></span>
              <div className="chat-header-title">
                <strong>Trợ lý {APP_NAME}</strong>
                <small><i className="chat-online-dot" />Đang trực tuyến · Trả lời theo dữ liệu cửa hàng</small>
              </div>
              <button type="button" aria-label="Cuộc trò chuyện mới" title="Cuộc trò chuyện mới" onClick={reset}><FiRefreshCw /></button>
              <button type="button" aria-label="Đóng trợ lý AI" onClick={() => setOpen(false)}><FiX /></button>
            </div>
            {freshChat && (
              <div className="chat-hero">
                <p><span>Xin chào bạn 👋</span><span>Hôm nay bạn cần tìm gì?</span></p>
                <span className="chat-hero-robot"><RobotMascot float /></span>
              </div>
            )}
          </header>

          <div className="chat-messages" ref={listRef} aria-live="polite">
            {messages.map((message) => {
              const withAvatar = message.role === 'assistant' && !(freshChat && message.id === 'welcome');
              return (
                <div key={message.id} className={`chat-message ${message.role} ${message.error ? 'error' : ''}${withAvatar ? ' with-avatar' : ''}`}>
                  {withAvatar && <span className="chat-message-avatar"><RobotMascot /></span>}
                  <div className="chat-bubble">
                    {message.role === 'assistant'
                      ? <RichText text={message.id === 'welcome' ? config.greeting : message.content} />
                      : message.content}
                  </div>
                  {message.products?.length > 0 && (
                    <div className="chat-products">
                      {message.products.map((product) => (
                        <ProductCard key={product.id} product={product} onAdd={addToCart} />
                      ))}
                    </div>
                  )}
                  {message.role === 'assistant' && !['welcome', STREAMING_ID].includes(message.id) && !message.error && (
                    <div className="chat-feedback">
                      <button type="button" aria-label="Câu trả lời hữu ích" aria-pressed={message.feedback === 'up'} onClick={() => rate(message, 'up')}><FiThumbsUp /></button>
                      <button type="button" aria-label="Câu trả lời chưa tốt" aria-pressed={message.feedback === 'down'} onClick={() => rate(message, 'down')}><FiThumbsDown /></button>
                    </div>
                  )}
                </div>
              );
            })}
            {sending && !streaming && (
              <div className="chat-message assistant with-avatar">
                <span className="chat-message-avatar"><RobotMascot thinking /></span>
                <div className="chat-bubble chat-typing" aria-label="Trợ lý đang trả lời"><span /><span /><span /></div>
              </div>
            )}
            {showQuickQuestions && (
              <div className="chat-quick">
                {config.quickQuestions.map((question) => (
                  <button type="button" key={question} onClick={() => send(question)}>{question}</button>
                ))}
              </div>
            )}
          </div>

          <form
            className="chat-input"
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <input
              ref={inputRef}
              value={input}
              maxLength={1000}
              placeholder="Nhập câu hỏi của bạn..."
              aria-label="Nội dung tin nhắn"
              onChange={(event) => setInput(event.target.value)}
            />
            <button type="submit" aria-label="Gửi tin nhắn" disabled={sending || !input.trim()}><FiSend /></button>
          </form>
          <p className="chat-input-note">
            <span>Trợ lý AI có thể nhầm, hãy kiểm tra lại thông tin quan trọng.</span>
            <span>{input.length}/1000</span>
          </p>
        </section>
      )}
      <button
        type="button"
        className="chat-toggle"
        aria-expanded={open}
        aria-label={open ? 'Đóng trợ lý AI' : 'Mở trợ lý AI tư vấn'}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <FiX /> : <RobotMascot className="chat-toggle-robot" />}
        <span>{open ? 'Đóng' : 'Tư vấn AI'}</span>
      </button>
    </div>
  );
}
