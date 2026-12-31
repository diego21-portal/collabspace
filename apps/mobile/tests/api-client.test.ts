import {
  afterEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import { ApiClient } from '../src/services/api/client';

describe('ApiClient', () => {
  const client = new ApiClient(
    'https://api.example.com',
    1000,
  );

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('does not fetch when already cancelled', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    const controller = new AbortController();
    controller.abort();
    await expect(client.get('/test', { signal: controller.signal })).rejects.toMatchObject({ code: 'CANCELLED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('requests redirect rejection', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, status: 204 } as Response);
    await client.get('/test');
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.com/test', expect.objectContaining({ redirect: 'error' }));
  });

  it('rejects missing API configuration', async () => {
    const unconfigured = new ApiClient(null);

    await expect(
      unconfigured.get('/test'),
    ).rejects.toMatchObject({
      code: 'CONFIGURATION',
    });
  });

  it('rejects absolute URLs', async () => {
    await expect(
      client.get('https://example.com/test'),
    ).rejects.toMatchObject({
      code: 'CONFIGURATION',
    });
  });

  it('returns parsed JSON', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '{"success":true}',
    } as Response);

    await expect(client.get('/test')).resolves.toEqual({
      success: true,
    });
  });

  it('handles empty responses', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 204,
    } as Response);

    await expect(
      client.delete('/test'),
    ).resolves.toBeUndefined();
  });

  it('handles unauthorized responses', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 401,
    } as Response);

    await expect(
      client.get('/test'),
    ).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('handles network failures', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('Network failure'),
    );

    await expect(
      client.get('/test'),
    ).rejects.toMatchObject({
      code: 'NETWORK',
    });
  });

  it('handles invalid JSON', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => 'invalid-json',
    } as Response);

    await expect(
      client.get('/test'),
    ).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('serializes POST request bodies', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({
        ok: true,
        status: 201,
        text: async () => '{"created":true}',
      } as Response);

    await client.post('/test', { name: 'Example' });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/test',
      expect.objectContaining({
        method: 'POST',
        body: '{"name":"Example"}',
      }),
    );
  });
});
