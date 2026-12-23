import { apiClient } from "@/lib/api-client";
import { ENDPOINTS, withQuery } from "@/config/api";
import type {
  // Profile, Availability, Delivery Settings & Dashboard
  StoreProfileDto,
  UpdateStoreProfileDto,
  StoreDashboardDto,
  ToggleStoreOpenDto,
  ToggleStoreBusyDto,
  UpdateStoreImageDto,
  ChangeStoreAvailabilityDto,
  SetAcceptsScheduledOrdersDto,
  CloseStoreDto,
  StoreAvailabilityResultDto,
  StoreDeliverySettingsDto,
  UpdateStoreDeliverySettingsDto,

  // Store Types
  StoreTypeProfileDto,
  StoreTypeListDto,
  CategoryWithTypesDto,
  StoreCategoryDto,
  RequestStoreTypeRequest,

  // Menu Categories
  MenuCategoryDto,
  CreateMenuCategoryDto,
  UpdateMenuCategoryDto,

  // Products & Handling Profiles
  ProductDto,
  CreateProductDto,
  UpdateProductDto,
  SetProductAvailabilityDto,
  SetProductFeaturedDto,
  SetProductDiscountDto,
  UpsertProductHandlingProfileDto,
  UpdateProductImageRequest,

  // Options
  ProductOptionDto,
  ProductOptionValueDto,
  CreateProductOptionDto,
  CreateProductOptionValueDto,
  UpdateProductOptionDto,
  UpdateProductOptionValueDto,

  // Offers & Coupons
  OfferDto,
  CreateOfferDto,
  UpdateOfferDto,
  AddOfferProductRequest,
  StoreCouponDto,
  CreateCouponDto,
  UpdateCouponDto,

  // Orders
  StoreOrderDto,
  StoreOrderStatsDto,
  StoreOrderStatus,
  RejectStoreOrderDto,
  SubmitAlternativeItemDto,
  ReportPreparationDelayDto,
  StartStoreDeliveryDto,
  ReportStoreDeliveryIssueDto,
  CancelOrderRequest,

  // Opening Hours
  StoreOpeningHourDto,
  CreateStoreOpeningHourDto,
  UpdateStoreOpeningHourDto,

  // Commissions
  CommissionDto,
  CommissionQueryParams,
  StoreCommissionSummaryDto,

  // Reviews
  ReviewDto,
  ReplyToReviewRequest,

  // Wallet, PIN & Transfers
  WalletSummaryDto,
  WalletTransactionDto,
  WalletTransactionsQueryParams,
  WithdrawalDto,
  WithdrawalsQueryParams,
  RequestWithdrawalDto,
  PaymentNumberDto,
  SubmitTopUpRequestDto,
  TopUpRequestDto,
  TopUpFilterDto,

  // Notifications
  NotificationDto,
  NotificationFilterDto,
  UnreadCountDto,
  NotificationPreferencesDto,
  UpdateNotificationPreferencesDto,
  MarkAllAsReadResultDto,

  // Chat
  ConversationDto,
  ConversationCreatedDto,
  ConversationListItemDto,
  MessageDto,
  SendMessageDto,
  CreateConversationDto,
  CloseConversationDto,
  AttachmentUploadResultDto,
  ChatUnreadCountDto,
  MessageType,

  // Media / Files
  MediaPurpose,
  MediaUploadResultDto,
  MediaBulkResultDto,
  MediaInfoDto,
  MediaListResultDto,

  // Pagination & Cities
  CityListDto,
  PagedResult,
} from "@shared/types";

type QueryValue = string | number | boolean | null | undefined;

function toPascalParams(
  input: Record<string, unknown> | undefined,
  mapping: Array<[string, string]>,
): Record<string, QueryValue> | undefined {
  if (!input) return undefined;
  const out: Record<string, QueryValue> = {};
  for (const [pascal, camel] of mapping) {
    const val = input[pascal] ?? input[camel];
    if (val !== undefined && val !== null && val !== "") {
      out[pascal] = val as QueryValue;
    }
  }
  return out;
}

async function uploadFile(
  file: File,
  category: MediaPurpose | string = "General",
  entityId?: string,
): Promise<MediaUploadResultDto> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post<MediaUploadResultDto>(
    ENDPOINTS.FILES.UPLOAD_WITH_CATEGORY(category, entityId),
    formData,
  );
  return response.data;
}

