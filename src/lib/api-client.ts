import { getApiUrl, ENDPOINTS } from "@/config/api";

// ═════════════════════════════════════════════════════════════════════
// Server envelope & ProblemDetails
// ═════════════════════════════════════════════════════════════════════
interface ServerEnvelope<T> {
  success: boolean;
  message?: string | null;
  data: T;
  errors?: string[];
}

interface ProblemDetailsPayload {
  title?: string | null;
  detail?: string | null;
  status?: number | null;
  errors?: Record<string, string[]> | string[] | null;
}

// ═════════════════════════════════════════════════════════════════════
// What this client returns
// ═════════════════════════════════════════════════════════════════════
export interface ApiResponse<T> {
  data: T;
  status: number;
  message?: string | null;
}

// ═════════════════════════════════════════════════════════════════════
// Typed error
// ═════════════════════════════════════════════════════════════════════
export class ApiError extends Error {
  readonly status: number;
  readonly errors: string[];

  constructor(message: string, status: number, errors: string[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

// ═════════════════════════════════════════════════════════════════════
// Query params & Request options
// ═════════════════════════════════════════════════════════════════════
export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface RequestOptions extends RequestInit {
  params?: QueryParams;
  skipAuth?: boolean;
}

type OptionsOrSkipAuth = boolean | Omit<RequestOptions, "method" | "body">;

function normalizeOptions(
  arg?: OptionsOrSkipAuth,
): Omit<RequestOptions, "method" | "body"> {
  if (typeof arg === "boolean") return { skipAuth: arg };
  return arg ?? {};
}

// ═════════════════════════════════════════════════════════════════════
// Storage
// ═════════════════════════════════════════════════════════════════════
const USER_DATA_KEY = "store-user-data";

const LEGACY_TOKEN_KEYS = [
  "store-access-token",
  "store-refresh-token",
  "token",
] as const;

let isRefreshing = false;
let failedQueue: Array<{
  resolve: () => void;
  reject: (reason?: unknown) => void;
}> = [];

function processQueue(error: unknown) {
  failedQueue.forEach((promise) => {
    if (error) promise.reject(error);
    else promise.resolve();
  });
  failedQueue = [];
}

function clearAllAuth() {
  try {
    localStorage.removeItem(USER_DATA_KEY);
    LEGACY_TOKEN_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage disabled — nothing to clear */
  }
}

// ═════════════════════════════════════════════════════════════════════
// CSRF
// ═════════════════════════════════════════════════════════════════════
function getCsrfToken(): string | null {
  try {
    const match = document.cookie.match(/(?:^|;\s*)tamam_csrf=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

// ═════════════════════════════════════════════════════════════════════
// Refresh
// ═════════════════════════════════════════════════════════════════════
async function refreshAccessToken(): Promise<void> {
  const csrf = getCsrfToken();

  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (csrf) headers["X-CSRF-Token"] = csrf;

  const response = await fetch(getApiUrl(ENDPOINTS.AUTH.REFRESH_TOKEN), {
    method: "POST",
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    throw new ApiError("Token refresh failed", response.status);
  }
  // Set-Cookie on the response rotates access / refresh / CSRF cookies
}

// ═════════════════════════════════════════════════════════════════════
// Client
// ═════════════════════════════════════════════════════════════════════
class ApiClient {
  private async request<T>(
    endpoint: string,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const { params, skipAuth, ...fetchOptions } = options;

    let url = getApiUrl(endpoint);

    if (params) {
      const usp = new URLSearchParams();
      for (const [key, value] of Object.entries(params)) {
        if (value === null || value === undefined || value === "") continue;
        usp.append(key, String(value));
      }
      const qs = usp.toString();
      if (qs) url += (url.includes("?") ? "&" : "?") + qs;
    }

    const isFormData = fetchOptions.body instanceof FormData;

    const headers: Record<string, string> = {
      Accept: "application/json, application/problem+json",
      ...((fetchOptions.headers as Record<string, string>) || {}),
    };

    if (
      !isFormData &&
      !headers["Content-Type"] &&
      fetchOptions.body !== undefined
    ) {
      headers["Content-Type"] = "application/json";
    }

    const method = (fetchOptions.method || "GET").toUpperCase();
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      const csrf = getCsrfToken();
      if (csrf) headers["X-CSRF-Token"] = csrf;
    }

    const config: RequestInit = {
      ...fetchOptions,
      headers,
      credentials: "include",
    };

    let response: Response;
    try {
      response = await fetch(url, config);
    } catch (error) {
      if (error instanceof TypeError && error.message === "Failed to fetch") {
        throw new ApiError("Network error: unable to reach the server", 0);
      }
      throw error;
    }

    if (response.status === 401 && !skipAuth) {
      // Explicit /refresh call returned 401
      if (endpoint === ENDPOINTS.AUTH.REFRESH_TOKEN) {
        clearAllAuth();
        throw new ApiError("Session expired. Please log in again.", 401);
      }

      // Another request is already refreshing
      if (isRefreshing) {
        try {
          await new Promise<void>((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          });

          // Cookies have been rotated by the refresh call
          const freshCsrf = getCsrfToken();
          if (freshCsrf) headers["X-CSRF-Token"] = freshCsrf;

          const retry = await fetch(url, { ...config, headers });
          return this.handleResponse<T>(retry);
        } catch {
          clearAllAuth();
          this.redirectToLogin();
          throw new ApiError("Session expired. Please log in again.", 401);
        }
      }

      // We become the refresher.
      isRefreshing = true;
      try {
        await refreshAccessToken();
        processQueue(null);

        const freshCsrf = getCsrfToken();
        if (freshCsrf) headers["X-CSRF-Token"] = freshCsrf;

        const retry = await fetch(url, { ...config, headers });
        return this.handleResponse<T>(retry);
      } catch (refreshError) {
        processQueue(refreshError);
        clearAllAuth();
        this.redirectToLogin();
        throw new ApiError("Session expired. Please log in again.", 401);
      } finally {
        isRefreshing = false;
      }
    }

    return this.handleResponse<T>(response);
  }

  // ═════════════════════════════════════════════════════════════════
  // Response handling
  // ═════════════════════════════════════════════════════════════════
  private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    if (response.status === 204 || response.status === 205) {
      return { data: null as T, status: response.status };
    }

    const text = await response.text();
    let parsed: unknown = null;

    if (text.trim()) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!response.ok) {
      const obj =
        parsed && typeof parsed === "object"
          ? (parsed as Partial<ServerEnvelope<unknown>> & ProblemDetailsPayload)
          : null;

      let errors: string[] = [];
      if (Array.isArray(obj?.errors)) {
        errors = obj.errors;
      } else if (
        obj?.errors &&
        typeof obj.errors === "object" &&
        !Array.isArray(obj.errors)
      ) {
        errors = Object.values(obj.errors as Record<string, string[]>).flat();
      }

      const message =
        obj?.message ||
        obj?.detail ||
        (errors.length > 0 ? errors.join(", ") : null) ||
        obj?.title ||
        (typeof parsed === "string" ? parsed : null) ||
        `HTTP ${response.status}`;

      throw new ApiError(message, response.status, errors);
    }

    if (
      parsed &&
      typeof parsed === "object" &&
      "success" in parsed &&
      "data" in parsed
    ) {
      const envelope = parsed as ServerEnvelope<T>;
      if (envelope.success === false) {
        throw new ApiError(
          envelope.message || envelope.errors?.join(", ") || "Request failed",
          response.status,
          envelope.errors ?? [],
        );
      }
      return {
        data: envelope.data,
        status: response.status,
        message: envelope.message,
      };
    }

    return { data: parsed as T, status: response.status };
  }

  private redirectToLogin() {
    const path = window.location.pathname;
    if (!path.includes("/auth/login") && !path.includes("/login")) {
      window.location.href = "/auth/login";
    }
  }

  // ═════════════════════════════════════════════════════════════════
  // Body serialization
  // ═════════════════════════════════════════════════════════════════
  private buildBody(body: unknown): BodyInit | undefined {
    if (body === undefined) return undefined;
    if (body instanceof FormData) return body;
    if (body instanceof Blob) return body;
    if (body instanceof URLSearchParams) return body;
    if (body instanceof ArrayBuffer) return body;
    if (typeof body === "string") return body;
    return JSON.stringify(body);
  }

  // ═════════════════════════════════════════════════════════════════
  // Public verbs
  // ═════════════════════════════════════════════════════════════════
  async get<T>(
    endpoint: string,
    params?: QueryParams,
    optionsOrSkipAuth?: OptionsOrSkipAuth,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "GET",
      params,
      ...normalizeOptions(optionsOrSkipAuth),
    });
  }

  async post<T>(
    endpoint: string,
    body?: unknown,
    optionsOrSkipAuth?: OptionsOrSkipAuth,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: this.buildBody(body),
      ...normalizeOptions(optionsOrSkipAuth),
    });
  }

  async put<T>(
    endpoint: string,
    body?: unknown,
    optionsOrSkipAuth?: OptionsOrSkipAuth,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: this.buildBody(body),
      ...normalizeOptions(optionsOrSkipAuth),
    });
  }

  async patch<T>(
    endpoint: string,
    body?: unknown,
    optionsOrSkipAuth?: OptionsOrSkipAuth,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "PATCH",
      body: this.buildBody(body),
      ...normalizeOptions(optionsOrSkipAuth),
    });
  }

  async delete<T>(
    endpoint: string,
    optionsOrSkipAuth?: OptionsOrSkipAuth,
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: "DELETE",
      ...normalizeOptions(optionsOrSkipAuth),
    });
  }
}

export const apiClient = new ApiClient();