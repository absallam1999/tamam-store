/**
 * API Configuration — Tamam Store Dashboard
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const withQuery = (
  path: string,
  params?: Record<string, string | number | boolean | null | undefined>,
): string => {
  if (!params) return path;
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.append(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `${path}?${qs}` : path;
};

export const ENDPOINTS = {
  // ═══════════════════════════════════════════════════════════════════
  // AUTHENTICATION
  // ═══════════════════════════════════════════════════════════════════
  AUTH: {
    LOGIN: "/api/auth/login",
    REFRESH_TOKEN: "/api/auth/refresh",
    SOCIAL_LOGIN: "/api/auth/social-login",

    SEND_OTP: "/api/auth/otp/send",
    VERIFY_OTP: "/api/auth/otp/verify",

    REGISTER_SEND_OTP: "/api/auth/register/send-otp",
    REGISTER_VERIFY_OTP: "/api/auth/register/verify-otp",

    CHANGE_PASSWORD: "/api/auth/change-password",
    LOGOUT: "/api/auth/logout",
  },

  // ═══════════════════════════════════════════════════════════════════
  // ONBOARDING
  // ═══════════════════════════════════════════════════════════════════
  ONBOARDING: {
    SUBMIT: "/api/onboarding/store",
  },

  // ═══════════════════════════════════════════════════════════════════
  // MEDIA / FILES
  // ═══════════════════════════════════════════════════════════════════
  FILES: {
    LIST: "/api/media",
    BY_ID: (mediaId: string) => `/api/media/${mediaId}`,
    UPLOAD: "/api/media/upload",
    UPLOAD_WITH_CATEGORY: (category: string, entityId?: string) =>
      withQuery("/api/media/upload", { category, entityId }),
    UPLOAD_MULTIPLE: "/api/media/upload-multiple",
    DELETE: (mediaId: string) => `/api/media/${mediaId}`,

    CATEGORIES: {
      STORE_LOGOS: "StoreLogo",
      STORE_COVERS: "StoreCover",
      STORE_MENU_COVER: "StoreMenuCover",
      CATEGORY: "Category",
      PRODUCT_IMAGES: "Product",
      BANNER: "Banner",
      CHAT_ATTACHMENT: "ChatAttachment",
      PAYMENT_PROOF: "PaymentProof",
      STORE_DOCUMENT: "StoreDocument",
      GENERAL: "General",
    } as const,
  },

  // ═══════════════════════════════════════════════════════════════════
  // STORE OWNER — Profile, Availability, Delivery Settings, Assets
  // ═══════════════════════════════════════════════════════════════════
  STORE: {
    DASHBOARD: "/api/store/dashboard",

    PROFILE: "/api/store/profile",
    TOGGLE_OPEN: "/api/store/profile/open",
    TOGGLE_BUSY: "/api/store/profile/busy",

    ACCEPTS_SCHEDULED_ORDERS: "/api/store/profile/accepts-scheduled-orders",

    LOGO: "/api/store/profile/logo",
    COVER: "/api/store/profile/cover",

    AVAILABILITY: "/api/store/availability",
    CLOSE: "/api/store/close",
    REOPEN: "/api/store/reopen",
    DELIVERY_SETTINGS: "/api/store/delivery-settings",

    // ── Store Type Applications ────────────────────────────────────
    TYPE_APPLICATIONS: "/api/store/type-applications",
    REQUEST_TYPE: "/api/store/type-applications",
    CANCEL_TYPE_APPLICATION: (mappingId: string) =>
      `/api/store/type-applications/${mappingId}`,

    TYPES_AVAILABLE: "/api/store-types/active",
    TYPES_BY_CATEGORY: (categoryId: string) =>
      `/api/store-types/active?categoryId=${categoryId}`,
    TYPES_GROUPED: "/api/store-types/grouped-by-category",
    CATEGORIES_AVAILABLE: "/api/browse/store-categories",

    // ── Menu Categories ────────────────────────────────────────────
    MENU_CATEGORIES: "/api/store/menu-categories",
    MENU_CATEGORY_BY_ID: (id: string) => `/api/store/menu-categories/${id}`,
    MENU_CATEGORY_TOGGLE: (id: string) =>
      `/api/store/menu-categories/${id}/toggle`,

    // ── Products ───────────────────────────────────────────────────
    PRODUCTS: "/api/store/products",
    PRODUCT_BY_ID: (id: string) => `/api/store/products/${id}`,
    PRODUCT_AVAILABILITY: (id: string) =>
      `/api/store/products/${id}/availability`,
    PRODUCT_FEATURED: (id: string) => `/api/store/products/${id}/featured`,
    PRODUCT_DISCOUNT: (id: string) => `/api/store/products/${id}/discount`,
    PRODUCT_HANDLING_PROFILE: (id: string) =>
      `/api/store/products/${id}/handling-profile`,
    PRODUCT_IMAGE: (id: string) => `/api/store/products/${id}/image`,

    // ── Product Options ────────────────────────────────────────────
    PRODUCT_OPTIONS_CREATE: (productId: string) =>
      `/api/store/products/${productId}/options`,
    PRODUCT_OPTION_BY_ID: (optionId: string) =>
      `/api/store/product-options/${optionId}`,
    PRODUCT_OPTION_VALUES_CREATE: (optionId: string) =>
      `/api/store/product-options/${optionId}/values`,

    // ── Product Option Values ──────────────────────────────────────
    PRODUCT_OPTION_VALUE_BY_ID: (valueId: string) =>
      `/api/store/product-option-values/${valueId}`,
    PRODUCT_OPTION_VALUE_SET_DEFAULT: (valueId: string) =>
      `/api/store/product-option-values/${valueId}/default`,

    // ── Offers ─────────────────────────────────────────────────────
    OFFERS: "/api/store/offers",
    OFFER_BY_ID: (offerId: string) => `/api/store/offers/${offerId}`,
    OFFER_TOGGLE: (offerId: string) => `/api/store/offers/${offerId}/toggle`,
    OFFER_ADD_PRODUCT: (offerId: string) =>
      `/api/store/offers/${offerId}/products`,
    OFFER_REMOVE_PRODUCT: (offerId: string, productId: string) =>
      `/api/store/offers/${offerId}/products/${productId}`,

    // ── Coupons ────────────────────────────────────────────────────
    COUPONS: "/api/store/coupons",
    COUPON_BY_ID: (couponId: string) => `/api/store/coupons/${couponId}`,
    COUPON_TOGGLE: (couponId: string) =>
      `/api/store/coupons/${couponId}/toggle`,

    // ── Opening Hours ──────────────────────────────────────────────
    OPENING_HOURS: "/api/store/opening-hours",
    OPENING_HOUR_BY_ID: (id: string) => `/api/store/opening-hours/${id}`,

    // ── Commissions ────────────────────────────────────────────────
    COMMISSIONS: "/api/store/commissions",
    COMMISSIONS_SUMMARY: "/api/store/commissions/summary",

    // ── Reviews ────────────────────────────────────────────────────
    REVIEWS: "/api/store/reviews",
    REVIEW_REPLY: (reviewId: string) => `/api/store/reviews/${reviewId}/reply`,
  },

  // ═══════════════════════════════════════════════════════════════════
  // STORE OWNER — Orders
  // ═══════════════════════════════════════════════════════════════════
  STORE_ORDERS: {
    LIST: "/api/store/orders",
    STATS: "/api/store/orders/stats",
    BY_ID: (orderId: string) => `/api/store/orders/${orderId}`,

    ACCEPT: (orderId: string) => `/api/store/orders/${orderId}/accept`,
    REJECT: (orderId: string) => `/api/store/orders/${orderId}/reject`,
    ALTERNATIVES: (orderId: string) =>
      `/api/store/orders/${orderId}/alternatives`,
    CANCEL: (orderId: string) => `/api/store/orders/${orderId}/cancel`,

    PREPARATION_START: (orderId: string) =>
      `/api/store/orders/${orderId}/preparation/start`,
    PREPARING: (orderId: string) => `/api/store/orders/${orderId}/preparing`,
    PREPARATION_DELAY: (orderId: string) =>
      `/api/store/orders/${orderId}/preparation/delay`,

    READY: (orderId: string) => `/api/store/orders/${orderId}/ready`,
    READY_FOR_DRIVER: (orderId: string) =>
      `/api/store/orders/${orderId}/ready-for-driver`,
    CONFIRM_PICKUP: (orderId: string) =>
      `/api/store/orders/${orderId}/pickup/confirm`,
    COMPLETE_PICKUP: (orderId: string) =>
      `/api/store/orders/${orderId}/complete-pickup`,

    DELIVERY_START: (orderId: string) =>
      `/api/store/orders/${orderId}/delivery/start`,
    DELIVERY_COMPLETE: (orderId: string) =>
      `/api/store/orders/${orderId}/delivery/complete`,
    DELIVERY_REPORT_ISSUE: (orderId: string) =>
      `/api/store/orders/${orderId}/delivery/report-issue`,
  },

  // ═══════════════════════════════════════════════════════════════════
  // PUBLIC BROWSE (no auth)
  // ═══════════════════════════════════════════════════════════════════
  BROWSE: {
    STORE_CATEGORIES: "/api/browse/store-categories",
    PUBLIC_STORE_CATEGORIES: "/api/store-categories",
    PUBLIC_STORE_CATEGORIES_WITH_TYPES: "/api/store-categories/with-types",
    PUBLIC_STORE_TYPES: "/api/store-types",

    STORES_NEARBY: "/api/browse/stores/nearby",
    STORES_SEARCH: "/api/browse/stores/search",
    STORES_FEATURED: "/api/browse/stores/featured",
    OFFERS: "/api/browse/offers",

    CITIES_BROWSE: "/api/cities/browse",
    CITIES_LOOKUP: "/api/cities/lookup",

    STORE_TYPES_ACTIVE: "/api/store-types/active",
    STORE_TYPES_GROUPED: "/api/store-types/grouped-by-category",
    STORE_TYPES_POPULAR: "/api/store-types/popular",

    PRODUCTS_BY_STORE: (
      storeId: string,
      query?: {
        MenuCategoryId?: string;
        IsAvailable?: boolean;
        IsFeatured?: boolean;
        Search?: string;
        SortBy?: string;
        PageIndex?: number;
        PageSize?: number;
      },
    ) => withQuery(`/api/products/by-store/${storeId}`, query),

    PRODUCTS_BY_CATEGORY: (
      menuCategoryId: string,
      query?: {
        IsAvailable?: boolean;
        IsFeatured?: boolean;
        Search?: string;
        SortBy?: string;
        PageIndex?: number;
        PageSize?: number;
      },
    ) => withQuery(`/api/products/by-category/${menuCategoryId}`, query),

    PRODUCT_DETAIL: (productId: string) => `/api/products/${productId}`,

    REVIEWS_STORE: (storeId: string, pageIndex = 1, pageSize = 20) =>
      withQuery(`/api/reviews/stores/${storeId}`, { pageIndex, pageSize }),

    REVIEWS_DRIVER: (driverId: string, pageIndex = 1, pageSize = 20) =>
      withQuery(`/api/reviews/drivers/${driverId}`, { pageIndex, pageSize }),
  },

  // ═══════════════════════════════════════════════════════════════════
  // NOTIFICATIONS
  // ═══════════════════════════════════════════════════════════════════
  NOTIFICATIONS: {
    LIST: "/api/notifications",
    UNREAD_COUNT: "/api/notifications/unread-count",
    BY_ID: (id: string) => `/api/notifications/${id}`,
    MARK_READ: (id: string) => `/api/notifications/${id}/read`,
    MARK_ALL_READ: "/api/notifications/read-all",
    DELETE: (id: string) => `/api/notifications/${id}`,
    PREFERENCES: "/api/notifications/preferences",
  },

  // ═══════════════════════════════════════════════════════════════════
  // WALLET (Balance, Top-Up, Withdrawals)
  // ═══════════════════════════════════════════════════════════════════
  WALLET: {
    SUMMARY: "/api/wallet",
    TRANSACTIONS: "/api/wallet/transactions",
    TRANSACTION_BY_ID: (id: string) => `/api/wallet/transactions/${id}`,

    WITHDRAWALS: "/api/wallet/withdrawals",
    WITHDRAWAL_BY_ID: (id: string) => `/api/wallet/withdrawals/${id}`,

    PAYMENT_NUMBERS: "/api/wallet/payment-numbers",
    TOPUP: "/api/wallet/topup",
    TOPUP_BY_ID: (id: string) => `/api/wallet/topup/${id}`,
  },

  // ═══════════════════════════════════════════════════════════════════
  // CHAT
  // ═══════════════════════════════════════════════════════════════════
  CHAT: {
    CONVERSATIONS: "/api/chat",
    CONVERSATION_BY_ID: (id: string) => `/api/chat/${id}`,
    MESSAGES: (id: string) => `/api/chat/${id}/messages`,
    SEND_ATTACHMENT: (id: string) => `/api/chat/${id}/messages/attachment`,
    UPLOAD_ONLY: (id: string) => `/api/chat/${id}/attachments`,
    MARK_READ: (id: string) => `/api/chat/${id}/read`,
    CLOSE: (id: string) => `/api/chat/${id}/close`,
    UNREAD_COUNT: "/api/chat/unread-count",
  },
} as const;

export const getApiUrl = (endpoint: string): string => {
  if (import.meta.env.DEV) return endpoint;
  return `${API_BASE_URL}${endpoint}`;
};

export const isDev = import.meta.env.DEV;
export const isProd = import.meta.env.PROD;
