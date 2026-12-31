export type ApiErrorCode =
  | 'CONFIGURATION'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'SERVER'
  | 'HTTP'
  | 'CANCELLED'
  | 'INVALID_RESPONSE';

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getHttpError(status: number): ApiError {
  switch (status) {
    case 400:
    case 422:
      return new ApiError(
        'VALIDATION',
        'The request contains invalid data.',
        status,
      );

    case 401:
      return new ApiError(
        'UNAUTHORIZED',
        'Authentication is required.',
        status,
      );

    case 403:
      return new ApiError(
        'FORBIDDEN',
        'You do not have permission.',
        status,
      );

    case 404:
      return new ApiError(
        'NOT_FOUND',
        'The requested resource was not found.',
        status,
      );

    default:
      return new ApiError(
        status >= 500 ? 'SERVER' : 'HTTP',
        'The request could not be completed.',
        status,
      );
  }
}
