export const ROLES = ["host", "co_host", "admin", "super_admin", "guest"] as const;

export type Role = (typeof ROLES)[number];

/** The signed-in user, as `GET /auth/me` returns it. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: Role;
}

/** Sign-in form values; also the `POST /auth/login` request body. */
export interface Credentials {
  email: string;
  password: string;
  /** This browser, so the API can list signed-in devices (Account → Devices). Stayverz API only. */
  device?: { platform: "web"; fingerprint: string; name?: string };
}

/**
 * An authenticated session. The token is opaque to the frontend: it is kept in
 * the HttpOnly session cookie and sent to the API as a bearer token, never
 * exposed to browser JavaScript.
 */
export interface AuthSession {
  token: string;
  user: SessionUser;
  /**
   * Stayverz API only: the one-use refresh token (kept in its own HttpOnly cookie), and how many seconds the
   * access token lives. The sample-data sign-in leaves them out.
   */
  refreshToken?: string;
  expiresIn?: number;
  /** When the refresh token stops working (ISO time), so its cookie expires with it. */
  refreshExpiresAt?: string;
}