// ═════════════════════════════════════════════════════════════════════
// Store API
// ═════════════════════════════════════════════════════════════════════
export const storeApi = {
  // ═══════════════════════════════════════════════════════════════════
  // DASHBOARD
  // ═══════════════════════════════════════════════════════════════════
  dashboard: {
    get: () =>
      apiClient
        .get<StoreDashboardDto>(ENDPOINTS.STORE.DASHBOARD)
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // PROFILE, AVAILABILITY & DELIVERY SETTINGS
  // ═══════════════════════════════════════════════════════════════════
  profile: {
    get: () =>
      apiClient
        .get<StoreProfileDto>(ENDPOINTS.STORE.PROFILE)
        .then((r) => r.data),

    update: (dto: UpdateStoreProfileDto) =>
      apiClient
        .put<StoreProfileDto>(ENDPOINTS.STORE.PROFILE, dto)
        .then((r) => r.data),

    toggleOpen: (isOpen: boolean) =>
      apiClient
        .patch<StoreProfileDto>(ENDPOINTS.STORE.TOGGLE_OPEN, {
          isOpen,
        } satisfies ToggleStoreOpenDto)
        .then((r) => r.data),

    toggleBusy: (isBusy: boolean) =>
      apiClient
        .patch<StoreProfileDto>(ENDPOINTS.STORE.TOGGLE_BUSY, {
          isBusy,
        } satisfies ToggleStoreBusyDto)
        .then((r) => r.data),

    setAcceptsScheduledOrders: (accepts: boolean) =>
      apiClient
        .put<StoreProfileDto>(ENDPOINTS.STORE.ACCEPTS_SCHEDULED_ORDERS, {
          accepts,
        } satisfies SetAcceptsScheduledOrdersDto)
        .then((r) => r.data),

    setAvailability: (dto: ChangeStoreAvailabilityDto) =>
      apiClient
        .put<StoreAvailabilityResultDto>(ENDPOINTS.STORE.AVAILABILITY, dto)
        .then((r) => r.data),

    close: (dto: CloseStoreDto = {}) =>
      apiClient
        .post<StoreAvailabilityResultDto>(ENDPOINTS.STORE.CLOSE, dto)
        .then((r) => r.data),

    reopen: () =>
      apiClient
        .post<StoreAvailabilityResultDto>(ENDPOINTS.STORE.REOPEN)
        .then((r) => r.data),

    getDeliverySettings: () =>
      apiClient
        .get<StoreDeliverySettingsDto>(ENDPOINTS.STORE.DELIVERY_SETTINGS)
        .then((r) => r.data),

    updateDeliverySettings: (dto: UpdateStoreDeliverySettingsDto) =>
      apiClient
        .put<StoreDeliverySettingsDto>(ENDPOINTS.STORE.DELIVERY_SETTINGS, dto)
        .then((r) => r.data),

    uploadLogo: async (file: File) => {
      const uploaded = await uploadFile(file, "StoreLogo");
      return apiClient
        .put<StoreProfileDto>(ENDPOINTS.STORE.LOGO, {
          imageUrl: uploaded.url ?? undefined,
        } satisfies UpdateStoreImageDto)
        .then((r) => r.data);
    },

    uploadCover: async (file: File) => {
      const uploaded = await uploadFile(file, "StoreCover");
      return apiClient
        .put<StoreProfileDto>(ENDPOINTS.STORE.COVER, {
          imageUrl: uploaded.url ?? undefined,
        } satisfies UpdateStoreImageDto)
        .then((r) => r.data);
    },
  },

  // ═══════════════════════════════════════════════════════════════════
  // STORE TYPES
  // ═══════════════════════════════════════════════════════════════════
  storeTypes: {
    getMyApplications: () =>
      apiClient
        .get<StoreTypeProfileDto[]>(ENDPOINTS.STORE.TYPE_APPLICATIONS)
        .then((r) => r.data),

    requestType: (storeTypeId: string) =>
      apiClient
        .post<StoreTypeProfileDto>(ENDPOINTS.STORE.REQUEST_TYPE, {
          storeTypeId,
        } satisfies RequestStoreTypeRequest)
        .then((r) => r.data),

    cancelApplication: (mappingId: string) =>
      apiClient.delete<void>(
        ENDPOINTS.STORE.CANCEL_TYPE_APPLICATION(mappingId),
      ),

    getAvailable: () =>
      apiClient
        .get<StoreTypeListDto[]>(ENDPOINTS.BROWSE.STORE_TYPES_ACTIVE)
        .then((r) => r.data),

    getAvailableByCategory: (categoryId: string) =>
      apiClient
        .get<StoreTypeListDto[]>(ENDPOINTS.BROWSE.STORE_TYPES_ACTIVE, {
          categoryId,
        })
        .then((r) => r.data),

    getGrouped: () =>
      apiClient
        .get<CategoryWithTypesDto[]>(ENDPOINTS.BROWSE.STORE_TYPES_GROUPED)
        .then((r) => r.data),

    getCategories: () =>
      apiClient
        .get<StoreCategoryDto[]>(ENDPOINTS.BROWSE.STORE_CATEGORIES)
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // MENU CATEGORIES
  // ═══════════════════════════════════════════════════════════════════
  menuCategories: {
    list: () =>
      apiClient
        .get<MenuCategoryDto[]>(ENDPOINTS.STORE.MENU_CATEGORIES)
        .then((r) => r.data),

    get: (categoryId: string) =>
      apiClient
        .get<MenuCategoryDto>(ENDPOINTS.STORE.MENU_CATEGORY_BY_ID(categoryId))
        .then((r) => r.data),

    create: (dto: CreateMenuCategoryDto) =>
      apiClient
        .post<MenuCategoryDto>(ENDPOINTS.STORE.MENU_CATEGORIES, dto)
        .then((r) => r.data),

    update: (categoryId: string, dto: UpdateMenuCategoryDto) =>
      apiClient
        .put<MenuCategoryDto>(
          ENDPOINTS.STORE.MENU_CATEGORY_BY_ID(categoryId),
          dto,
        )
        .then((r) => r.data),

    remove: (categoryId: string) =>
      apiClient.delete<void>(ENDPOINTS.STORE.MENU_CATEGORY_BY_ID(categoryId)),

    toggleAvailability: (categoryId: string) =>
      apiClient
        .patch<MenuCategoryDto>(
          ENDPOINTS.STORE.MENU_CATEGORY_TOGGLE(categoryId),
        )
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // PRODUCTS & HANDLING PROFILES
  // ═══════════════════════════════════════════════════════════════════
  products: {
    list: (params?: {
      MenuCategoryId?: string;
      menuCategoryId?: string;
      IsAvailable?: boolean;
      isAvailable?: boolean;
      IsFeatured?: boolean;
      isFeatured?: boolean;
      Search?: string;
      search?: string;
      SortBy?: string;
      sortBy?: string;
      PageIndex?: number;
      pageIndex?: number;
      PageSize?: number;
      pageSize?: number;
    }) =>
      apiClient
        .get<PagedResult<ProductDto>>(
          ENDPOINTS.STORE.PRODUCTS,
          toPascalParams(params, [
            ["MenuCategoryId", "menuCategoryId"],
            ["IsAvailable", "isAvailable"],
            ["IsFeatured", "isFeatured"],
            ["Search", "search"],
            ["SortBy", "sortBy"],
            ["PageIndex", "pageIndex"],
            ["PageSize", "pageSize"],
          ]),
        )
        .then((r) => r.data),

    get: (productId: string) =>
      apiClient
        .get<ProductDto>(ENDPOINTS.STORE.PRODUCT_BY_ID(productId))
        .then((r) => r.data),

    create: (dto: CreateProductDto) =>
      apiClient
        .post<ProductDto>(ENDPOINTS.STORE.PRODUCTS, dto)
        .then((r) => r.data),

    update: (productId: string, dto: UpdateProductDto) =>
      apiClient
        .put<ProductDto>(ENDPOINTS.STORE.PRODUCT_BY_ID(productId), dto)
        .then((r) => r.data),

    remove: (productId: string) =>
      apiClient.delete<void>(ENDPOINTS.STORE.PRODUCT_BY_ID(productId)),

    setAvailability: (productId: string, isAvailable: boolean) =>
      apiClient
        .patch<ProductDto>(ENDPOINTS.STORE.PRODUCT_AVAILABILITY(productId), {
          isAvailable,
        } satisfies SetProductAvailabilityDto)
        .then((r) => r.data),

    setFeatured: (productId: string, isFeatured: boolean) =>
      apiClient
        .patch<ProductDto>(ENDPOINTS.STORE.PRODUCT_FEATURED(productId), {
          isFeatured,
        } satisfies SetProductFeaturedDto)
        .then((r) => r.data),

    setDiscount: (productId: string, discountedPrice: number | null) =>
      apiClient
        .patch<ProductDto>(ENDPOINTS.STORE.PRODUCT_DISCOUNT(productId), {
          discountedPrice,
        } satisfies SetProductDiscountDto)
        .then((r) => r.data),

    clearDiscount: (productId: string) =>
      apiClient
        .delete<ProductDto>(ENDPOINTS.STORE.PRODUCT_DISCOUNT(productId))
        .then((r) => r.data),

    upsertHandlingProfile: (
      productId: string,
      dto: UpsertProductHandlingProfileDto,
    ) =>
      apiClient
        .put<UpsertProductHandlingProfileDto>(
          ENDPOINTS.STORE.PRODUCT_HANDLING_PROFILE(productId),
          dto,
        )
        .then((r) => r.data),

    uploadImage: async (productId: string, file: File) => {
      const uploaded = await uploadFile(file, "Product", productId);
      return apiClient
        .put<ProductDto>(ENDPOINTS.STORE.PRODUCT_IMAGE(productId), {
          imageUrl: uploaded.url ?? null,
        } satisfies UpdateProductImageRequest)
        .then((r) => r.data);
    },

    setImage: (productId: string, imageUrl: string) =>
      apiClient
        .put<ProductDto>(ENDPOINTS.STORE.PRODUCT_IMAGE(productId), {
          imageUrl,
        } satisfies UpdateProductImageRequest)
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // PRODUCT OPTIONS
  // ═══════════════════════════════════════════════════════════════════
  productOptions: {
    listForProduct: (productId: string) =>
      apiClient
        .get<ProductDto>(ENDPOINTS.STORE.PRODUCT_BY_ID(productId))
        .then((r) => r.data.options ?? []),

    create: (productId: string, dto: CreateProductOptionDto) =>
      apiClient
        .post<ProductOptionDto>(
          ENDPOINTS.STORE.PRODUCT_OPTIONS_CREATE(productId),
          dto,
        )
        .then((r) => r.data),

    update: (optionId: string, dto: UpdateProductOptionDto) =>
      apiClient
        .put<ProductOptionDto>(
          ENDPOINTS.STORE.PRODUCT_OPTION_BY_ID(optionId),
          dto,
        )
        .then((r) => r.data),

    remove: (optionId: string) =>
      apiClient.delete<void>(ENDPOINTS.STORE.PRODUCT_OPTION_BY_ID(optionId)),

    createValue: (optionId: string, dto: CreateProductOptionValueDto) =>
      apiClient
        .post<ProductOptionValueDto>(
          ENDPOINTS.STORE.PRODUCT_OPTION_VALUES_CREATE(optionId),
          dto,
        )
        .then((r) => r.data),

    updateValue: (valueId: string, dto: UpdateProductOptionValueDto) =>
      apiClient
        .put<ProductOptionValueDto>(
          ENDPOINTS.STORE.PRODUCT_OPTION_VALUE_BY_ID(valueId),
          dto,
        )
        .then((r) => r.data),

    removeValue: (valueId: string) =>
      apiClient.delete<void>(
        ENDPOINTS.STORE.PRODUCT_OPTION_VALUE_BY_ID(valueId),
      ),

    setValueDefault: (valueId: string) =>
      apiClient.post<void>(
        ENDPOINTS.STORE.PRODUCT_OPTION_VALUE_SET_DEFAULT(valueId),
      ),
  },

  // ═══════════════════════════════════════════════════════════════════
  // OFFERS
  // ═══════════════════════════════════════════════════════════════════
  offers: {
    list: () =>
      apiClient.get<OfferDto[]>(ENDPOINTS.STORE.OFFERS).then((r) => r.data),

    get: (offerId: string) =>
      apiClient
        .get<OfferDto>(ENDPOINTS.STORE.OFFER_BY_ID(offerId))
        .then((r) => r.data),

    create: (dto: CreateOfferDto) =>
      apiClient.post<OfferDto>(ENDPOINTS.STORE.OFFERS, dto).then((r) => r.data),

    update: (offerId: string, dto: UpdateOfferDto) =>
      apiClient
        .put<OfferDto>(ENDPOINTS.STORE.OFFER_BY_ID(offerId), dto)
        .then((r) => r.data),

    remove: (offerId: string) =>
      apiClient.delete<void>(ENDPOINTS.STORE.OFFER_BY_ID(offerId)),

    toggle: (offerId: string) =>
      apiClient
        .patch<OfferDto>(ENDPOINTS.STORE.OFFER_TOGGLE(offerId))
        .then((r) => r.data),

    addProduct: (offerId: string, body: AddOfferProductRequest) =>
      apiClient
        .post<OfferDto>(ENDPOINTS.STORE.OFFER_ADD_PRODUCT(offerId), body)
        .then((r) => r.data),

    removeProduct: (offerId: string, productId: string) =>
      apiClient
        .delete<OfferDto>(
          ENDPOINTS.STORE.OFFER_REMOVE_PRODUCT(offerId, productId),
        )
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // COUPONS
  // ═══════════════════════════════════════════════════════════════════
  coupons: {
    list: () =>
      apiClient
        .get<StoreCouponDto[]>(ENDPOINTS.STORE.COUPONS)
        .then((r) => r.data),

    get: (couponId: string) =>
      apiClient
        .get<StoreCouponDto>(ENDPOINTS.STORE.COUPON_BY_ID(couponId))
        .then((r) => r.data),

    create: (dto: CreateCouponDto) =>
      apiClient
        .post<StoreCouponDto>(ENDPOINTS.STORE.COUPONS, dto)
        .then((r) => r.data),

    update: (couponId: string, dto: UpdateCouponDto) =>
      apiClient
        .put<StoreCouponDto>(ENDPOINTS.STORE.COUPON_BY_ID(couponId), dto)
        .then((r) => r.data),

    remove: (couponId: string) =>
      apiClient.delete<void>(ENDPOINTS.STORE.COUPON_BY_ID(couponId)),

    toggle: (couponId: string) =>
      apiClient
        .patch<StoreCouponDto>(ENDPOINTS.STORE.COUPON_TOGGLE(couponId))
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // ORDERS (18-State StoreOrder Workflow)
  // ═══════════════════════════════════════════════════════════════════
  orders: {
    list: (status?: StoreOrderStatus | string) =>
      apiClient
        .get<
          StoreOrderDto[]
        >(ENDPOINTS.STORE_ORDERS.LIST, status ? { status } : undefined)
        .then((r) => r.data),

    get: (orderId: string) =>
      apiClient
        .get<StoreOrderDto>(ENDPOINTS.STORE_ORDERS.BY_ID(orderId))
        .then((r) => r.data),

    stats: () =>
      apiClient
        .get<StoreOrderStatsDto>(ENDPOINTS.STORE_ORDERS.STATS)
        .then((r) => r.data),

    accept: (orderId: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.ACCEPT(orderId)),

    reject: (orderId: string, reasonOrDto: RejectStoreOrderDto | string) => {
      const dto: RejectStoreOrderDto =
        typeof reasonOrDto === "string"
          ? {
              reason: "Other",
              reasonDetails: reasonOrDto,
              canSuggestAlternatives: false,
            }
          : reasonOrDto;
      return apiClient.post<void>(ENDPOINTS.STORE_ORDERS.REJECT(orderId), dto);
    },

    submitAlternatives: (
      orderId: string,
      alternatives: SubmitAlternativeItemDto[],
    ) =>
      apiClient.post<void>(
        ENDPOINTS.STORE_ORDERS.ALTERNATIVES(orderId),
        alternatives,
      ),

    startPreparation: (orderId: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.PREPARATION_START(orderId)),

    /** Alias of `startPreparation` */
    markPreparing: (orderId: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.PREPARING(orderId)),

    reportPreparationDelay: (orderId: string, dto: ReportPreparationDelayDto) =>
      apiClient.post<void>(
        ENDPOINTS.STORE_ORDERS.PREPARATION_DELAY(orderId),
        dto,
      ),

    markReady: (orderId: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.READY(orderId)),

    /** Alias of `markReady` */
    readyForDriver: (orderId: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.READY_FOR_DRIVER(orderId)),

    confirmPickup: (orderId: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.CONFIRM_PICKUP(orderId)),

    completePickup: (orderId: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.COMPLETE_PICKUP(orderId)),

    // Store-owned delivery lifecycle
    startDelivery: (orderId: string, dto: StartStoreDeliveryDto) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.DELIVERY_START(orderId), dto),

    completeDelivery: (orderId: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.DELIVERY_COMPLETE(orderId)),

    reportDeliveryIssue: (orderId: string, dto: ReportStoreDeliveryIssueDto) =>
      apiClient.post<void>(
        ENDPOINTS.STORE_ORDERS.DELIVERY_REPORT_ISSUE(orderId),
        dto,
      ),

    cancel: (orderId: string, reason?: string) =>
      apiClient.post<void>(ENDPOINTS.STORE_ORDERS.CANCEL(orderId), {
        reason: reason ?? null,
      } satisfies CancelOrderRequest),
  },

  // ═══════════════════════════════════════════════════════════════════
  // OPENING HOURS
  // ═══════════════════════════════════════════════════════════════════
  openingHours: {
    list: () =>
      apiClient
        .get<StoreOpeningHourDto[]>(ENDPOINTS.STORE.OPENING_HOURS)
        .then((r) => r.data),

    create: (dto: CreateStoreOpeningHourDto) =>
      apiClient
        .post<StoreOpeningHourDto>(ENDPOINTS.STORE.OPENING_HOURS, dto)
        .then((r) => r.data),

    update: (hourId: string, dto: UpdateStoreOpeningHourDto) =>
      apiClient
        .put<StoreOpeningHourDto>(
          ENDPOINTS.STORE.OPENING_HOUR_BY_ID(hourId),
          dto,
        )
        .then((r) => r.data),

    remove: (hourId: string) =>
      apiClient.delete<void>(ENDPOINTS.STORE.OPENING_HOUR_BY_ID(hourId)),
  },

  // ═══════════════════════════════════════════════════════════════════
  // COMMISSIONS (Store Owner)
  // ═══════════════════════════════════════════════════════════════════
  commissions: {
    list: (params?: CommissionQueryParams) =>
      apiClient
        .get<
          PagedResult<CommissionDto>
        >(ENDPOINTS.STORE.COMMISSIONS, params as Record<string, QueryValue>)
        .then((r) => r.data),

    summary: (params?: { from?: string; to?: string }) =>
      apiClient
        .get<StoreCommissionSummaryDto>(
          ENDPOINTS.STORE.COMMISSIONS_SUMMARY,
          params,
        )
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // CITIES LOOKUP
  // ═══════════════════════════════════════════════════════════════════
  cities: {
    lookup: () =>
      apiClient
        .get<CityListDto[]>(ENDPOINTS.BROWSE.CITIES_LOOKUP)
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // REVIEWS
  // ═══════════════════════════════════════════════════════════════════
  reviews: {
    list: (params?: {
      onlyUnanswered?: boolean;
      pageIndex?: number;
      pageSize?: number;
    }) =>
      apiClient
        .get<PagedResult<ReviewDto>>(ENDPOINTS.STORE.REVIEWS, params)
        .then((r) => r.data),

    reply: (reviewId: string, reply: string) =>
      apiClient
        .post<ReviewDto>(ENDPOINTS.STORE.REVIEW_REPLY(reviewId), {
          reply,
        } satisfies ReplyToReviewRequest)
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // NOTIFICATIONS
  // ═══════════════════════════════════════════════════════════════════
  notifications: {
    list: (params?: NotificationFilterDto) =>
      apiClient
        .get<PagedResult<NotificationDto>>(
          ENDPOINTS.NOTIFICATIONS.LIST,
          toPascalParams(params as Record<string, unknown>, [
            ["Type", "type"],
            ["IsRead", "isRead"],
            ["From", "from"],
            ["To", "to"],
            ["pageIndex", "pageIndex"],
            ["pageSize", "pageSize"],
          ]),
        )
        .then((r) => r.data),

    unreadCount: () =>
      apiClient
        .get<UnreadCountDto>(ENDPOINTS.NOTIFICATIONS.UNREAD_COUNT)
        .then((r) => r.data),

    get: (id: string) =>
      apiClient
        .get<NotificationDto>(ENDPOINTS.NOTIFICATIONS.BY_ID(id))
        .then((r) => r.data),

    markRead: (id: string) =>
      apiClient.post<void>(ENDPOINTS.NOTIFICATIONS.MARK_READ(id)),

    markAllRead: () =>
      apiClient
        .post<MarkAllAsReadResultDto>(ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ)
        .then((r) => r.data),

    remove: (id: string) =>
      apiClient.delete<void>(ENDPOINTS.NOTIFICATIONS.DELETE(id)),

    getPreferences: () =>
      apiClient
        .get<NotificationPreferencesDto>(ENDPOINTS.NOTIFICATIONS.PREFERENCES)
        .then((r) => r.data),

    updatePreferences: (dto: UpdateNotificationPreferencesDto) =>
      apiClient
        .put<NotificationPreferencesDto>(
          ENDPOINTS.NOTIFICATIONS.PREFERENCES,
          dto,
        )
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // CHAT
  // ═══════════════════════════════════════════════════════════════════
  chat: {
    listConversations: (params?: {
      Status?: string;
      status?: string;
      AdminId?: string;
      UnassignedOnly?: boolean;
      OnlyUnread?: boolean;
      CustomerOrderId?: string;
      StoreOrderId?: string;
      Search?: string;
      search?: string;
      SortBy?: string;
      sortBy?: string;
      PageIndex?: number;
      pageIndex?: number;
      PageSize?: number;
      pageSize?: number;
    }) =>
      apiClient
        .get<PagedResult<ConversationListItemDto>>(
          ENDPOINTS.CHAT.CONVERSATIONS,
          toPascalParams(params, [
            ["Status", "status"],
            ["AdminId", "adminId"],
            ["UnassignedOnly", "unassignedOnly"],
            ["OnlyUnread", "onlyUnread"],
            ["CustomerOrderId", "customerOrderId"],
            ["StoreOrderId", "storeOrderId"],
            ["Search", "search"],
            ["SortBy", "sortBy"],
            ["PageIndex", "pageIndex"],
            ["PageSize", "pageSize"],
          ]),
        )
        .then((r) => r.data),

    getConversation: (id: string) =>
      apiClient
        .get<ConversationDto>(ENDPOINTS.CHAT.CONVERSATION_BY_ID(id))
        .then((r) => r.data),

    createConversation: (dto: CreateConversationDto) =>
      apiClient
        .post<ConversationCreatedDto>(ENDPOINTS.CHAT.CONVERSATIONS, dto)
        .then((r) => r.data),

    listMessages: (
      id: string,
      params?: {
        Since?: string;
        since?: string;
        Before?: string;
        before?: string;
        MessageType?: MessageType | string;
        messageType?: MessageType | string;
        Order?: string;
        order?: string;
        PageIndex?: number;
        pageIndex?: number;
        PageSize?: number;
        pageSize?: number;
      },
    ) =>
      apiClient
        .get<PagedResult<MessageDto>>(
          ENDPOINTS.CHAT.MESSAGES(id),
          toPascalParams(params, [
            ["Since", "since"],
            ["Before", "before"],
            ["MessageType", "messageType"],
            ["Order", "order"],
            ["PageIndex", "pageIndex"],
            ["PageSize", "pageSize"],
          ]),
        )
        .then((r) => r.data),

    sendMessage: (id: string, dto: SendMessageDto) =>
      apiClient
        .post<MessageDto>(ENDPOINTS.CHAT.MESSAGES(id), dto)
        .then((r) => r.data),

    sendAttachment: async (
      id: string,
      file: File,
      messageType: MessageType = "Image",
    ) => {
      const formData = new FormData();
      formData.append("File", file);
      formData.append("MessageType", messageType);

      return apiClient
        .post<MessageDto>(ENDPOINTS.CHAT.SEND_ATTACHMENT(id), formData)
        .then((r) => r.data);
    },

    uploadOnly: async (
      id: string,
      file: File,
      messageType: MessageType = "Image",
    ) => {
      const formData = new FormData();
      formData.append("File", file);
      formData.append("MessageType", messageType);

      return apiClient
        .post<AttachmentUploadResultDto>(
          ENDPOINTS.CHAT.UPLOAD_ONLY(id),
          formData,
        )
        .then((r) => r.data);
    },

    markRead: (id: string) =>
      apiClient.post<void>(ENDPOINTS.CHAT.MARK_READ(id)),

    close: (id: string, reason?: string) =>
      apiClient
        .post<ConversationDto>(ENDPOINTS.CHAT.CLOSE(id), {
          reason,
        } satisfies CloseConversationDto)
        .then((r) => r.data),

    unreadCount: () =>
      apiClient
        .get<ChatUnreadCountDto>(ENDPOINTS.CHAT.UNREAD_COUNT)
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // WALLET (Summary, Transactions, Withdrawals, Top-Up, PIN, Transfers)
  // ═══════════════════════════════════════════════════════════════════
  wallet: {
    get: () =>
      apiClient
        .get<WalletSummaryDto>(ENDPOINTS.WALLET.SUMMARY)
        .then((r) => r.data),

    transactions: (
      params?: WalletTransactionsQueryParams & {
        type?: string;
        from?: string;
        to?: string;
        pageIndex?: number;
        pageSize?: number;
      },
    ) =>
      apiClient
        .get<PagedResult<WalletTransactionDto>>(
          ENDPOINTS.WALLET.TRANSACTIONS,
          toPascalParams(params as Record<string, unknown>, [
            ["Type", "type"],
            ["CustomerOrderId", "customerOrderId"],
            ["StoreOrderId", "storeOrderId"],
            ["DeliveryTripId", "deliveryTripId"],
            ["From", "from"],
            ["To", "to"],
            ["PageIndex", "pageIndex"],
            ["PageSize", "pageSize"],
          ]),
        )
        .then((r) => r.data),

    transaction: (id: string) =>
      apiClient
        .get<WalletTransactionDto>(ENDPOINTS.WALLET.TRANSACTION_BY_ID(id))
        .then((r) => r.data),

    withdrawals: (
      params?: WithdrawalsQueryParams & {
        status?: string;
        from?: string;
        to?: string;
        pageIndex?: number;
        pageSize?: number;
      },
    ) =>
      apiClient
        .get<PagedResult<WithdrawalDto>>(
          ENDPOINTS.WALLET.WITHDRAWALS,
          toPascalParams(params as Record<string, unknown>, [
            ["Status", "status"],
            ["From", "from"],
            ["To", "to"],
            ["PageIndex", "pageIndex"],
            ["PageSize", "pageSize"],
          ]),
        )
        .then((r) => r.data),

    requestWithdrawal: (dto: RequestWithdrawalDto) =>
      apiClient
        .post<WithdrawalDto>(ENDPOINTS.WALLET.WITHDRAWALS, dto)
        .then((r) => r.data),

    cancelWithdrawal: (id: string) =>
      apiClient
        .delete<WithdrawalDto>(ENDPOINTS.WALLET.WITHDRAWAL_BY_ID(id))
        .then((r) => r.data),

    getPaymentNumbers: () =>
      apiClient
        .get<PaymentNumberDto[]>(ENDPOINTS.WALLET.PAYMENT_NUMBERS)
        .then((r) => r.data),

    submitTopUp: (dto: SubmitTopUpRequestDto) =>
      apiClient
        .post<TopUpRequestDto>(ENDPOINTS.WALLET.TOPUP, dto)
        .then((r) => r.data),

    getTopUps: (
      params?: TopUpFilterDto & {
        status?: string;
        from?: string;
        to?: string;
        pageIndex?: number;
        pageSize?: number;
      },
    ) =>
      apiClient
        .get<PagedResult<TopUpRequestDto>>(
          ENDPOINTS.WALLET.TOPUP,
          toPascalParams(params as Record<string, unknown>, [
            ["Status", "status"],
            ["From", "from"],
            ["To", "to"],
            ["PageIndex", "pageIndex"],
            ["PageSize", "pageSize"],
          ]),
        )
        .then((r) => r.data),

    getTopUpById: (id: string) =>
      apiClient
        .get<TopUpRequestDto>(ENDPOINTS.WALLET.TOPUP_BY_ID(id))
        .then((r) => r.data),
  },

  // ═══════════════════════════════════════════════════════════════════
  // MEDIA / FILES
  // ═══════════════════════════════════════════════════════════════════
  files: {
    list: (params?: { pageIndex?: number; pageSize?: number }) =>
      apiClient
        .get<MediaListResultDto>(ENDPOINTS.FILES.LIST, params)
        .then((r) => r.data),

    info: (mediaId: string) =>
      apiClient
        .get<MediaInfoDto>(ENDPOINTS.FILES.BY_ID(mediaId))
        .then((r) => r.data),

    upload: (
      file: File,
      category: MediaPurpose | string = "General",
      entityId?: string,
    ) => uploadFile(file, category, entityId),

    uploadMany: async (
      files: File[],
      category: MediaPurpose | string = "General",
      entityId?: string,
    ): Promise<MediaBulkResultDto> => {
      const formData = new FormData();
      files.forEach((f) => formData.append("files", f));

      const url = withQuery(ENDPOINTS.FILES.UPLOAD_MULTIPLE, {
        category,
        entityId,
      });

      return apiClient
        .post<MediaBulkResultDto>(url, formData)
        .then((r) => r.data);
    },

    remove: (mediaId: string) =>
      apiClient.delete<void>(ENDPOINTS.FILES.DELETE(mediaId)),
  },
};
