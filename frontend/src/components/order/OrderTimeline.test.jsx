import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ORDER_TIMELINE } from '../../utils/orderStatus';
import OrderTimeline from './OrderTimeline';

describe('OrderTimeline', () => {
  afterEach(cleanup);

  // 29/12/2026: the fifth step ("Hoàn thành") fell to a second row of a four column grid.
  it('gives the grid one column per step and marks the steps reached', () => {
    const { container } = render(<OrderTimeline status="shipping" />);
    const timeline = container.querySelector('.order-timeline');
    expect(timeline.style.getPropertyValue('--steps')).toBe(String(ORDER_TIMELINE.length));
    expect(timeline.children).toHaveLength(ORDER_TIMELINE.length);
    expect(timeline.querySelectorAll('.active')).toHaveLength(3);
    expect(screen.getByText('Hoàn thành')).toBeInTheDocument();
  });
});
