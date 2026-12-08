import { expect, test } from 'vitest';

import { STATUS_ORDER, statusText } from '@/lib/status';

const translate = (key: string): string => `translated:${key}`;

test('known statuses have translated labels', () => {
  for (const status of STATUS_ORDER) {
    expect(statusText(status, translate)).toBe(`translated:list.status.${status}`);
  }
});

test('an unknown status shows the raw value', () => {
  expect(statusText('mystery', translate)).toBe('mystery');
});

