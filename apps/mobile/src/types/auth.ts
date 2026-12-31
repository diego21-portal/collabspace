export interface AuthUser {
    id: string,
    email: string,
    displayName: string,

}

export interface LoginCredentials {
    email: string,
    password: string,
}

export interface RegisterCredentials extends LoginCredentials {
    displayName: string,
}

export interface NativeSession {
    user: AuthUser,
    token: string,
}

export type AuthStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'unavailable';