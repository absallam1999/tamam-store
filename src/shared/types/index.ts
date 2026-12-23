// ═════════════════════════════════════════════════════════════════════
// Tamam Store Types
// ═════════════════════════════════════════════════════════════════════

// ═════════════════════════════════════════════════════════════════════
// Envelope & Pagination
// ═════════════════════════════════════════════════════════════════════

export interface ApiResponse<T> {
  success: boolean;
  message: string | null;
  data: T;
  errors: string[];
}

export interface PagedResult<T> {
  items: T[];
  pageIndex: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export type PaginatedResponse<T> = PagedResult<T>;

// ═════════════════════════════════════════════════════════════════════
// Enums
// ═════════════════════════════════════════════════════════════════════

export type UserRole =
  | "Customer"
  | "Driver"
  | "StoreOwner"
  | "Admin"
  | "Supervisor";

export type StoreOrderStatus =
  | "PendingAcceptance"
  | "AcceptanceTimeout"
  | "Rejected"
  | "AwaitingCustomerAlternativeDecision"
  | "AwaitingStoreAlternativeConfirmation"
  | "Accepted"
  | "PreparationScheduled"
  | "Preparing"
  | "ReadyForPickup"
  | "AssignedToTrip"
  | "PickedUp"
  | "InTransit"
  | "StoreDeliveryPending"
  | "StorePreparingDispatch"
  | "StoreOutForDelivery"
  | "Delivered"
  | "DeliveryFailed"
  | "Cancelled";

/** @deprecated Use `StoreOrderStatus` for Store Owner orders. */
export type OrderStatus =
  | StoreOrderStatus
  | "Pending"
  | "ReadyForDriver"
  | "DriverAssigned"
  | "Failed"
  | "Placed";

export type StoreAcceptanceStatus =
  | "Pending"
  | "Accepted"
  | "Rejected"
  | "Timeout";

export type StoreAvailabilityState =
  | "Open"
  | "Busy"
  | "TemporarilyPaused"
  | "Unavailable"
  | "Closed";

export interface SetAcceptsScheduledOrdersDto {
  accepts: boolean;
}

export type DeliveryMode =
  | "TamamDelivery"
  | "StoreDelivery"
  | "PickupFromStore";

export type StoreDeliveryConfirmationMethod =
  | "StoreAppButton"
  | "CustomerOtp"
  | "Webhook";

export type StoreRejectionReason =
  | "ProductUnavailable"
  | "RequestedQuantityUnavailable"
  | "StoreTemporarilyBusy"
  | "CannotPrepareInTime"
  | "StoreClosingSoon"
  | "StoreTemporarilyUnavailable"
  | "TechnicalIssue"
  | "Other";

export type OrderType = "Normal" | "Scheduled";

export type PaymentMethod = "Cash" | "Wallet";

export type TemperatureClass =
  | "Ambient"
  | "Hot"
  | "Chilled"
  | "Frozen"
  | "Fragile"
  | "SpecialHandling";

export type DiscountType = "Percentage" | "FixedAmount" | "BuyOneGetOne";
export type CouponType = "Percentage" | "Fixed";

export type OfferType =
  | "StoreWide"
  | "ProductSpecific"
  | "CategorySpecific"
  | "GroupDeal";

export type CouponApprovalStatus = "Pending" | "Approved" | "Rejected";

export type StoreVerificationStatus =
  | "Pending"
  | "Verified"
  | "Rejected"
  | "Suspended";

export type StoreTypeMappingStatus = "Pending" | "Approved" | "Rejected";

export type WithdrawalStatus =
  | "Pending"
  | "Approved"
  | "Rejected"
  | "Completed";

export type PaymentConfirmationStatus = "Pending" | "Verified" | "Rejected";

export type TransferStatus = "Pending" | "Completed" | "Failed" | "Reversed";

export type TransactionType =
  | "OrderPayment"
  | "CashCollection"
  | "Withdrawal"
  | "Deposit"
  | "Bonus"
  | "SignupBonus"
  | "Deduction"
  | "Refund"
  | "WithdrawalReversal"
  | "DriverEarning"
  | "StoreEarning"
  | "PlatformCommission"
  | "LoyaltyRedemption"
  | "ReferralBonus"
  | "ManualAdjustment"
  | "TransferOut"
  | "TransferIn";

export type DayOfWeek =
  | "Sunday"
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday";

export type MediaPurpose =
  | "StoreLogo"
  | "StoreCover"
  | "StoreMenuCover"
  | "Category"
  | "Product"
  | "Banner"
  | "CustomerAvatar"
  | "DriverAvatar"
  | "ReviewPhoto"
  | "ChatAttachment"
  | "PaymentProof"
  | "DriverDocument"
  | "StoreDocument"
  | "ComplaintEvidence"
  | "General";

// ═════════════════════════════════════════════════════════════════════
// Media / Files
// ═════════════════════════════════════════════════════════════════════

export interface MediaUploadResultDto {
  id: string;
  url?: string | null;
  thumbnailUrl?: string | null;
  fileName?: string | null;
  originalFileName?: string | null;
  mimeType?: string | null;
  sizeBytes: number;
  width?: number | null;
  height?: number | null;
  isPrivate: boolean;
  purpose?: MediaPurpose | string | null;
  createdAtUtc: string;
}

export interface MediaBulkResultDto {
  files?: MediaUploadResultDto[] | null;
  errors?: string[] | null;
  successCount: number;
  failureCount: number;
}

export interface MediaInfoDto extends MediaUploadResultDto {
  entityId?: string | null;
  ownerUserId: string;
  exists: boolean;
}

export interface MediaListResultDto {
  pageIndex: number;
  pageSize: number;
  totalCount: number;
  items?: MediaInfoDto[] | null;
}

/** @deprecated Use `MediaPurpose`. */
export type FileCategory = MediaPurpose | string;
/** @deprecated Use `MediaUploadResultDto`. */
export type FileUploadResultDto = MediaUploadResultDto;
/** @deprecated Use `MediaBulkResultDto`. */
export type MultipleFileUploadResultDto = MediaBulkResultDto;
/** @deprecated Use `MediaInfoDto`. */
export type FileInfoDto = MediaInfoDto;

// ═════════════════════════════════════════════════════════════════════
// Auth
// ═════════════════════════════════════════════════════════════════════

export interface LoginDto {
  phoneNumber: string;
  password: string;
  role?: UserRole;
}

export interface SendOtpDto {
  phoneNumber: string;
  role?: UserRole;
}

export interface VerifyOtpDto {
  phoneNumber: string;
  code: string;
  role?: UserRole;
}

export interface RegisterOtpDto {
  phoneNumber: string;
  fullName: string;
  email?: string;
  password: string;
}

export interface VerifyRegisterOtpDto {
  phoneNumber: string;
  code: string;
}

export interface RefreshTokenDto {
  token: string;
  refreshToken: string;
}

export interface ChangePasswordDto {
  newPassword: string;
}

export interface OtpSentResponseDto {
  message?: string;
  expiresInSeconds: number;
  code?: string;
}

export interface SocialLoginDto {
  provider: string;
  token: string;
  phoneNumber?: string;
  role?: UserRole;
  referralCode?: string;
}

export interface AuthResponseDto {
  userId: string;
  phoneNumber?: string;
  fullName?: string;
  role?: UserRole;
  token?: string;
  expiresAt: string;
  refreshToken?: string;
  refreshTokenExpiresAt: string;
  isActive: boolean;
}

// ═════════════════════════════════════════════════════════════════════
// Onboarding
// ═════════════════════════════════════════════════════════════════════

export interface SubmitStoreOnboardingDto {
  ownerName: string;
  phoneNumber: string;
  email: string;

