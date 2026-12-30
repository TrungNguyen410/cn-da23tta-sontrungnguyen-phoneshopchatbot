import { useEffect, useRef, useState } from 'react';
import {
  FiHeart,
  FiLogOut,
  FiMenu,
  FiPhoneCall,
  FiSearch,
  FiShoppingBag,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import { useDebounce } from '../../hooks/useDebounce';
import { useStoreSettings } from '../../hooks/useStoreSettings';
import { accessoryApi } from '../../api/accessoryApi';
import { productApi } from '../../api/productApi';
import { STORAGE_KEYS } from '../../utils/constants';
import { formatCurrency } from '../../utils/formatCurrency';
import { searchText } from '../../utils/searchText';
import { storage } from '../../utils/storage';
import StoreBrand from './StoreBrand';
import AccessibleDialog from './AccessibleDialog';
import NotificationBell from './NotificationBell';
import { trackEvent } from '../../utils/analytics';

// Products and accessories whose name, brand or category holds the text, as the catalogue pages filter them.
const findMatches = async (text) => {
  const term = searchText(text);
  const matching = async (params) => {
    const [products, accessories] = await Promise.all([productApi.getAll(params), accessoryApi.getAll(params)]);
    return [
      ...products.map((item) => ({ ...item, type: 'product' })),
      ...accessories.map((item) => ({ ...item, type: 'accessory' })),
    ].filter((item) => searchText(`${item.name} ${item.brand} ${item.category}`).includes(term));
  };
  const found = await matching({ q: text });
  // The server compares accents, so a keyword typed without them ("dong ho") is looked for in the whole catalogue.
  return found.length ? found : matching();
};

const displayName = (user) => user?.fullName || user?.email || user?.phone || '';
const shortName = (user) => displayName(user).split(' ').slice(-2).join(' ');
const initialOf = (user) => (displayName(user).trim().split(' ').pop() || '?').charAt(0).toUpperCase();

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const mobileCloseRef = useRef(null);
  const lastSubmission = useRef(0);
  // Matches of the text just suggested, so Enter opens the page at once.
  const suggested = useRef({ text: '', matches: [] });
  const [wishlistCount, setWishlistCount] = useState(
    () => storage.get(STORAGE_KEYS.wishlist, []).length,
  );
  const debouncedSearch = useDebounce(search.trim(), 250);
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { cartCount } = useCart();
  const settings = useStoreSettings();

  useEffect(() => {
    const sync = () => setWishlistCount(storage.get(STORAGE_KEYS.wishlist, []).length);
    window.addEventListener('wishlist-updated', sync);
    return () => window.removeEventListener('wishlist-updated', sync);
  }, []);

  useEffect(() => {
    setWishlistCount((user?.wishlist || storage.get(STORAGE_KEYS.wishlist, [])).length);
  }, [user?.wishlist]);

  useEffect(() => {
    let active = true;
    if (debouncedSearch.length < 2) {
      setSuggestions([]);
      setActiveSuggestion(-1);
      return undefined;
    }
    findMatches(debouncedSearch).then((matches) => {
      if (!active) return;
      suggested.current = { text: debouncedSearch, matches };
      setSuggestions(matches.slice(0, 6));
      setActiveSuggestion(-1);
    }).catch(() => {
      if (active) setSuggestions([]);
    });
    return () => { active = false; };
  }, [debouncedSearch]);

  const chooseSuggestion = (item) => {
    navigate(item.type === 'accessory' ? `/accessories/${item.id}` : `/products/${item.id}`);
    setSearch('');
    setSearchFocused(false);
    setActiveSuggestion(-1);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'Escape') {
      setSearchFocused(false);
      setActiveSuggestion(-1);
      return;
    }
    if (!suggestions.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      // Reopens the list after a pick or Escape while the box kept focus.
      setSearchFocused(true);
      setActiveSuggestion((current) => (current + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      if (!searchFocused) return;
      event.preventDefault();
      setActiveSuggestion((current) => (
        current <= 0 ? suggestions.length - 1 : current - 1
      ));
    } else if (event.key === 'Enter' && searchFocused && activeSuggestion >= 0) {
      event.preventDefault();
      chooseSuggestion(suggestions[activeSuggestion]);
    }
  };

  // "tai nghe" is sold among the accessories only, so it opens that page; anything else opens the phones.
  const submitSearch = async (event) => {
    event.preventDefault();
    const text = search.trim();
    const submission = ++lastSubmission.current;
    trackEvent('search', { query_length: text.length });
    setSearchFocused(false);
    setMobileOpen(false);
    const known = suggested.current.text === text ? suggested.current.matches : null;
    const matches = known || (text ? await findMatches(text).catch(() => []) : []);
    if (submission !== lastSubmission.current) return;
    const accessoriesOnly = matches.length > 0 && matches.every((item) => item.type === 'accessory');
    navigate(`${accessoriesOnly ? '/accessories' : '/products'}?q=${encodeURIComponent(text)}`);
  };

  return (
    <>
      <div className="topbar">
        <div className="container topbar-inner">
          <div className="topbar-marquee">
            <span><i />Miễn phí vận chuyển đơn từ <strong>10 triệu</strong></span>
            <span><i />Thanh toán COD hoặc chuyển khoản VietQR</span>
            <span><i />Trợ lý AI tư vấn 24/7</span>
          </div>
          <div className="topbar-links">
            <Link to="/order-lookup">Tra cứu đơn</Link>
            <span><FiPhoneCall /> Hotline: <strong>{settings.hotline}</strong></span>
          </div>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-main">
          <button
            className="mobile-menu-button"
            onClick={() => setMobileOpen(true)}
            aria-label="Mở menu"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
          >
            <FiMenu />
          </button>
          <StoreBrand />
          <nav className="desktop-nav" aria-label="Điều hướng chính">
            <NavLink to="/" end>Trang chủ</NavLink>
            <NavLink to="/products">Điện thoại</NavLink>
            <NavLink to="/accessories">Phụ kiện</NavLink>
            <NavLink to="/compare">So sánh</NavLink>
            <NavLink to="/reviews">Đánh giá</NavLink>
            <NavLink to="/contact">Liên hệ</NavLink>
            {user?.role === 'admin' && <NavLink to="/admin/dashboard">Quản trị</NavLink>}
          </nav>
          <form
            className="header-search"
            onSubmit={submitSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={(event) => {
              // Focus moving inside the search form (e.g. to the search button) keeps the list open.
              if (event.currentTarget.contains(event.relatedTarget)) return;
              setTimeout(() => setSearchFocused(false), 120);
            }}
          >
            <button type="submit" className="header-search-submit" aria-label="Tìm kiếm"><FiSearch /></button>
            <input
              role="combobox"
              aria-label="Tìm kiếm sản phẩm"
              aria-autocomplete="list"
              aria-controls="header-search-suggestions"
              aria-expanded={searchFocused && debouncedSearch.length >= 2}
              aria-activedescendant={activeSuggestion >= 0 ? `header-suggestion-${activeSuggestion}` : undefined}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                // Typing again always shows the list, and Enter searches the text until an arrow key picks a row.
                setSearchFocused(true);
                setActiveSuggestion(-1);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Bạn cần tìm điện thoại nào?"
            />
            {searchFocused && debouncedSearch.length >= 2 && (
              <div className="search-suggestions" id="header-search-suggestions" role="listbox">
                {suggestions.length ? suggestions.map((item) => (
                  <button
                    type="button"
                    key={`${item.type}-${item.id}`}
                    id={`header-suggestion-${suggestions.indexOf(item)}`}
                    role="option"
                    aria-selected={suggestions.indexOf(item) === activeSuggestion}
                    // Options are reached with the arrow keys (aria-activedescendant), not with Tab.
                    tabIndex={-1}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => chooseSuggestion(item)}
                  >
                    <img src={item.image} alt="" />
                    <span><strong>{item.name}</strong><small>{item.brand} · {formatCurrency(item.price)}</small></span>
                  </button>
                )) : <p>Không tìm thấy sản phẩm phù hợp.</p>}
              </div>
            )}
          </form>
          <div className="header-actions">
            <Link className="header-action favorite-action" to="/favorites" aria-label="Yêu thích" title="Yêu thích">
              <FiHeart />
              {wishlistCount > 0 && <b>{wishlistCount}</b>}
            </Link>
            <Link className="header-action cart-action" to="/cart" aria-label={`Giỏ hàng, ${cartCount} sản phẩm`} title="Giỏ hàng">
              <FiShoppingBag />
              {cartCount > 0 && <b>{cartCount}</b>}
            </Link>
            {isAuthenticated && user?.role !== 'admin' && <NotificationBell />}
            {isAuthenticated ? (
              <>
                <Link className="header-account is-signed-in" to="/account" title="Tài khoản của tôi">
                  <span className="header-avatar" aria-hidden="true">{initialOf(user)}</span>
                  <span className="header-account-name">{shortName(user)}</span>
                </Link>
                <button type="button" className="header-action nav-logout" onClick={logout} aria-label="Đăng xuất" title="Đăng xuất">
                  <FiLogOut />
                </button>
              </>
            ) : (
              <Link className="header-account" to="/login">
                <FiUser /> <span>Đăng nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>
      <AccessibleDialog
        open={mobileOpen}
        title="Menu điều hướng"
        id="mobile-navigation-drawer"
        className="mobile-drawer open"
        initialFocusRef={mobileCloseRef}
        onClose={() => setMobileOpen(false)}
      >
        <div className="mobile-drawer-header">
          <StoreBrand onClick={() => setMobileOpen(false)} />
          <button ref={mobileCloseRef} onClick={() => setMobileOpen(false)} aria-label="Đóng menu"><FiX /></button>
        </div>
        <form className="mobile-search" onSubmit={submitSearch}>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm sản phẩm..." aria-label="Tìm kiếm sản phẩm" />
          <button type="submit" aria-label="Tìm kiếm"><FiSearch /></button>
        </form>
        <nav aria-label="Điều hướng di động">
          <NavLink to="/" onClick={() => setMobileOpen(false)}>Trang chủ</NavLink>
          <NavLink to="/products" onClick={() => setMobileOpen(false)}>Điện thoại</NavLink>
          <NavLink to="/accessories" onClick={() => setMobileOpen(false)}>Phụ kiện</NavLink>
          <NavLink to="/compare" onClick={() => setMobileOpen(false)}>So sánh sản phẩm</NavLink>
          <NavLink to="/reviews" onClick={() => setMobileOpen(false)}>Đánh giá</NavLink>
          <NavLink to="/favorites" onClick={() => setMobileOpen(false)}>Sản phẩm yêu thích ({wishlistCount})</NavLink>
          <NavLink to="/contact" onClick={() => setMobileOpen(false)}>Liên hệ</NavLink>
          <NavLink to={isAuthenticated ? '/account' : '/login'} onClick={() => setMobileOpen(false)}>
            {isAuthenticated ? 'Tài khoản của tôi' : 'Đăng nhập'}
          </NavLink>
          {user?.role === 'admin' && <NavLink to="/admin/dashboard">Quản trị</NavLink>}
          {isAuthenticated && (
            <button
              type="button"
              className="mobile-drawer-logout"
              onClick={() => {
                setMobileOpen(false);
                logout();
              }}
            >
              Đăng xuất
            </button>
          )}
        </nav>
      </AccessibleDialog>
    </>
  );
}
