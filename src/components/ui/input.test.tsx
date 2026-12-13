import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { Input, Textarea } from './input';

test('a search field keeps layout, focus and native events on a single control', () => {
  const ref = createRef<HTMLInputElement>();
  const onChange = vi.fn();
  const { container } = render(
    <Input ref={ref} type="search" aria-label="Search" className="flex-1" onChange={onChange} />
  );
  const field = screen.getByRole('searchbox', { name: 'Search' });
  expect(container.firstElementChild).toBe(field);
  expect(ref.current).toBe(field);
  expect(field).toHaveClass('flex-1');
  fireEvent.change(field, { target: { value: 'ticket' } });
  expect(onChange).toHaveBeenCalledOnce();
});

test('the multiline editor preserves native error and description attributes', () => {
  render(
    <Textarea
      aria-label="Description"
      aria-invalid="true"
      aria-describedby="hint"
      rows={12}
      disabled
    />
  );
  const field = screen.getByRole('textbox', { name: 'Description' });
  expect(field).toBeDisabled();
  expect(field).toHaveAttribute('aria-invalid', 'true');
  expect(field).toHaveAttribute('aria-describedby', 'hint');
  expect(field).toHaveAttribute('rows', '12');
});