  storeNameAr: string;
  storeNameEn: string;
  storeDescriptionAr?: string;
  storeDescriptionEn?: string;
  storeCategoryId: string;
  storeStreetAr?: string;
  storeStreetEn?: string;
  cityId: string;

  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
}

export interface OnboardingSubmissionResultDto {
  requestId: string;
  status: "Pending" | "Approved" | "Rejected";
  message?: string;
}

// ═════════════════════════════════════════════════════════════════════
// Store Profile, Availability & Delivery Settings
// ═════════════════════════════════════════════════════════════════════

export interface StoreTypeProfileDto {
  storeTypeMappingId: string;
  storeTypeId: string;
  nameAr?: string;
  nameEn?: string;
  iconUrl?: string;
  status: StoreTypeMappingStatus;
}

export interface StoreDeliverySettingsDto {
  storeId: string;
  supportsOwnDelivery: boolean;
  isOwnDeliveryCurrentlyAvailable: boolean;
  isPickupAvailable: boolean;

  ownDeliveryFixedCost: number;
  ownDeliveryEstimatedMinutes: number;
  ownDeliveryStartHour?: string | null;
  ownDeliveryEndHour?: string | null;
  ownDeliveryCapacity?: number | null;
  confirmationMethod?: StoreDeliveryConfirmationMethod | string | null;
  serviceAreaGeoJson?: string | null;
}

export interface UpdateStoreDeliverySettingsDto {
  supportsOwnDelivery: boolean;
  isOwnDeliveryCurrentlyAvailable: boolean;
  isPickupAvailable: boolean;
  ownDeliveryFixedCost: number;
  ownDeliveryEstimatedMinutes: number;
  ownDeliveryStartHour?: string | null;
  ownDeliveryEndHour?: string | null;
  ownDeliveryCapacity?: number | null;
  confirmationMethod: StoreDeliveryConfirmationMethod;
  serviceAreaGeoJson?: string | null;
}

export interface ChangeStoreAvailabilityDto {
  state: StoreAvailabilityState;
  reason?: string | null;
}

export interface CloseStoreDto {
  reason?: string | null;
}

export interface StoreAvailabilityResultDto {
  storeId: string;
  previousState?: StoreAvailabilityState | string | null;
  currentState?: StoreAvailabilityState | string | null;
  isAcceptingNewOrders: boolean;
  activeAcceptedOrdersCount: number;
  changedAt: string;
  warningMessage?: string | null;
}

export interface StoreProfileDto {
  id: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  phoneNumber?: string;
  email?: string;
  logoUrl?: string;
  coverImageUrl?: string;

  latitude: number;
  longitude: number;
  streetAr?: string;
  streetEn?: string;

  cityId?: string;
  cityAr?: string;
  cityEn?: string;

  storeCategoryId?: string;
  storeCategoryNameAr?: string;
  storeCategoryNameEn?: string;

