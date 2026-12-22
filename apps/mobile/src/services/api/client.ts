import { ENV } from '../../config/env';
import { ApiError, getHttpError } from './api-error';

type HttpMethod =
  | 'GET'
  | 'POST'
  | 'PUT'
  | 'PATCH'
  | 'DELETE';

export type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  credentials?: RequestCredentials;
};

export class ApiClient {
  constructor(
    private readonly baseUrl: string | null,
    private readonly timeout: number = 15000,
  ) {}

  async request(
    path: string,
    options: RequestOptions = {},
  ): Promise<unknown> {
    if (!this.baseUrl) {
      throw new ApiError(
        'CONFIGURATION',
        'The API URL is not configured.',
      );
    }

    if (!path.startsWith('/') || path.startsWith('//')) {
      throw new ApiError(
        'CONFIGURATION',
        'Invalid API path.',
      );
    }

    const url = new URL(`${this.baseUrl}${path}`);

    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new ApiError(
        'CONFIGURATION',
        'Invalid API origin.',
      );
    }

    const controller = new AbortController();

    let timedOut = false;

    const cancel = () => controller.abort();

    options.signal?.addEventListener('abort', cancel, {
      once: true,
    });

    if (options.signal?.aborted) {
      controller.abort();
    }

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeout);

    try {
      const response = await fetch(url.toString(), {
        method: options.method ?? 'GET',
        credentials: options.credentials ?? 'omit',
        headers: {
          Accept: 'application/json',
          ...(options.body !== undefined
            ? { 'Content-Type': 'application/json' }
            : {}),
          ...options.headers,
        },
        body:
          options.body !== undefined
            ? JSON.stringify(options.body)
            : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        throw getHttpError(response.status);
      }

      if (response.status === 204) {
        return undefined;
      }

      const content = await response.text();

      if (!content) {
        return undefined;
      }

      try {
        return JSON.parse(content) as unknown;
      } catch {
        throw new ApiError(
          'INVALID_RESPONSE',
          'The server returned invalid JSON.',
        );
      }
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }

      if (timedOut) {
        throw new ApiError(
          'TIMEOUT',
          'The request timed out.',
        );
      }

      if (controller.signal.aborted) {
        throw new ApiError(
          'CANCELLED',
          'The request was cancelled.',
        );
      }

      throw new ApiError(
        'NETWORK',
        'Unable to connect to the server.',
      );
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', cancel);
    }
  }

  get(path: string, options: RequestOptions = {}) {
    return this.request(path, {
      ...options,
      method: 'GET',
    });
  }

  post(
    path: string,
    body: unknown,
    options: RequestOptions = {},
  ) {
    return this.request(path, {
      ...options,
      method: 'POST',
      body,
    });
  }

  patch(
    path: string,
    body: unknown,
    options: RequestOptions = {},
  ) {
    return this.request(path, {
      ...options,
      method: 'PATCH',
      body,
    });
  }

  delete(path: string, options: RequestOptions = {}) {
    return this.request(path, {
      ...options,
      method: 'DELETE',
    });
  }
}

export const apiClient = new ApiClient(
  ENV.apiUrl,
  ENV.requestTimeout,
);
