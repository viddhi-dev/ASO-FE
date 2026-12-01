import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockFetch, renderWithQuery } from '@/test/render';
import { ApiStatus } from './ApiStatus';

describe('ApiStatus', () => {
  it('shows the API version when the health check succeeds', async () => {
    const fetchMock = mockFetch(200, { status: 'ok', version: '0.1.0' });
    renderWithQuery(<ApiStatus />);

    expect(await screen.findByText('API connected v0.1.0')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/health', expect.objectContaining({ method: 'GET' }));
  });

  it('shows offline when the API returns an error', async () => {
    mockFetch(503, { error: { code: 'SERVICE_UNAVAILABLE', message: 'down' } });
    renderWithQuery(<ApiStatus />);

    expect(await screen.findByText('API offline')).toBeInTheDocument();
  });

  it('shows offline when the API is unreachable', async () => {
    mockFetch(200, {}).mockRejectedValue(new TypeError('Failed to fetch'));
    renderWithQuery(<ApiStatus />);

    expect(await screen.findByText('API offline')).toBeInTheDocument();
  });
});