  isOpen: boolean;
  isBusy: boolean;
  isFeatured: boolean;
  availabilityState?: StoreAvailabilityState | string | null;
  isAcceptingNewOrders: boolean;
  acceptanceTimeoutSeconds: number;
  maxConcurrentPreparations: number;
  deliverySettings?: StoreDeliverySettingsDto | null;
  acceptsScheduledOrders?: boolean;

  openingTime: string;
  closingTime: string;
  minimumOrderAmount: number;
  estimatedPreparationMinutes: number;
  rating: number;

  verificationStatus: StoreVerificationStatus;
  approvedTypes?: StoreTypeProfileDto[];
  pendingTypes?: StoreTypeProfileDto[];
}

export interface UpdateStoreProfileDto {
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  email?: string;
  latitude: number;
  longitude: number;
  streetAr?: string;
  streetEn?: string;
  cityId?: string;
  cityAr?: string;
  cityEn?: string;
  openingTime?: string | null;
  closingTime?: string | null;
  minimumOrderAmount: number;
  acceptsScheduledOrders?: boolean;
  estimatedPreparationMinutes: number;
}

export interface ToggleStoreOpenDto {
  isOpen: boolean;
}

export interface ToggleStoreBusyDto {
  isBusy: boolean;
}

export interface UpdateStoreImageDto {
  imageUrl?: string;
}

export interface RequestStoreTypeRequest {
  storeTypeId: string;
}

// ═════════════════════════════════════════════════════════════════════
// Store Dashboard
// ═════════════════════════════════════════════════════════════════════

export interface RecentOrderDto {
  id: string;
  orderNumber?: string;
  status?: StoreOrderStatus | string;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
}

export interface TopProductDto {
  productId: string;
  nameAr?: string;
  nameEn?: string;
  orderCount: number;
  revenue: number;
}

export interface StoreDashboardDto {
  storeId: string;
  storeNameAr?: string;
  storeNameEn?: string;
  isOpen: boolean;
  isBusy: boolean;
  isActive: boolean;
  verificationStatus?: StoreVerificationStatus;
  ordersToday: number;
  pendingOrders: number;
  activeOrders: number;
  completedToday: number;
  revenueToday: number;
  averageOrderValueToday: number;
  totalOrders: number;
  rating: number;
  ratingCount: number;
  totalProducts: number;
  unavailableProducts: number;
  totalCategories: number;
  reviewsAwaitingReply: number;
  reviewsLast30Days: number;
  recentOrders?: RecentOrderDto[];
  topProducts?: TopProductDto[];
}

// ═════════════════════════════════════════════════════════════════════
// Store Categories & Types
// ═════════════════════════════════════════════════════════════════════

export interface StoreTypeListDto {
  id: string;
  nameAr?: string;
  nameEn?: string;
  iconUrl?: string;
  imageUrl?: string;
  isActive: boolean;
  displayOrder: number;
}

export interface StoreTypeDto {
  id: string;
  storeCategoryId: string;
  categoryNameAr?: string;
  categoryNameEn?: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  iconUrl?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  commissionRate: number;
  storeCount: number;
  createdAt: string;
}

export interface CategoryWithTypesDto {
  categoryId: string;
  categoryNameAr?: string;
  categoryNameEn?: string;
  categoryDescriptionAr?: string;
  categoryDescriptionEn?: string;
  categoryIconUrl?: string;
  categoryImageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  storeTypes?: StoreTypeListDto[];
}

export interface StoreCategoryDto {
  id: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  iconUrl?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  storeTypeCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface StoreCategoryListDto {
  id: string;
  nameAr?: string;
  nameEn?: string;
  iconUrl?: string;
  displayOrder: number;
  isActive: boolean;
}

// ═════════════════════════════════════════════════════════════════════
// Public Browse — Store Categories & Types
// ═════════════════════════════════════════════════════════════════════

export interface PublicStoreCategoryDto {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  iconUrl?: string;
  imageUrl?: string;
  displayOrder: number;
  storeTypeCount: number;
}

export interface PublicStoreTypeDto {
  id: string;
  nameAr: string;
  nameEn: string;
  iconUrl?: string;
  imageUrl?: string;
  displayOrder: number;
  storeCategoryId: string;
}

export interface PublicStoreCategoryWithTypesDto {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  iconUrl?: string;
  imageUrl?: string;
  displayOrder: number;
  storeTypes: PublicStoreTypeDto[];
}

// ═════════════════════════════════════════════════════════════════════
// Menu Categories
// ═════════════════════════════════════════════════════════════════════

export interface MenuCategoryDto {
  id: string;
  storeId: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  imageUrl?: string;
  displayOrder: number;
  isAvailable: boolean;
  productsCount: number;
  createdAt: string;
}

export interface CreateMenuCategoryDto {
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  imageUrl?: string;
  displayOrder: number;
}

export interface UpdateMenuCategoryDto {
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  imageUrl?: string;
  displayOrder: number;
  isAvailable: boolean;
}

// ═════════════════════════════════════════════════════════════════════
// Products & Handling Profiles
// ═════════════════════════════════════════════════════════════════════

export interface UpsertProductHandlingProfileDto {
  temperatureClass: TemperatureClass;
  preparationType?: string | null;
  maximumHoldingDurationMinutes: number;
  maximumTransitDurationMinutes: number;
  requiredStorage?: string | null;
  handlingInstructions?: string | null;
  compatibilityGroup?: string | null;
}

export interface ProductDto {
  id: string;
  storeId: string;
  storeName?: string;
  menuCategoryId: string;
  categoryName?: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  price: number;
  discountedPrice?: number | null;
  effectivePrice: number;
  imageUrl?: string;
  preparationTimeMinutes: number;
  isAvailable: boolean;
  isFeatured: boolean;
  rating: number;
  ratingCount: number;
  viewCount: number;
  orderCount: number;
  options?: ProductOptionDto[];
  handlingProfile?: UpsertProductHandlingProfileDto | null;
  createdAt: string;
  updatedAt?: string;
}

export interface ProductBrowseDto {
  id: string;
  storeId: string;
  storeName?: string;
  menuCategoryId?: string;
  categoryName?: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  price: number;
  discountedPrice?: number | null;
  effectivePrice: number;
  imageUrl?: string;
  preparationTimeMinutes?: number;
  isAvailable: boolean;
  isFeatured: boolean;
  rating: number;
  ratingCount: number;
  hasOptions?: boolean;
  temperatureClass?: TemperatureClass | string | null;
  handlingInstructions?: string | null;
}

export interface CreateProductDto {
  menuCategoryId: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
  isFeatured: boolean;
  preparationTimeMinutes: number;
  handlingProfile?: UpsertProductHandlingProfileDto | null;
}

export interface UpdateProductDto {
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  price: number;
  imageUrl?: string;
  preparationTimeMinutes: number;
  handlingProfile?: UpsertProductHandlingProfileDto | null;
}

export interface SetProductDiscountDto {
  discountedPrice?: number | null;
}

export interface SetProductAvailabilityDto {
  isAvailable: boolean;
}

export interface SetProductFeaturedDto {
  isFeatured: boolean;
}

export interface UpdateProductImageRequest {
  imageUrl?: string | null;
}

// ═════════════════════════════════════════════════════════════════════
// Product Options & Values
// ═════════════════════════════════════════════════════════════════════

export interface ProductOptionDto {
  id: string;
  productId: string;
  nameAr?: string;
  nameEn?: string;
  isRequired: boolean;
  isMultiple: boolean;
  displayOrder: number;
  values?: ProductOptionValueDto[];
  createdAt: string;
}

export interface ProductOptionValueDto {
  id: string;
  productOptionId: string;
  nameAr?: string;
  nameEn?: string;
  additionalPrice: number;
  isDefault: boolean;
  displayOrder: number;
  createdAt: string;
}

export interface CreateProductOptionDto {
  nameAr: string;
  nameEn: string;
  isRequired: boolean;
  isMultiple: boolean;
  displayOrder: number;
  values?: CreateProductOptionValueDto[];
}

export interface CreateProductOptionValueDto {
  nameAr: string;
  nameEn: string;
  additionalPrice: number;
  isDefault: boolean;
  displayOrder: number;
}

export interface UpdateProductOptionDto {
  nameAr?: string;
  nameEn?: string;
  isRequired: boolean;
  isMultiple: boolean;
  displayOrder: number;
}

export interface UpdateProductOptionValueDto {
  nameAr?: string;
  nameEn?: string;
  additionalPrice: number;
  displayOrder: number;
}

// ═════════════════════════════════════════════════════════════════════
// Offers
// ═════════════════════════════════════════════════════════════════════

export interface OfferProductOptionDto {
  productOptionValueId: string;
  optionNameAr?: string;
  optionNameEn?: string;
  valueNameAr?: string;
  valueNameEn?: string;
  additionalPrice: number;
}

export interface OfferProductDto {
  productId: string;
  productNameAr?: string;
  productNameEn?: string;
  quantity: number;
  unitPrice: number;
  discountedPrice?: number | null;
  imageUrl?: string;
  selectedOptions?: OfferProductOptionDto[] | null;
}

export interface OfferDto {
  id: string;
  storeId: string;
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  type?: OfferType | string;
  discountType?: DiscountType | string;
  discountValue: number;
  minimumOrderAmount?: number | null;
  maximumDiscount?: number | null;
  imageUrl?: string;
  validFrom: string;
  validTo: string;
  startTime?: string | null;
  endTime?: string | null;
  isActive: boolean;
  maxUsageCount: number;
  currentUsageCount: number;
  products?: OfferProductDto[];
  createdAt: string;
}

export interface CreateGroupDealItemDto {
  productId: string;
  quantity: number;
  productOptionValueIds?: string[] | null;
}

export interface CreateOfferDto {
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  type?: OfferType | string;
  discountType: DiscountType;
  discountValue: number;
  minimumOrderAmount?: number;
  maximumDiscount?: number;
  imageUrl?: string;
  startTime?: string;
  endTime?: string;
  validFrom: string;
  validTo: string;
  maxUsageCount: number;
  items?: CreateGroupDealItemDto[];
  productIds?: string[];
}

export interface UpdateOfferDto {
  nameAr?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  productOptionValueIds?: string[] | null;
  type?: OfferType | string;
  discountType: DiscountType;
  discountValue: number;
  minimumOrderAmount?: number;
  maximumDiscount?: number;
  imageUrl?: string;
  startTime?: string;
  endTime?: string;
  validFrom: string;
  validTo: string;
  maxUsageCount: number;
  isActive: boolean;
}

export interface AddOfferProductRequest {
  productId: string;
  quantity: number;
  productOptionValueIds?: string[] | null;
}

// ═════════════════════════════════════════════════════════════════════
// Coupons
// ═════════════════════════════════════════════════════════════════════

export interface StoreCouponDto {
  id: string;
  storeId: string;
  code?: string;
  type?: CouponType;
  value: number;
  minimumOrderAmount?: number;
  maximumDiscount?: number;
  maxUsageCount: number;
  currentUsageCount: number;
  maxPerCustomer?: number;
  validFrom: string;
  validTo: string;
  startTime?: string;
  endTime?: string;
  isActive: boolean;
  approvalStatus: CouponApprovalStatus;
  approvedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface CreateCouponDto {
  code: string;
  type: CouponType;
  value: number;
  minimumOrderAmount?: number;
  maximumDiscount?: number;
  maxUsageCount: number;
  maxPerCustomer?: number;
  validFrom: string;
  validTo: string;
  startTime?: string;
  endTime?: string;
}

export interface UpdateCouponDto {
  code?: string;
  type: CouponType;
  value: number;
  minimumOrderAmount?: number;
  maximumDiscount?: number;
  maxUsageCount: number;
  maxPerCustomer?: number;
  validFrom: string;
  validTo: string;
  startTime?: string;
  endTime?: string;
  isActive: boolean;
  approvalStatus?: CouponApprovalStatus | string;
}

// ═════════════════════════════════════════════════════════════════════
// Cities
// ═════════════════════════════════════════════════════════════════════

export interface CityDto {
  id: string;
  nameAr?: string;
  nameEn?: string;
  centerLatitude?: number;
  centerLongitude?: number;
  radiusKm?: number;
  maxCustomerDistanceKm?: number;
  isActive: boolean;
  areaCount?: number;
  storeCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CityListDto {
  id: string;
  nameAr?: string;
  nameEn?: string;
  isActive?: boolean;
}

/** @deprecated Removed from OpenAPI. Use `UpdateStoreDeliverySettingsDto` (`ownDeliveryFixedCost`) instead. */
export interface StoreCityDeliveryFeeDto {
  id: string;
  storeId: string;
  cityId: string;
  cityName?: string;
  baseDeliveryFee: number;
  perKmCharge: number;
  createdAt: string;
}

/** @deprecated Removed from OpenAPI. */
export interface CreateStoreCityDeliveryFeeDto {
  cityId: string;
  baseDeliveryFee: number;
  perKmCharge: number;
}

/** @deprecated Removed from OpenAPI. */
export interface UpdateStoreCityDeliveryFeeDto {
  baseDeliveryFee: number;
  perKmCharge: number;
}

// ═════════════════════════════════════════════════════════════════════
// Store Orders & Orchestration Actions
// ═════════════════════════════════════════════════════════════════════

export interface StoreOrderAddressDto {
  id?: string;
  customerId?: string;
  label?: string;
  street?: string;
  buildingNumber?: string;
  apartmentNumber?: string;
  floor?: string;
  cityId?: string;
  cityNameAr?: string;
  cityNameEn?: string;
  cityName?: string;
  district?: string;
  postalCode?: string;
  latitude: number;
  longitude: number;
  additionalInstructions?: string;
  isDefault?: boolean;
  fullAddress?: string;
}

export interface StoreOrderDriverDto {
  id: string;
  fullName?: string;
  phoneNumber?: string;
  email?: string;
  profilePictureUrl?: string;
  isVerified?: boolean;
  isAvailable?: boolean;
  currentLatitude?: number;
  currentLongitude?: number;
  lastLocationUpdateAt?: string | null;
  vehicleType?: string;
  vehiclePlateNumber?: string;
  rating: number;
  ratingCount: number;
  totalDeliveries?: number;
  successfulDeliveries?: number;
}

// ═════════════════════════════════════════════════════════════════════
// Store Orders & Orchestration Actions
// ═════════════════════════════════════════════════════════════════════

export interface StoreOrderItemOptionDto {
  productOptionValueId?: string;
  optionName?: string;
  optionNameAr?: string;
  optionNameEn?: string;
  valueName?: string;
  valueNameAr?: string;
  valueNameEn?: string;

