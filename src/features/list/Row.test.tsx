import { fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import type { Issue } from '@/bindings/bd';
import { makeIssue, renderWithI18n } from '@/test/fixtures';

import { Row } from './Row';

function issue(overrides: Partial<Issue> = {}): Issue {
  return makeIssue('bza-42', {
    title: 'Fix scroll jank',
    priority: 0,
    issue_type: 'bug',
    assignee: 'ada',
    labels: ['ui', 'backend', 'perf'],
    ...overrides,
  });
}

function renderRow(overrides: Partial<Issue> = {}, focused = false, showType = true) {
  const onOpen = vi.fn();
  const onFocus = vi.fn();
  renderWithI18n(
    <Row
      issue={issue(overrides)}
      start={36}
      focused={focused}
      showType={showType}
      onOpen={onOpen}
      onFocus={onFocus}
    />
  );
  return { row: screen.getByRole('listitem'), onOpen, onFocus };
}

test('a row exposes status, id, title, priority, type, assignee and capped labels', () => {
  const { row } = renderRow();

  expect(row).toHaveAttribute('data-issue-id', 'bza-42');
  expect(screen.getByRole('img', { name: 'Open' })).toBeInTheDocument();
  expect(row).toHaveTextContent('bza-42');
  expect(row).toHaveTextContent('Fix scroll jank');
  expect(screen.getByRole('img', { name: 'P0' })).toBeInTheDocument();
  expect(row).toHaveTextContent('bug');
  expect(row).toHaveTextContent('ada');
  expect(row).toHaveTextContent('ui');
  expect(row).toHaveTextContent('backend');
  expect(row).not.toHaveTextContent('perf');
  expect(row).toHaveTextContent('+1');
});

test('the type column disappears when every visible ticket shares one type', () => {
  const { row } = renderRow({}, false, false);

  expect(row).not.toHaveTextContent('bug');
});

test('an unknown status shows its raw value instead of a blank cell', () => {
  renderRow({ status: 'mystery' });

  expect(screen.getByRole('img', { name: 'mystery' })).toBeInTheDocument();
});

test('an unassigned issue says so', () => {
  const { row } = renderRow({ assignee: undefined });

  expect(row).toHaveTextContent('Unassigned');
});

test('the focused row is selected and reachable by tab', () => {
  const { row } = renderRow({}, true);

  expect(row).toHaveAttribute('aria-current', 'true');
  expect(row).toHaveAttribute('data-focused', 'true');
  expect(row).toHaveAttribute('tabindex', '0');
  expect(row).toHaveClass('bg-[var(--accent-subtle)]');
});

test('clicking or focusing a row reports the issue', () => {
  const { row, onOpen, onFocus } = renderRow();

  fireEvent.click(row);
  fireEvent.focus(row);

  expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'bza-42' }));
  expect(onFocus).toHaveBeenCalledWith('bza-42');
});

test('the row is positioned at the virtualizer offset', () => {
  const { row } = renderRow();

  expect(row).toHaveStyle({ transform: 'translateY(36px)' });
});
