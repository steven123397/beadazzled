import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { Tooltip } from './tooltip';

// The adapter renders Arc's Radix-backed Tooltip: hover/focus handlers live on
// the trigger element itself (they used to live on our wrapper span), and the
// open delay is Arc's fixed 250ms. The assertions below keep the same
// behavioural contract (delay, aria-describedby wiring, Escape dismissal)
// through that trigger.
afterEach(() => {
  vi.useRealTimers();
});

test('the hint appears after the delay on hover and hides on leave', () => {
  vi.useFakeTimers();
  render(
    <Tooltip label="Collapse sidebar">
      <button type="button">Trigger</button>
    </Tooltip>
  );
  const trigger = screen.getByRole('button', { name: 'Trigger' });

  // Radix opens hover tooltips from pointermove on the trigger.
  fireEvent.pointerMove(trigger, { pointerType: 'mouse' });
  expect(screen.queryByRole('tooltip')).toBeNull();

  act(() => {
    vi.advanceTimersByTime(300);
  });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Collapse sidebar');

  // Radix hoverable content closes once the pointer leaves the trigger and
  // moves outside the grace area between trigger and bubble.
  fireEvent.pointerLeave(trigger, { pointerType: 'mouse' });
  fireEvent.pointerMove(document.body, { pointerType: 'mouse', clientX: 400, clientY: 400 });
  // Radix keeps the content mounted through its exit animation.
  act(() => {
    vi.advanceTimersByTime(300);
  });
  expect(screen.queryByRole('tooltip')).toBeNull();
});

test('focus shows the hint and wires aria-describedby to it', () => {
  vi.useFakeTimers();
  render(
    <Tooltip label="Collapse sidebar">
      <button type="button">Trigger</button>
    </Tooltip>
  );
  const trigger = screen.getByRole('button', { name: 'Trigger' });

  fireEvent.focus(trigger);
  act(() => {
    vi.advanceTimersByTime(300);
  });

  const tooltip = screen.getByRole('tooltip');
  expect(tooltip.id).not.toBe('');
  expect(trigger).toHaveAttribute('aria-describedby', tooltip.id);
});

test('escape dismisses the hint', () => {
  vi.useFakeTimers();
  render(
    <Tooltip label="Collapse sidebar">
      <button type="button">Trigger</button>
    </Tooltip>
  );
  const trigger = screen.getByRole('button', { name: 'Trigger' });

  fireEvent.focus(trigger);
  act(() => {
    vi.advanceTimersByTime(300);
  });
  expect(screen.getByRole('tooltip')).toBeInTheDocument();

  fireEvent.keyDown(trigger, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).toBeNull();
});