  additionalPrice?: number;
}

export interface StoreOrderItemDto {
  id: string;
  productId: string;
  productName?: string;
  productNameAr?: string;
  productNameEn?: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  specialInstructions?: string;
  status?: "Active" | "Replaced" | string;
  replacedFromItemId?: string | null;
  options?: Array<string | StoreOrderItemOptionDto>;
}

export interface StoreOrderDto {
  id: string;
  customerOrderId: string;
  orderNumber?: string;
  status?: StoreOrderStatus | string;
  acceptanceStatus?: StoreAcceptanceStatus | string;
  deliveryMode: DeliveryMode;
  acceptanceDeadlineAt: string;
  orderType?: OrderType;
  paymentMethod?: PaymentMethod;
  pickupCode?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: StoreOrderAddressDto;
  driver?: StoreOrderDriverDto;
  storeDriverName?: string | null;
  storeDriverPhone?: string | null;
  estimatedDeliveryAt?: string | null;
  plannedPrepStartAt?: string | null;
  plannedReadyAt?: string | null;
  expectedPickupAt?: string | null;
  hasDelayBeenReported?: boolean;
  additionalDelayMinutes?: number | null;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  totalAmount: number;
  specialInstructions?: string;
  rejectionReason?: string;
  scheduledDeliveryTime?: string;
  acceptedAt?: string;
  readyForPickupAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  items?: StoreOrderItemDto[];
  createdAt: string;
}

export interface StoreOrderStatsDto {
  totalOrders: number;
  pendingOrders: number;
  acceptedOrders: number;
  preparingOrders: number;
  readyForDriverOrders: number;
  pickedUpOrders: number;
  inTransitOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  acceptanceTimeoutOrders: number;
  storeDeliveryOrders: number;
  tamamDeliveryOrders: number;
  pickupFromStoreOrders: number;
  rejectionRatePercent: number;
  ordersToday: number;
  revenueToday: number;
  totalRevenue: number;
  averageOrderValue: number;
  averagePreparationMinutes?: number | null;
  averageDeliveryMinutes?: number | null;
  lastUpdatedAt: string;
}

export interface SubmitAlternativeItemDto {
  originalStoreOrderItemId: string;
  suggestedProductId: string;
  suggestedQuantity: number;
  notes?: string | null;
}

export interface RejectStoreOrderDto {
  reason: StoreRejectionReason;
  reasonDetails?: string | null;
  canSuggestAlternatives: boolean;
  alternatives?: SubmitAlternativeItemDto[] | null;
}

export interface ReportPreparationDelayDto {
  additionalMinutes: number;
  reason?: string | null;
}

export interface StartStoreDeliveryDto {
  storeDriverName?: string | null;
  storeDriverPhone?: string | null;
  estimatedDeliveryAt?: string | null;
  outForDeliveryImmediately: boolean;
}

export interface ReportStoreDeliveryIssueDto {
  reason?: string | null;
}

export interface CancelOrderRequest {
  reason?: string | null;
}

/** @deprecated Use `RejectStoreOrderDto`. */
export interface RejectOrderRequest {
  reason: string;
}

/** @deprecated Legacy DTO. */
export interface UpdateOrderStatusDto {
  status: OrderStatus;
  rejectionReason?: string;
}

// ═════════════════════════════════════════════════════════════════════
// Commissions (Store Owner)
// ═════════════════════════════════════════════════════════════════════

export interface CommissionLineDto {
  id: string;
  storeOrderItemId: string;
  productId: string;
  productName?: string | null;
  lineAmount: number;
  rate: number;
  amount: number;
  isOverrideRate: boolean;
}

export interface CommissionDto {
  id: string;
  storeOrderId: string;
  customerOrderId: string;
  orderNumber?: string | null;
  storeId: string;
  storeNameEn?: string | null;
  storeNameAr?: string | null;
  orderAmount: number;
  rate?: number | null;
  amount: number;
  isProductLevel: boolean;
  isPaid: boolean;
  paidAt?: string | null;
  createdAt: string;
  lines?: CommissionLineDto[] | null;
}

export interface StoreCommissionSummaryDto {
  storeId: string;
  storeNameEn?: string | null;
  totalOrdersCount: number;
  totalOrderVolume: number;
  totalCommissionAmount: number;
  paidCommissionAmount: number;
  unpaidCommissionAmount: number;
  unpaidCount: number;
}

export interface CommissionQueryParams {
  StoreId?: string;
  StoreOrderId?: string;
  IsPaid?: boolean;
  IsProductLevel?: boolean;
  From?: string;
  To?: string;
  PageIndex?: number;
  PageSize?: number;
}

// ═════════════════════════════════════════════════════════════════════
// Store Opening Hours
// ═════════════════════════════════════════════════════════════════════

export interface StoreOpeningHourDto {
  id: string;
  storeId: string;
  dayOfWeek: DayOfWeek;
  openingTime: string;
  closingTime: string;
  isActive: boolean;
  isOvernight: boolean;
  createdAt: string;
}

export interface CreateStoreOpeningHourDto {
  dayOfWeek: DayOfWeek;
  openingTime: string;
  closingTime: string;
  isActive: boolean;
}

export interface UpdateStoreOpeningHourDto {
  dayOfWeek: DayOfWeek;
  openingTime: string;
  closingTime: string;
  isActive: boolean;
}

// ═════════════════════════════════════════════════════════════════════
// Reviews
// ═════════════════════════════════════════════════════════════════════

export interface ReviewDto {
  id: string;
  orderId: string;
  orderNumber?: string;
  reviewerType?: string;
  reviewedType?: string;
  reviewerName?: string;
  reviewedName?: string;
  rating: number;
  comment?: string;
  isAnonymous: boolean;
  storeReply?: string;
  repliedAt?: string;
  createdAt: string;
}

export interface ReviewSummaryDto {
  averageRating: number;
  totalReviews: number;
  ratingDistribution?: Record<string, number>;
  recentReviews?: ReviewDto[];
}

export interface ReplyToReviewRequest {
  reply: string;
}

// ═════════════════════════════════════════════════════════════════════
// Wallet, PIN & P2P Transfers
// ═════════════════════════════════════════════════════════════════════

export interface PaymentNumberDto {
  id: string;
  phoneNumber: string;
  paymentMethod: PaymentMethod | string;
  label?: string;
  isActive: boolean;
}

export interface SubmitTopUpRequestDto {
  amount: number;
  paymentNumberId: string;
  phoneFrom: string;
  paymentMethod: PaymentMethod | string;
  screenshotUrl?: string;
  notes?: string;
}

export interface TopUpRequestDto {
  id: string;
  amount: number;
  status: PaymentConfirmationStatus;
  phoneFrom?: string;
  paymentMethod?: PaymentMethod | string;
  screenshotUrl?: string;
  rejectionReason?: string;
  processedAt?: string;
  createdAt: string;
}

export interface TopUpFilterDto {
  Status?: string;
  From?: string;
  To?: string;
  PageIndex?: number;
  PageSize?: number;
}

export interface WalletTransactionDto {
  id: string;
  type?: TransactionType | string;
  amount: number;
  balanceAfter: number;
  description?: string;
  customerOrderId?: string | null;
  storeOrderId?: string | null;
  deliveryTripId?: string | null;
  orderNumber?: string;
  tripNumber?: string | null;
  referenceNumber?: string;
  createdAt: string;
}

export interface WalletTransactionsQueryParams {
  Type?: TransactionType | string;
  CustomerOrderId?: string;
  StoreOrderId?: string;
  DeliveryTripId?: string;
  From?: string;
  To?: string;
  PageIndex?: number;
  PageSize?: number;
}

export interface WithdrawalDto {
  id: string;
  amount: number;
  status?: WithdrawalStatus;
  notes?: string;
  rejectionReason?: string;
  paymentReference?: string;
  processedAt?: string;
  createdAt: string;
}

export interface WithdrawalsQueryParams {
  Status?: WithdrawalStatus | string;
  From?: string;
  To?: string;
  PageIndex?: number;
  PageSize?: number;
}

export interface WalletSummaryDto {
  walletId: string;
  balance: number;
  totalIn: number;
  totalOut: number;
  currency?: string;
  minimumWithdrawalAmount: number;
  canRequestWithdrawal: boolean;
  pendingWithdrawalCount: number;
  pendingWithdrawalAmount: number;
  recentTransactions?: WalletTransactionDto[];
}

export interface RequestWithdrawalDto {
  amount: number;
}

export interface PinStatusDto {
  isConfigured: boolean;
  isLocked: boolean;
  lockedUntil?: string | null;
  remainingAttempts?: number | null;
  lastChangedAt?: string | null;
}

export interface SetPinRequestDto {
  pin: string;
}

export interface ChangePinRequestDto {
  currentPin: string;
  newPin: string;
}

export interface ResetPinRequestDto {
  password: string;
  newPin: string;
}

export interface RecipientLookupDto {
  phone: string;
}

export interface RecipientLookupResultDto {
  userId: string;
  displayName?: string | null;
  maskedPhone?: string | null;
  avatarUrl?: string | null;
  canReceive: boolean;
  blockReason?: string | null;
}

export interface TransferRequestDto {
  recipientPhone: string;
  amount: number;
  note?: string | null;
  idempotencyKey: string;
  confirmationCode?: string | null;
}

export interface TransferDto {
  id: string;
  amount: number;
  fee: number;
  currency?: string | null;
  status: TransferStatus;
  senderUserId: string;
  senderName?: string | null;
  senderMaskedPhone?: string | null;
  recipientUserId: string;
  recipientName?: string | null;
  recipientMaskedPhone?: string | null;
  note?: string | null;
  createdAt: string;
  completedAt?: string | null;
  direction?: string | null;
}

export interface TransferQueryParams {
  PageIndex?: number;
  PageSize?: number;
  Direction?: string;
  Status?: TransferStatus | string;
  From?: string;
  To?: string;
}

// ═════════════════════════════════════════════════════════════════════
// Notifications
// ═════════════════════════════════════════════════════════════════════

export type NotificationType =
  | "OrderPlaced"
  | "OrderAccepted"
  | "OrderRejected"
  | "OrderPreparing"
  | "OrderReady"
  | "OrderReadyForPickup"
  | "DriverAssigned"
  | "DriverArriving"
  | "OrderPickedUp"
  | "OrderInTransit"
  | "OrderDelivered"
  | "OrderCancelled"
  | "OrderRefundInitiated"
  | "OrderRefundCompleted"
  | "NewDeliveryRequest"
  | "DeliveryOfferExpired"
  | "DeliveryReassigned"
  | "DeliveryFailed"
  | "NewMessage"
  | "ConversationAssigned"
  | "ConversationClosed"
  | "PaymentReceived"
  | "PaymentVerified"
  | "PaymentRejected"
  | "PaymentFailed"
  | "RefundProcessed"
  | "WalletCredited"
  | "WalletDebited"
  | "WithdrawalApproved"
  | "WithdrawalRejected"
  | "WithdrawalCompleted"
  | "LoyaltyEarned"
  | "LoyaltyRedeemed"
  | "LoyaltyExpiring"
  | "ReferralReward"
  | "CouponAvailable"
  | "CouponApproved"
  | "CouponRejected"
  | "StoreApproved"
  | "StoreRejected"
  | "StoreSuspended"
  | "StoreBoosted"
  | "StoreTypeApproved"
  | "StoreTypeRejected"
  | "DriverApproved"
  | "DriverRejected"
  | "DocumentApproved"
  | "DocumentRejected"
  | "DocumentExpiring"
  | "SupervisorAssigned"
  | "DriverRequestApproved"
  | "DriverRequestRejected"
  | "RequestSubmitted"
  | "RequestApproved"
  | "RequestRejected"
  | "ComplaintCreated"
  | "ComplaintResolved"
  | "NewStoreRegistration"
  | "NewDriverRegistration"
  | "OrderIssueReported"
  | "PaymentIssueReported"
  | "System"
  | "MaintenanceMode"
  | "Welcome"
  | "AccountSuspended"
  | "AccountActivated"
  | "PasswordChanged"
  | "Broadcast"
  | "Promotional";

export interface NotificationPayloadDto {
  action?: string;
  targetPage?: string;
  targetId?: string;
  extra?: Record<string, string>;
}

export interface NotificationDto {
  id: string;
  recipientId: string;
  recipientType?: string;
  type?: NotificationType;

