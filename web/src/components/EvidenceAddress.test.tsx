import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import EvidenceAddress from './EvidenceAddress';
import { addressLabel } from '../utils/evidencePresentation';

afterEach(cleanup);
it('keeps credentials and query data out of the summary and copies the unmodified original', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  const url = 'https://reader:private@example.test:8443/api/items?payload=' + 'arbitrary%20data'.repeat(500) + '#fragment';
  const { container } = render(<EvidenceAddress value={url} />);
  expect(screen.getByText('https://example.test:8443/api/items')).toBeVisible();
  expect(container.textContent).not.toContain('private');
  expect(container.querySelector('a')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '复制地址' }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(url));
  fireEvent.click(screen.getByRole('button', { name: '完整地址' }));
  expect(container.querySelector('pre')?.textContent).toBe(url);
  fireEvent.click(screen.getByRole('button', { name: '收起地址' }));
  expect(container.querySelector('pre')).toBeNull();
});
it('handles relative targets, IPs, long paths and invalid captures without rendering opaque URIs', () => {
  expect(addressLabel('/api/items?payload=private')).toBe('/api/items');
  expect(addressLabel('172.20.0.1')).toBe('172.20.0.1');
  expect(addressLabel('https://[invalid')).toBe('地址格式未识别，请查看原始记录');
  expect(addressLabel('data:text/plain,private')).toBe('地址保存在原始记录中');
  expect(addressLabel('https://example.test/' + 'segment/'.repeat(200)).length).toBeLessThanOrEqual(96);
});
