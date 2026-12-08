import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { ConfirmDialog } from './confirm-dialog';

function renderDialog() {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmDialog
      title="Remove workspace?"
      confirmLabel="Remove"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      This cannot be undone.
    </ConfirmDialog>
  );
  return { onConfirm, onCancel };
}

test('confirm runs the confirmed action', () => {
  const { onConfirm, onCancel } = renderDialog();

  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
});

test('cancel button routes through onCancel', () => {
  const first = renderDialog();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(first.onCancel).toHaveBeenCalledTimes(1);
});

test('Escape routes through onCancel', () => {
  const { onCancel } = renderDialog();

  fireEvent.keyDown(document, { key: 'Escape' });

  expect(onCancel).toHaveBeenCalled();
});