  titleAr?: string;
  titleEn?: string;
  bodyAr?: string;
  bodyEn?: string;

  payload?: NotificationPayloadDto;
  isRead: boolean;
  readAt?: string;
  isSent: boolean;
  sentAt?: string;
  isDelivered: boolean;
  deliveredAt?: string;
  createdAt: string;
}

export interface NotificationSummaryDto {
  id: string;
  type?: NotificationType;

  titleAr?: string;
  titleEn?: string;
  bodyAr?: string;
  bodyEn?: string;

  payload?: NotificationPayloadDto;
  isRead: boolean;
  createdAt: string;
}

export type NotificationFilterDto = {
  type?: NotificationType;
  isRead?: boolean;
  from?: string;
  to?: string;
  pageIndex?: number;
  pageSize?: number;
};

export interface UnreadCountDto {
  total: number;
  byType?: Partial<Record<NotificationType, number>>;
}

export interface NotificationPreferencesDto {
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  orderUpdates: boolean;
  promotions: boolean;
  chatMessages: boolean;
  systemAlerts: boolean;
  quietHoursEnabled: boolean;
  quietHoursFrom?: string;
  quietHoursTo?: string;
}

export interface UpdateNotificationPreferencesDto {
  pushEnabled?: boolean;
  emailEnabled?: boolean;
  smsEnabled?: boolean;
  orderUpdates?: boolean;
  promotions?: boolean;
  chatMessages?: boolean;
  systemAlerts?: boolean;
  quietHoursEnabled?: boolean;
  quietHoursFrom?: string;
  quietHoursTo?: string;
}

export interface MarkAllAsReadResultDto {
  countMarkedAsRead: number;
  markedAt: string;
}

// ═════════════════════════════════════════════════════════════════════
// Chat
// ═════════════════════════════════════════════════════════════════════

export type SenderType = "Customer" | "Store" | "Fleet" | "Driver" | "Admin";
export type MessageType = "Text" | "Image" | "File" | "Voice";
export type ChatStatus = "Open" | "Closed";

export interface ConversationDto {
  id: string;
  participantId: string;
  participantType?: SenderType;
  participantName?: string;
  participantProfilePictureUrl?: string;
  customerId: string;
  customerName?: string;
  customerProfilePictureUrl?: string;
  adminId?: string;
  adminName?: string;
  customerOrderId?: string;
  storeOrderId?: string;
  orderNumber?: string;
  status?: ChatStatus;
  subject?: string;
  createdAt: string;
  lastMessageAt?: string;
  messageCount: number;
  unreadCount: number;
  lastMessagePreview?: string;
  lastMessageFrom?: string;
}

export interface ConversationListItemDto {
  id: string;
  participantId: string;
  participantType?: SenderType;
  participantName?: string;
  participantProfilePictureUrl?: string;
  customerId: string;
  customerName?: string;
  customerProfilePictureUrl?: string;
  adminId?: string;
  adminName?: string;
  customerOrderId?: string;
  storeOrderId?: string;
  orderNumber?: string;
  status?: ChatStatus;
  subject?: string;
  unreadCount: number;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  createdAt: string;
}

export interface ConversationCreatedDto {
  id: string;
  participantId: string;
  participantType?: string;
  customerId: string;
  status?: string;
  createdAt: string;
  firstMessage?: MessageDto;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  senderType?: SenderType;
  messageType?: MessageType;
  senderName?: string;
  senderProfilePictureUrl?: string;
  content?: string;
  attachmentUrl?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface SendMessageDto {
  content?: string;
  attachmentUrl?: string;
  messageType?: MessageType;
}

export interface CreateConversationDto {
  subject?: string;
  customerOrderId?: string;
  storeOrderId?: string;
  firstMessage?: string;
}

export interface CloseConversationDto {
  reason?: string;
}

export interface AssignConversationDto {
  adminId: string;
}

export interface ChatUnreadCountDto {
  totalUnread: number;
  conversationsWithUnread: number;
  byConversation?: Record<string, number>;
}

export interface AttachmentUploadResultDto {
  url: string;
  fileName: string;
  sizeInBytes: number;
  contentType: string;
  messageType?: MessageType | string;
}
