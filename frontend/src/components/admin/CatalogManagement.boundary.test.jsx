import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CatalogManagement from './CatalogManagement';

const inventory = vi.hoisted(() => ({ getInventory: vi.fn() }));
vi.mock('../../api/adminApi', () => ({ adminApi: inventory }));

vi.mock('./ProductFormModal', () => ({ default: () => null }));
vi.mock('../common/ConfirmModal', () => ({ default: () => null }));
vi.mock('../common/Loading', () => ({ default: () => <div>Loading</div> }));
vi.mock('./DataTable', () => ({
  default: ({ rows }) => <div data-testid="rows">{rows.map((item) => <span key={item.id}>{item.name}</span>)}</div>,
}));

const DAY = 24 * 60 * 60 * 1000;
const renderAt = (api, url = '/admin/products', kind = 'product') => render(
  <MemoryRouter initialEntries={[url]}><CatalogManagement api={api} kind={kind} /></MemoryRouter>,
);
const catalogApi = (items) => ({ getAll: vi.fn(), getAllAdmin: vi.fn().mockResolvedValue(items), create: vi.fn(), update: vi.fn(), remove: vi.fn() });

describe('CatalogManagement adapter boundary', () => {
  afterEach(cleanup);

  it('loads the explicit admin catalog surface, including inactive items', async () => {
    const api = {
      getAll: vi.fn(),
      getAllAdmin: vi.fn().mockResolvedValue([
        { id: 'active-product', name: 'Active product', brand: 'Brand', status: 'active', stock: 1 },
        { id: 'inactive-product', name: 'Inactive product', brand: 'Brand', status: 'inactive', stock: 1 },
      ]),
      create: vi.fn(), update: vi.fn(), remove: vi.fn(),
    };

    renderAt(api);

    expect(await screen.findByText('Inactive product')).toBeInTheDocument();
    expect(api.getAllAdmin).toHaveBeenCalledTimes(1);
    expect(api.getAll).not.toHaveBeenCalled();
  });

  // The dashboard cards open these views with ?view=slow / ?view=new.
  it('shows only slow stock of its own kind, most stock first, when opened from the dashboard', async () => {
    inventory.getInventory.mockResolvedValue({
      slowStock: {
        items: [
          { id: 'slow-small', type: 'product', lastSoldAt: null },
          { id: 'slow-big', type: 'product', lastSoldAt: '2026-10-01T00:00:00.000Z' },
          { id: 'fast', type: 'accessory', lastSoldAt: null },
        ],
      },
    });
    const api = catalogApi([
      { id: 'slow-small', name: 'Tồn ít', brand: 'A', status: 'active', stock: 3 },
      { id: 'slow-big', name: 'Tồn nhiều', brand: 'A', status: 'active', stock: 40 },
      { id: 'fast', name: 'Bán chạy', brand: 'A', status: 'active', stock: 9 },
    ]);

    renderAt(api, '/admin/products?view=slow');

    await waitFor(() => expect(screen.getByTestId('rows').textContent).toBe('Tồn nhiềuTồn ít'));
    expect(screen.getByLabelText('Lọc tồn kho')).toHaveValue('slow');
    expect(screen.getByText(/2 mục hiển thị/)).toBeInTheDocument();
  });

  it('filters items added in the last 7 days and can go back to every item', async () => {
    const api = catalogApi([
      { id: 'old', name: 'Máy cũ', brand: 'A', status: 'active', stock: 3, createdAt: new Date(Date.now() - 30 * DAY).toISOString() },
      { id: 'new', name: 'Máy mới', brand: 'A', status: 'inactive', stock: 3, createdAt: new Date(Date.now() - DAY).toISOString() },
    ]);
    renderAt(api);
    await screen.findByText('Máy cũ');

    await userEvent.selectOptions(screen.getByLabelText('Lọc tồn kho'), 'new');
    expect(screen.getByTestId('rows').textContent).toBe('Máy mới');

    await userEvent.selectOptions(screen.getByLabelText('Lọc tồn kho'), '');
    expect(screen.getByTestId('rows').textContent).toBe('Máy cũMáy mới');
  });
});
