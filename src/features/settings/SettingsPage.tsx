import { useState, useEffect, useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/shared/hooks/useLanguage";
import { useToast } from "@shared/components/Toaster";
import { translateText } from "@shared/utils/translate";
import {
  useTheme,
  type AccentColor,
  type ThemeMode,
} from "@app/providers/ThemeProvider";
import {
  useStoreProfile,
  useUpdateStoreProfile,
  useSetStoreAvailability,
  useCloseStore,
  useReopenStore,
  useStoreDeliverySettings,
  useUpdateStoreDeliverySettings,
  useUpdateLogo,
  useUpdateCover,
  useStoreOpeningHours,
  useSaveStoreOpeningHour,
  DAY_KEYS,
  toTimeSpan,
  useSetAcceptsScheduledOrders,
} from "@shared/hooks/useStoreProfile";
import {
  useAvailableStoreTypes,
  useAddStoreType,
  useRemoveStoreType,
} from "@shared/hooks/useStoreTypes";
import { cn } from "@shared/utils/cn";
import { resolveMediaUrl } from "@/shared/utils/Parser";
import { apiClient } from "@/lib/api-client";
import { ENDPOINTS } from "@/config/api";
import type {
  UpdateStoreProfileDto,
  CityListDto,
  StoreProfileDto,
  StoreTypeProfileDto,
  StoreAvailabilityState,
  StoreDeliveryConfirmationMethod,
  UpdateStoreDeliverySettingsDto,
} from "@shared/types";
import { useStore } from "@/app/providers/StoreProvider";

// ============================================
// Types
// ============================================

interface StoreProfileForm {
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  email: string;
  streetAr: string;
  streetEn: string;
  cityId: string;
  city: string;
  latitude: number;
  longitude: number;
  minimumOrderAmount: number;
  estimatedPreparationMinutes: number;
}

interface DeliverySettingsForm {
  supportsOwnDelivery: boolean;
  isOwnDeliveryCurrentlyAvailable: boolean;
  isPickupAvailable: boolean;
  useFixedDeliveryCost: boolean;
  ownDeliveryFixedCost: number;
  ownDeliveryEstimatedMinutes: number;
  ownDeliveryStartHour: string;
  ownDeliveryEndHour: string;
  ownDeliveryCapacity: string;
  confirmationMethod: StoreDeliveryConfirmationMethod;
  serviceAreaGeoJson: string | null;
}

interface WorkingHourForm {
  id?: string;
  dayOfWeek: string;
  dayAr: string;
  dayEn: string;
  openingTime: string;
  closingTime: string;
  isActive: boolean;
  isOvernight?: boolean;
}

// ============================================
// Translations
// ============================================

const t = {
  title: { ar: "الإعدادات", en: "Settings" },
  subtitle: {
    ar: "إدارة إعدادات متجرك وتفضيلاته",
    en: "Manage your store settings and preferences",
  },
  tabProfile: { ar: "الملف التعريفي", en: "Profile" },
  tabDelivery: { ar: "التوصيل", en: "Delivery" },
  tabHours: { ar: "ساعات العمل", en: "Working Hours" },
  tabAppearance: { ar: "المظهر", en: "Appearance" },
  tabImages: { ar: "الصور", en: "Images" },
  profileTitle: { ar: "الملف التعريفي للمتجر", en: "Store Profile" },
  profileDesc: {
    ar: "تحديث معلومات متجرك الأساسية وبيانات الاتصال",
    en: "Update your store information and contact details",
  },
  availabilityTitle: { ar: "حالة توفر المتجر", en: "Store Availability" },
  availabilityDesc: {
    ar: "التحكم في استقبال الطلبات الجديدة وحالة التشغيل الحالية",
    en: "Control whether your store is currently accepting new orders",
  },
  acceptingOrders: { ar: "يستقبل الطلبات", en: "Accepting Orders" },
  notAcceptingOrders: { ar: "لا يستقبل طلبات", en: "Not Accepting Orders" },
  availabilityReason: {
    ar: "السبب (اختياري)",
    en: "Reason (optional)",
  },
  availabilityReasonPlaceholder: {
    ar: "مثال: ضغط طلبات مرتفع أو صيانة...",
    en: "e.g. High order volume or maintenance...",
  },
  reopenStore: { ar: "إعادة فتح المتجر", en: "Reopen Store" },
  availabilityUpdated: {
    ar: "تم تحديث حالة المتجر بنجاح",
    en: "Store availability updated",
  },
  acceptsScheduledOrders: {
    ar: "استقبال الطلبات المجدولة",
    en: "Accept Scheduled Orders",
  },
  acceptsScheduledOrdersHint: {
    ar: "عند التفعيل، يمكن للعملاء جدولة طلباتهم لوقت لاحق. عند الإيقاف، تظهر فقط الطلبات العادية (فورية).",
    en: "When enabled, customers can schedule orders for a future slot. When disabled, only immediate (normal) orders are accepted.",
  },
  scheduledOrdersUpdated: {
    ar: "تم تحديث إعدادات الطلبات المجدولة",
    en: "Scheduled orders setting updated",
  },
  acceptsScheduledOrdersUnavailable: {
    ar: "لا يمكن تغيير هذا الإعداد أثناء معالجة إجراء آخر",
    en: "Cannot change this setting while another action is in progress",
  },
  deliveryTitle: { ar: "إعدادات التوصيل الخاص", en: "Own Delivery Settings" },
  deliveryDesc: {
    ar: "تهيئة التوصيل الذاتي للمتجر والتكلفة وطريقة التأكيد",
    en: "Configure store-managed delivery, fees, hours, and confirmation method",
  },
  pickupSectionTitle: {
    ar: "الاستلام من المتجر",
    en: "Pickup from Store",
  },
  pickupSectionDesc: {
    ar: "السماح للعملاء باستلام طلباتهم من المتجر بدون رسوم توصيل. هذا الإعداد مستقل عن التوصيل الخاص بالمتجر.",
    en: "Allow customers to collect orders directly from the store with no delivery fees. Independent from store-owned delivery.",
  },
  pickupAvailable: {
    ar: "تفعيل الاستلام من المتجر",
    en: "Enable Pickup from Store",
  },
  pickupAvailableHint: {
    ar: "عند التفعيل، يمكن للعملاء اختيار الاستلام من المتجر أثناء إتمام الطلب — بدون أي رسوم توصيل.",
    en: "When enabled, customers can choose pickup during checkout — no delivery fees apply.",
  },
  pickupUpdated: {
    ar: "تم تحديث إعدادات الاستلام من المتجر",
    en: "Pickup availability updated",
  },
  supportsOwnDelivery: {
    ar: "تفعيل التوصيل الخاص بالمتجر",
    en: "Enable Store Own Delivery",
  },
  isOwnDeliveryAvailable: {
    ar: "متاح حالياً للتوصيل",
    en: "Currently Available for Delivery",
  },
  useFixedDeliveryCost: {
    ar: "تحديد رسوم توصيل خاصة",
    en: "Use Custom Delivery Fee",
  },
  useFixedDeliveryCostHint: {
    ar: "عند الإيقاف يتم احتساب رسوم التوصيل تلقائياً حسب المنصة",
    en: "When off, delivery fee is calculated automatically by the platform distance matrix",
  },
  fixedCostRequired: {
    ar: "يرجى إدخال رسوم توصيل ثابتة أكبر من صفر",
    en: "Please enter a fixed delivery fee greater than zero",
  },
  ownDeliveryFixedCost: {
    ar: "رسوم التوصيل (لكل كم)",
    en: "Delivery Cost (Per Km)",
  },
  ownDeliveryEstimatedMinutes: {
    ar: "وقت التوصيل المتوقع (دقيقة)",
    en: "Estimated Delivery Time (min)",
  },
  ownDeliveryStartHour: {
    ar: "بداية ساعات التوصيل",
    en: "Delivery Start Hour",
  },
  ownDeliveryEndHour: {
    ar: "نهاية ساعات التوصيل",
    en: "Delivery End Hour",
  },
  ownDeliveryCapacity: {
    ar: "السعة القصوى للتوصيل (اختياري)",
    en: "Delivery Capacity (optional)",
  },
  confirmationMethod: {
    ar: "طريقة تأكيد التسليم",
    en: "Delivery Confirmation Method",
  },
  hoursTitle: { ar: "ساعات العمل", en: "Working Hours" },
  hoursDesc: {
    ar: "حدد أوقات عمل متجرك لكل يوم من أيام الأسبوع",
    en: "Set your store operating hours for each day",
  },
  overnight: { ar: "يمتد لليوم التالي", en: "Overnight" },
  appearanceTitle: { ar: "المظهر", en: "Appearance" },
  appearanceDesc: {
    ar: "تخصيص مظهر لوحة التحكم حسب تفضيلاتك",
    en: "Customize your dashboard appearance",
  },
  imagesTitle: { ar: "صور المتجر", en: "Store Images" },
  imagesDesc: {
    ar: "تحديث شعار وصورة غلاف متجرك",
    en: "Update your store logo and cover image",
  },
  storeNameAr: { ar: "اسم المتجر (عربي)", en: "Store Name (Arabic)" },
  storeNameEn: { ar: "اسم المتجر (إنجليزي)", en: "Store Name (English)" },
  email: { ar: "البريد الإلكتروني", en: "Email Address" },
  descriptionAr: { ar: "الوصف (عربي)", en: "Description (Arabic)" },
  descriptionEn: { ar: "الوصف (إنجليزي)", en: "Description (English)" },
  streetAr: { ar: "الشارع (عربي)", en: "Street (Arabic)" },
  streetEn: { ar: "الشارع (إنجليزي)", en: "Street (English)" },
  city: { ar: "المدينة", en: "City" },
  currentCity: { ar: "الحالية", en: "Current" },
  changeCity: { ar: "— تغيير المدينة —", en: "— Change city —" },
  loadingCities: { ar: "جاري تحميل المدن...", en: "Loading cities..." },
  minimumOrderAmount: { ar: "الحد الأدنى للطلب", en: "Minimum Order Amount" },
  estimatedPreparationMinutes: {
    ar: "وقت التحضير (دقيقة)",
    en: "Preparation Time (min)",
  },
  closed: { ar: "مغلق", en: "Closed" },
  to: { ar: "إلى", en: "to" },
  themeSection: { ar: "المظهر", en: "Theme" },
  themeLight: { ar: "فاتح", en: "Light" },
  themeDark: { ar: "داكن", en: "Dark" },
  themeSystem: { ar: "النظام", en: "System" },
  accentSection: { ar: "لون التمييز", en: "Accent Color" },
  saveChanges: { ar: "حفظ التغييرات", en: "Save Changes" },
  saving: { ar: "جاري الحفظ...", en: "Saving..." },
  saveSuccess: {
    ar: "تم حفظ الإعدادات بنجاح",
    en: "Settings saved successfully",
  },
  saveError: { ar: "فشل حفظ الإعدادات", en: "Failed to save settings" },
  logo: { ar: "شعار المتجر", en: "Store Logo" },
  cover: { ar: "صورة الغلاف", en: "Cover Image" },
  uploadLogo: { ar: "رفع شعار", en: "Upload Logo" },
  uploadCover: { ar: "رفع غلاف", en: "Upload Cover" },
  uploadSuccess: {
    ar: "تم رفع الصورة بنجاح",
    en: "Image uploaded successfully",
  },
  uploadError: { ar: "فشل رفع الصورة", en: "Failed to upload image" },
  imageTypeError: {
    ar: "يرجى اختيار صورة بصيغة JPEG, PNG, WebP أو GIF",
    en: "Please select a JPEG, PNG, WebP or GIF image",
  },
  imageSizeError: {
    ar: "حجم الصورة يجب أن يكون أقل من 5 ميجابايت",
    en: "Image size must be less than 5MB",
  },
  optional: { ar: "اختياري", en: "Optional" },
  phone: { ar: "رقم الهاتف", en: "Phone Number" },
  days: {
    sunday: { ar: "الأحد", en: "Sunday" },
    monday: { ar: "الإثنين", en: "Monday" },
    tuesday: { ar: "الثلاثاء", en: "Tuesday" },
    wednesday: { ar: "الأربعاء", en: "Wednesday" },
    thursday: { ar: "الخميس", en: "Thursday" },
    friday: { ar: "الجمعة", en: "Friday" },
    saturday: { ar: "السبت", en: "Saturday" },
  },
  tabStoreTypes: { ar: "أنواع المتجر", en: "Store Types" },
  storeTypesTitle: { ar: "أنواع المتجر", en: "Store Types" },
  storeTypesDesc: {
    ar: "إدارة أنواع المتجر المعتمدة لمتجرك",
    en: "Manage your store's approved types",
  },
  approvedTypes: { ar: "الأنواع المعتمدة", en: "Approved Types" },
  pendingTypes: { ar: "الأنواع قيد المراجعة", en: "Pending Types" },
  noApprovedTypes: {
    ar: "لا توجد أنواع معتمدة للمتجر",
    en: "No approved store types",
  },
  addStoreType: { ar: "إضافة نوع", en: "Add Type" },
  removeStoreType: { ar: "إزالة", en: "Remove" },
  typeAdded: {
    ar: "تم إضافة نوع المتجر بنجاح",
    en: "Store type added successfully",
  },
  typeRemoved: {
    ar: "تم إزالة نوع المتجر بنجاح",
    en: "Store type removed successfully",
  },
  selectStoreType: { ar: "اختر نوع المتجر", en: "Select store type" },
};

const AVAILABILITY_STATES: Array<{
  value: StoreAvailabilityState;
  ar: string;
  en: string;
  badgeClass: string;
}> = [
  {
    value: "Open",
    ar: "مفتوح",
    en: "Open",
    badgeClass:
      "bg-success-50 text-success-700 border-success-200 dark:bg-success-500/10 dark:text-success-400 dark:border-success-500/20",
  },
  {
    value: "Busy",
    ar: "مشغول",
    en: "Busy",
    badgeClass:
      "bg-warning-50 text-warning-700 border-warning-200 dark:bg-warning-500/10 dark:text-warning-400 dark:border-warning-500/20",
  },
  {
    value: "TemporarilyPaused",
    ar: "متوقف مؤقتاً",
    en: "Temporarily Paused",
    badgeClass:
      "bg-warning-50 text-warning-700 border-warning-200 dark:bg-warning-500/10 dark:text-warning-400 dark:border-warning-500/20",
  },
  {
    value: "Unavailable",
    ar: "غير متاح",
    en: "Unavailable",
    badgeClass:
      "bg-surface-100 text-surface-600 border-surface-200 dark:bg-surface-800 dark:text-surface-400 dark:border-surface-700",
  },
  {
    value: "Closed",
    ar: "مغلق",
    en: "Closed",
    badgeClass:
      "bg-error-50 text-error-700 border-error-200 dark:bg-error-500/10 dark:text-error-400 dark:border-error-500/20",
  },
];

const CONFIRMATION_METHODS: Array<{
  value: StoreDeliveryConfirmationMethod;
  ar: string;
  en: string;
}> = [
  {
    value: "StoreAppButton",
    ar: "زر تطبيق المتجر",
    en: "Store App Button",
  },
  {
    value: "CustomerOtp",
    ar: "رمز تحقق العميل (OTP)",
    en: "Customer OTP",
  },
];

// ============================================
// Default Working Hours
// ============================================

const defaultWorkingHours: WorkingHourForm[] = DAY_KEYS.map((day) => ({
  dayOfWeek: day,
  dayAr: t.days[day as keyof typeof t.days]?.ar || day,
  dayEn: t.days[day as keyof typeof t.days]?.en || day,
  openingTime: day === "friday" ? "14:00" : "08:00",
  closingTime: "23:00",
  isActive: true,
}));

// ============================================
// Toggle Switch Component
// ============================================

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}> = ({ checked, onChange, disabled = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => !disabled && onChange(!checked)}
    disabled={disabled}
    className={cn(
      "relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 flex-shrink-0",
      checked
        ? "bg-primary-600 dark:bg-primary-500"
        : "bg-surface-300 dark:bg-surface-600",
      disabled && "opacity-50 cursor-not-allowed",
    )}
  >
    <span
      className={cn(
        "inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200",
        checked
          ? "ltr:translate-x-6 rtl:-translate-x-6"
          : "ltr:translate-x-1 rtl:-translate-x-1",
      )}
    />
  </button>
);

// ============================================
// StoreTypesSection
// ============================================

const StoreTypesSection: React.FC<{
  store?: StoreProfileDto;
  isAr: boolean;
  lang: (obj: { ar: string; en: string }) => string;
  onTypesChanged?: () => void;
}> = ({ store, isAr, lang, onTypesChanged }) => {
  const toast = useToast();

  const storeCategoryId = store?.storeCategoryId || undefined;

  const { data: availableTypes = [], isLoading: typesLoading } =
    useAvailableStoreTypes(storeCategoryId);

  const addStoreType = useAddStoreType();
  const removeStoreType = useRemoveStoreType();

  const [selectedTypeId, setSelectedTypeId] = useState<string>("");
  const [isAdding, setIsAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const approvedTypes: StoreTypeProfileDto[] = store?.approvedTypes ?? [];
  const pendingTypes: StoreTypeProfileDto[] = store?.pendingTypes ?? [];

  const getTypeName = (type: { nameAr?: string; nameEn?: string }) =>
    isAr ? type.nameAr || type.nameEn || "" : type.nameEn || type.nameAr || "";

  const handleAddType = async () => {
    if (!selectedTypeId) {
      toast.error(
        isAr ? "يرجى اختيار نوع المتجر" : "Please select a store type",
      );
      return;
    }

    setIsAdding(true);
    try {
      await addStoreType.mutateAsync(selectedTypeId);
      toast.success(lang(t.typeAdded));
      setSelectedTypeId("");
      onTypesChanged?.();
    } catch {
      toast.error(lang(t.saveError));
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveType = async (type: StoreTypeProfileDto) => {
    const mappingId = type.storeTypeMappingId;
    if (!mappingId) {
      toast.error(isAr ? "معرف غير صالح" : "Invalid mapping id");
      return;
    }

    setRemovingId(mappingId);
    try {
      await removeStoreType.mutateAsync(mappingId);
      toast.success(lang(t.typeRemoved));
      onTypesChanged?.();
    } catch {
      toast.error(lang(t.saveError));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Approved Types */}
      <div>
        <h4 className="text-sm font-semibold text-surface-700 dark:text-surface-300 mb-3">
          {lang(t.approvedTypes)}
          <span className="text-xs font-normal text-surface-400 ms-2">
            ({approvedTypes.length})
          </span>
        </h4>
        {approvedTypes.length === 0 ? (
          <div className="text-center py-8 bg-surface-50 dark:bg-surface-800/50 rounded-xl border border-dashed border-surface-200 dark:border-surface-700">
            <p className="text-sm text-surface-500 dark:text-surface-400">
              {lang(t.noApprovedTypes)}
            </p>
            {(store?.storeCategoryNameAr || store?.storeCategoryNameEn) && (
              <p className="text-xs text-surface-400 dark:text-surface-500 mt-2">
                {isAr
                  ? `تصنيف المتجر: ${store.storeCategoryNameAr ?? store.storeCategoryNameEn}`
                  : `Store category: ${store.storeCategoryNameEn ?? store.storeCategoryNameAr}`}
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {approvedTypes.map((type) => (
              <div
                key={type.storeTypeMappingId || type.storeTypeId}
                className="flex items-center justify-between p-4 rounded-xl bg-surface-50 dark:bg-surface-800/50 border border-surface-200 dark:border-surface-700"
              >
                <div>
                  <p className="text-sm font-medium text-surface-900 dark:text-white">
                    {getTypeName(type)}
                  </p>
                </div>
                {/* <button
                  type="button"
                  onClick={() => handleRemoveType(type)}
                  disabled={removingId === type.storeTypeMappingId}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10 transition-colors disabled:opacity-50"
                >
                  {removingId === type.storeTypeMappingId ? (
                    <svg
                      className="w-4 h-4 animate-spin"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                  ) : (
                    lang(t.removeStoreType)
                  )}
                </button> */}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Types */}
      {pendingTypes.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-surface-700 dark:text-surface-300 mb-3">
            {lang(t.pendingTypes)}
            <span className="text-xs font-normal text-surface-400 ms-2">
              ({pendingTypes.length})
            </span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pendingTypes.map((type) => (
              <div
                key={type.storeTypeMappingId || type.storeTypeId}
                className="flex items-center justify-between p-4 rounded-xl bg-warning-50 dark:bg-warning-500/5 border border-warning-200 dark:border-warning-500/20"
              >
                <div>
                  <p className="text-sm font-medium text-surface-900 dark:text-white">
                    {getTypeName(type)}
                  </p>
                  <p className="text-xs text-warning-600 dark:text-warning-400">
                    {isAr ? "قيد المراجعة" : "Pending approval"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-medium bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400">
                    {isAr ? "مراجعة" : "Pending"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveType(type)}
                    disabled={removingId === type.storeTypeMappingId}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10 transition-colors disabled:opacity-50"
                  >
                    {removingId === type.storeTypeMappingId ? (
                      <svg
                        className="w-4 h-4 animate-spin"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>
                    ) : (
                      lang(t.removeStoreType)
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!storeCategoryId && (
        <div className="rounded-xl bg-warning-50 dark:bg-warning-500/5 border border-warning-200 dark:border-warning-500/20 p-3 text-xs text-warning-700 dark:text-warning-400">
          {isAr
            ? "لم يتم تعيين تصنيف لمتجرك بعد — تواصل مع الدعم لتعيينه قبل إضافة أنواع."
            : "Your store has no category assigned yet — contact support before adding types."}
        </div>
      )}

      {/* Add New Type */}
      <div className="pt-4 border-t border-surface-200 dark:border-surface-700">
        <h4 className="text-sm font-semibold text-surface-700 dark:text-surface-300 mb-3">
          {lang(t.addStoreType)}
        </h4>
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={selectedTypeId}
            onChange={(e) => setSelectedTypeId(e.target.value)}
            className={cn(
              "flex-1 px-4 py-3 rounded-xl text-sm transition-all duration-200",
              "bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white",
              "placeholder:text-surface-400 dark:placeholder:text-surface-500",
              "border-2 border-transparent",
              "focus:outline-none focus:border-primary-500/50 focus:bg-surface-50 dark:focus:bg-surface-800/50",
            )}
            disabled={typesLoading || isAdding}
          >
            <option value="">
              {typesLoading
                ? isAr
                  ? "جاري التحميل..."
                  : "Loading..."
                : lang(t.selectStoreType)}
            </option>
            {availableTypes.map((type) => {
              const isAlreadyAdded = [...approvedTypes, ...pendingTypes].some(
                (existing) => existing.storeTypeId === type.id,
              );
              return (
                <option key={type.id} value={type.id} disabled={isAlreadyAdded}>
                  {getTypeName(type)}
                  {isAlreadyAdded ? ` (${isAr ? "مضاف" : "Added"})` : ""}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={handleAddType}
            disabled={!selectedTypeId || isAdding || typesLoading}
            className={cn(
              "px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200",
              "bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.98]",
              "dark:bg-primary-500 dark:hover:bg-primary-600",
              "shadow-sm hover:shadow-md",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "flex items-center justify-center gap-2",
            )}
          >
            {isAdding ? (
              <>
                <svg
                  className="w-4 h-4 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                {isAr ? "جاري الإضافة..." : "Adding..."}
              </>
            ) : (
              lang(t.addStoreType)
            )}
          </button>
        </div>
        {typesLoading && (
          <p className="text-xs text-surface-400 dark:text-surface-500 mt-2">
            {isAr ? "جاري تحميل الأنواع..." : "Loading types..."}
          </p>
        )}
      </div>
    </div>
  );
};

// ============================================
// SettingsPage — Main Component
// ============================================

export const SettingsPage: React.FC = () => {
  const { data: store, isLoading, refetch: refetchProfile } = useStoreProfile();
  const updateProfile = useUpdateStoreProfile();
  const setAvailability = useSetStoreAvailability();
  const closeStore = useCloseStore();
  const reopenStore = useReopenStore();
  const { data: deliverySettingsData, isLoading: deliveryLoading } =
    useStoreDeliverySettings();
  const updateDeliverySettings = useUpdateStoreDeliverySettings();

  const {
    theme: themeMode,
    setTheme,
    accent,
    setAccent,
    availableAccents,
  } = useTheme();
  const { currentLanguage } = useLanguage();
  const toast = useToast();
  const { refreshStore } = useStore();

  const uploadLogo = useUpdateLogo();
  const uploadCover = useUpdateCover();

  // Opening hours — served from React Query; no raw fetch in the component
  const { data: serverHours = [], isLoading: hoursLoading } =
    useStoreOpeningHours();
  const saveHour = useSaveStoreOpeningHour();

  // Cities lookup — source for the `cityId` dropdown in the profile tab.
  const { data: cities = [], isLoading: citiesLoading } = useQuery<
    CityListDto[]
  >({
    queryKey: ["cities", "lookup"],
    queryFn: async () => {
      const { data } = await apiClient.get<CityListDto[]>(
        ENDPOINTS.BROWSE.CITIES_LOOKUP,
      );
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });

  const isAr = currentLanguage === "ar";
  const lang = (obj: { ar: string; en: string }) => (isAr ? obj.ar : obj.en);

  type TabKey =
    | "profile"
    | "delivery"
    | "hours"
    | "storeTypes"
    | "images"
    | "appearance";
  const [activeTab, setActiveTab] = useState<TabKey>("profile");
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingDelivery, setIsSavingDelivery] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);
  const [coverImgError, setCoverImgError] = useState(false);
  const [availabilityReason, setAvailabilityReason] = useState("");
  const [availabilityWarning, setAvailabilityWarning] =
    useState<AvailabilityWarningState | null>(null);
  const [isSavingScheduledFlag, setIsSavingScheduledFlag] = useState(false);

  useEffect(() => {
    if (activeTab === "storeTypes") {
      refetchProfile();
    }
  }, [activeTab, refetchProfile]);

  useEffect(() => {
    setLogoImgError(false);
  }, [store?.logoUrl]);

  useEffect(() => {
    setCoverImgError(false);
  }, [store?.coverImageUrl]);

  const [profile, setProfile] = useState<StoreProfileForm>({
    nameAr: "",
    nameEn: "",
    descriptionAr: "",
    descriptionEn: "",
    email: "",
    streetAr: "",
    streetEn: "",
    cityId: "",
    city: "",
    latitude: 0,
    longitude: 0,
    minimumOrderAmount: 0,
    estimatedPreparationMinutes: 15,
  });

  const [deliveryForm, setDeliveryForm] = useState<DeliverySettingsForm>({
    supportsOwnDelivery: false,
    isOwnDeliveryCurrentlyAvailable: false,
    isPickupAvailable: false,
    useFixedDeliveryCost: false,
    ownDeliveryFixedCost: 0,
    ownDeliveryEstimatedMinutes: 30,
    ownDeliveryStartHour: "",
    ownDeliveryEndHour: "",
    ownDeliveryCapacity: "",
    confirmationMethod: "StoreAppButton",
    serviceAreaGeoJson: null,
  });

  interface AvailabilityWarningState {
    rawMessage: string;
    translatedAr?: string;
    activeAcceptedOrdersCount?: number;
  }

  const ACTIVE_ORDERS_WARNING_REGEX =
    /you have (\d+) active accepted order\(s\)/i;

  function formatActiveOrdersWarningAr(count: number): string {
    if (count === 1) {
      return "لديك طلب مقبول نشط واحد يجب إتمامه ما لم يتم رفضه أو إلغاؤه صراحةً.";
    }
    if (count === 2) {
      return "لديك طلبان مقبولان نشطان يجب إتمامهما ما لم يتم رفضهما أو إلغاؤهما صراحةً.";
    }
    const mod100 = count % 100;
    if (mod100 >= 3 && mod100 <= 10) {
      return `لديك ${count} طلبات مقبولة نشطة يجب إتمامها ما لم يتم رفضها أو إلغاؤها صراحةً.`;
    }
    if (mod100 >= 11) {
      return `لديك ${count} طلباً مقبولاً نشطاً يجب إتمامها ما لم يتم رفضها أو إلغاؤها صراحةً.`;
    }
    return `لديك ${count} طلب مقبول نشط يجب إتمامها ما لم يتم رفضها أو إلغاؤها صراحةً.`;
  }

  const availabilityWarningText = useMemo(() => {
    if (!availabilityWarning) return null;
    if (!isAr) return availabilityWarning.rawMessage;
    return availabilityWarning.translatedAr || availabilityWarning.rawMessage;
  }, [availabilityWarning, isAr]);

  // ═══════════════════════════════════════════════════════════════════
  // Availability state handlers
  // ═══════════════════════════════════════════════════════════════════

  const currentAvailabilityState: StoreAvailabilityState = useMemo(() => {
    const raw = store?.availabilityState;
    if (
      raw === "Open" ||
      raw === "Busy" ||
      raw === "TemporarilyPaused" ||
      raw === "Unavailable" ||
      raw === "Closed"
    ) {
      return raw;
    }
    if (!store?.isOpen) return "Closed";
    return store.isBusy ? "Busy" : "Open";
  }, [store]);

  const isAvailabilityBusy =
    setAvailability.isPending || closeStore.isPending || reopenStore.isPending;

  const acceptsScheduledOrders = store?.acceptsScheduledOrders ?? true;

  const isScheduledToggleBusy = isSavingScheduledFlag || isAvailabilityBusy;

  const handleAvailabilityChange = async (
    nextState: StoreAvailabilityState,
  ) => {
    if (nextState === currentAvailabilityState || isAvailabilityBusy) return;
    setAvailabilityWarning(null);
    try {
      let result;
      if (nextState === "Closed") {
        result = await closeStore.mutateAsync({
          reason: availabilityReason.trim() || null,
        });
      } else if (
        currentAvailabilityState === "Closed" &&
        nextState === "Open"
      ) {
        result = await reopenStore.mutateAsync();
      } else {
        result = await setAvailability.mutateAsync({
          state: nextState,
          reason: availabilityReason.trim() || null,
        });
      }

      if (result?.warningMessage) {
        const match = result.warningMessage.match(ACTIVE_ORDERS_WARNING_REGEX);
        const parsedCount =
          result.activeAcceptedOrdersCount > 0
            ? result.activeAcceptedOrdersCount
            : match
              ? Number(match[1])
              : undefined;

        let translatedAr: string | undefined;
        if (parsedCount !== undefined && match) {
          translatedAr = formatActiveOrdersWarningAr(parsedCount);
        } else {
          try {
            translatedAr = await translateText(result.warningMessage, "ar");
          } catch {
            translatedAr = result.warningMessage;
          }
        }

        setAvailabilityWarning({
          rawMessage: result.warningMessage,
          translatedAr,
          activeAcceptedOrdersCount: parsedCount,
        });
      }

      setAvailabilityReason("");
      await refreshStore();
      toast.success(lang(t.availabilityUpdated));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : lang(t.saveError));
    }
  };

  const setAcceptsScheduledOrders = useSetAcceptsScheduledOrders();

  const handleToggleScheduledOrders = async (checked: boolean) => {
    if (!store || isScheduledToggleBusy) return;
    if (checked === acceptsScheduledOrders) return;

    setIsSavingScheduledFlag(true);
    try {
      await setAcceptsScheduledOrders.mutateAsync(checked);
      await refreshStore();
      toast.success(lang(t.scheduledOrdersUpdated));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : lang(t.saveError));
    } finally {
      setIsSavingScheduledFlag(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════
  // Opening hours — optimistic overlay
  // ═══════════════════════════════════════════════════════════════════
  const [pendingHourEdits, setPendingHourEdits] = useState<
    Record<string, Partial<WorkingHourForm>>
  >({});

  const workingHours: WorkingHourForm[] = useMemo(() => {
    return DAY_KEYS.map((day) => {
      const defaults = defaultWorkingHours.find((h) => h.dayOfWeek === day)!;
      const server = serverHours.find((h) => h.dayOfWeek.toLowerCase() === day);
      const base: WorkingHourForm = server
        ? {
            ...defaults,
            id: server.id,
            openingTime: server.openingTime.slice(0, 5),
            closingTime: server.closingTime.slice(0, 5),
            isActive: server.isActive,
            isOvernight: server.isOvernight,
          }
        : { ...defaults, isActive: false };
      const overlay = pendingHourEdits[day];
      return overlay ? { ...base, ...overlay } : base;
    });
  }, [serverHours, pendingHourEdits]);

  const handleHourChange = (day: string, patch: Partial<WorkingHourForm>) => {
    setPendingHourEdits((prev) => ({
      ...prev,
      [day]: { ...(prev[day] ?? {}), ...patch },
    }));

    const current = workingHours.find((h) => h.dayOfWeek === day)!;
    const merged = { ...current, ...patch };

    saveHour.mutate(
      {
        id: merged.id,
        dayOfWeek: merged.dayOfWeek,
        openingTime: merged.openingTime,
        closingTime: merged.closingTime,
        isActive: merged.isActive,
      },
      {
        onSuccess: () => {
          setPendingHourEdits((prev) => {
            const next = { ...prev };
            delete next[day];
            return next;
          });
        },
        onError: () => {
          setPendingHourEdits((prev) => {
            const next = { ...prev };
            delete next[day];
            return next;
          });
          toast.error(lang(t.saveError));
        },
      },
    );
  };

  // ═══════════════════════════════════════════════════════════════════
  // Profile save
  // ═══════════════════════════════════════════════════════════════════

  const handleSaveProfile = useCallback(async () => {
    setIsSaving(true);
    try {
      const selectedCity = cities.find((c) => c.id === profile.cityId);
      const dto: UpdateStoreProfileDto = {
        nameAr: profile.nameAr.trim() || undefined,
        nameEn: profile.nameEn.trim() || undefined,
        descriptionAr: profile.descriptionAr.trim() || undefined,
        descriptionEn: profile.descriptionEn.trim() || undefined,
        email: profile.email.trim() || undefined,
        latitude: Number(profile.latitude) || 0,
        longitude: Number(profile.longitude) || 0,
        streetAr: profile.streetAr.trim() || undefined,
        streetEn: profile.streetEn.trim() || undefined,
        cityId: profile.cityId || undefined,
        cityAr: selectedCity?.nameAr || store?.cityAr || undefined,
        cityEn: selectedCity?.nameEn || store?.cityEn || undefined,
        minimumOrderAmount: Math.max(
          0,
          Number(profile.minimumOrderAmount) || 0,
        ),
        estimatedPreparationMinutes: Math.max(
          1,
          Number(profile.estimatedPreparationMinutes) || 15,
        ),
      };
      await updateProfile.mutateAsync(dto);
      await refreshStore();
      toast.success(isAr ? t.saveSuccess.ar : t.saveSuccess.en);
    } catch {
      toast.error(isAr ? t.saveError.ar : t.saveError.en);
    } finally {
      setIsSaving(false);
    }
  }, [profile, cities, store, updateProfile, refreshStore, toast, isAr]);

  // ═══════════════════════════════════════════════════════════════════
  // Delivery settings save
  // ═══════════════════════════════════════════════════════════════════

  const handleSaveDeliverySettings = async () => {
    if (
      deliveryForm.supportsOwnDelivery &&
      deliveryForm.useFixedDeliveryCost &&
      (!deliveryForm.ownDeliveryFixedCost ||
        deliveryForm.ownDeliveryFixedCost <= 0)
    ) {
      toast.error(lang(t.fixedCostRequired));
      return;
    }

    setIsSavingDelivery(true);
    try {
      const capacityTrimmed = deliveryForm.ownDeliveryCapacity.trim();
      const dto: UpdateStoreDeliverySettingsDto = {
        supportsOwnDelivery: deliveryForm.supportsOwnDelivery,
        isOwnDeliveryCurrentlyAvailable:
          deliveryForm.supportsOwnDelivery &&
          deliveryForm.isOwnDeliveryCurrentlyAvailable,
        isPickupAvailable: deliveryForm.isPickupAvailable,
        ownDeliveryFixedCost:
          deliveryForm.supportsOwnDelivery && deliveryForm.useFixedDeliveryCost
            ? Math.max(0, Number(deliveryForm.ownDeliveryFixedCost) || 0)
            : 0,
        ownDeliveryEstimatedMinutes: Math.max(
          1,
          Number(deliveryForm.ownDeliveryEstimatedMinutes) || 30,
        ),
        ownDeliveryStartHour: deliveryForm.ownDeliveryStartHour
          ? toTimeSpan(deliveryForm.ownDeliveryStartHour)
          : null,
        ownDeliveryEndHour: deliveryForm.ownDeliveryEndHour
          ? toTimeSpan(deliveryForm.ownDeliveryEndHour)
          : null,
        ownDeliveryCapacity:
          capacityTrimmed !== ""
            ? Math.max(1, Number(capacityTrimmed) || 1)
            : null,
        confirmationMethod: deliveryForm.confirmationMethod,
        serviceAreaGeoJson: deliveryForm.serviceAreaGeoJson,
      };
      await updateDeliverySettings.mutateAsync(dto);
      await refreshStore();
      toast.success(lang(t.saveSuccess));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : lang(t.saveError));
    } finally {
      setIsSavingDelivery(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════
  // Image uploads
  // ═══════════════════════════════════════════════════════════════════

  const handleImageUpload = async (file: File, type: "logo" | "cover") => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      toast.error(lang(t.imageTypeError));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(lang(t.imageSizeError));
      return;
    }

    if (type === "logo") setIsUploadingLogo(true);
    else setIsUploadingCover(true);

    try {
      if (type === "logo") {
        const updated = await uploadLogo.mutateAsync(file);
        if (!updated?.logoUrl) throw new Error("No logo URL returned");
        setLogoImgError(false);
      } else {
        const updated = await uploadCover.mutateAsync(file);
        if (!updated?.coverImageUrl) throw new Error("No cover URL returned");
        setCoverImgError(false);
      }

      await refreshStore();
      toast.success(lang(t.uploadSuccess));
    } catch (error) {
      console.error("Upload error:", error);
      toast.error(error instanceof Error ? error.message : lang(t.uploadError));
    } finally {
      if (type === "logo") setIsUploadingLogo(false);
      else setIsUploadingCover(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════
  // Hydrate profile & delivery settings
  // ═══════════════════════════════════════════════════════════════════

  useEffect(() => {
    if (!store) return;

    const directCityId = store.cityId || "";
    const storeCityName =
      (isAr ? store.cityAr || store.cityEn : store.cityEn || store.cityAr) ||
      "";

    const matchedCityId =
      directCityId ||
      (storeCityName && cities.length > 0
        ? (cities.find(
            (c) =>
              c.nameEn?.toLowerCase() === storeCityName.toLowerCase() ||
              c.nameAr === storeCityName,
          )?.id ?? "")
        : "");

    setProfile({
      nameAr: store.nameAr || "",
      nameEn: store.nameEn || "",
      descriptionAr: store.descriptionAr || "",
      descriptionEn: store.descriptionEn || "",
      email: store.email || "",
      streetAr: store.streetAr || "",
      streetEn: store.streetEn || "",
      cityId: matchedCityId,
      city: storeCityName,
      latitude: store.latitude || 0,
      longitude: store.longitude || 0,
      minimumOrderAmount: store.minimumOrderAmount || 0,
      estimatedPreparationMinutes: store.estimatedPreparationMinutes || 15,
    });
  }, [store, cities, isAr]);

  useEffect(() => {
    const ds = deliverySettingsData ?? store?.deliverySettings;
    if (!ds) return;

    const methodRaw = ds.confirmationMethod;
    const confirmationMethod: StoreDeliveryConfirmationMethod =
      methodRaw === "CustomerOtp" || methodRaw === "Webhook"
        ? methodRaw
        : "StoreAppButton";

    const fixedCost = ds.ownDeliveryFixedCost ?? 0;

    setDeliveryForm({
      supportsOwnDelivery: ds.supportsOwnDelivery,
      isOwnDeliveryCurrentlyAvailable: ds.isOwnDeliveryCurrentlyAvailable,
      isPickupAvailable: ds.isPickupAvailable ?? false,
      useFixedDeliveryCost: fixedCost > 0,
      ownDeliveryFixedCost: fixedCost,
      ownDeliveryEstimatedMinutes: ds.ownDeliveryEstimatedMinutes || 30,
      ownDeliveryStartHour: ds.ownDeliveryStartHour
        ? ds.ownDeliveryStartHour.slice(0, 5)
        : "",
      ownDeliveryEndHour: ds.ownDeliveryEndHour
        ? ds.ownDeliveryEndHour.slice(0, 5)
        : "",
      ownDeliveryCapacity:
        ds.ownDeliveryCapacity !== null && ds.ownDeliveryCapacity !== undefined
          ? String(ds.ownDeliveryCapacity)
          : "",
      confirmationMethod,
      serviceAreaGeoJson: ds.serviceAreaGeoJson ?? null,
    });
  }, [deliverySettingsData, store?.deliverySettings]);

  const inputClasses = cn(
    "w-full px-4 py-3 rounded-xl text-sm transition-all duration-200",
    "bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white",
    "placeholder:text-surface-400 dark:placeholder:text-surface-500",
    "border-2 border-transparent",
    "focus:outline-none focus:border-primary-500/50 focus:bg-surface-50 dark:focus:bg-surface-800/50",
  );

  const tabs = [
    {
      key: "profile" as TabKey,
      labelAr: t.tabProfile.ar,
      labelEn: t.tabProfile.en,
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349M3.75 21V9.349m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.015a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72l1.189-1.19A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3 3 0 0 1-.621 4.72M6.75 18h3.75a.75.75 0 0 0 .75-.75V13.5a.75.75 0 0 0-.75-.75H6.75a.75.75 0 0 0-.75.75v3.75c0 .414.336.75.75.75Z"
          />
        </svg>
      ),
    },
    {
      key: "delivery" as TabKey,
      labelAr: t.tabDelivery.ar,
      labelEn: t.tabDelivery.en,
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12"
          />
        </svg>
      ),
    },
    {
      key: "hours" as TabKey,
      labelAr: t.tabHours.ar,
      labelEn: t.tabHours.en,
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
          />
        </svg>
      ),
    },
    {
      key: "images" as TabKey,
      labelAr: t.tabImages.ar,
      labelEn: t.tabImages.en,
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z"
          />
        </svg>
      ),
    },
    {
      key: "storeTypes" as TabKey,
      labelAr: t.tabStoreTypes.ar,
      labelEn: t.tabStoreTypes.en,
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z"
          />
        </svg>
      ),
    },
    {
      key: "appearance" as TabKey,
      labelAr: t.tabAppearance.ar,
      labelEn: t.tabAppearance.en,
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9.53 16.122a3 3 0 0 0-5.78 1.128 2.25 2.25 0 0 1-2.4 2.245 4.5 4.5 0 0 0 8.4-2.245c0-.399-.078-.78-.22-1.128Zm0 0a15.998 15.998 0 0 0 3.388-1.62m-5.043-.025a15.994 15.994 0 0 1 1.622-3.395m3.42 3.42a15.995 15.995 0 0 0 4.764-4.648l3.876-5.814a1.151 1.151 0 0 0-1.597-1.597L14.146 6.32a15.996 15.996 0 0 0-4.649 4.763m3.42 3.42a6.776 6.776 0 0 0-3.42-3.42"
          />
        </svg>
      ),
    },
  ];

  const themeOptions: {
    key: ThemeMode;
    labelAr: string;
    labelEn: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: "light",
      labelAr: t.themeLight.ar,
      labelEn: t.themeLight.en,
      icon: (
        <svg
          className="w-6 h-6"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
          />
        </svg>
      ),
    },
    {
      key: "dark",
      labelAr: t.themeDark.ar,
      labelEn: t.themeDark.en,
      icon: (
        <svg
          className="w-6 h-6"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"
          />
        </svg>
      ),
    },
    {
      key: "system",
      labelAr: t.themeSystem.ar,
      labelEn: t.themeSystem.en,
      icon: (
        <svg
          className="w-6 h-6"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 17.25v1.007a3 3 0 0 1-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0 1 15 18.257V17.25m6-12V15a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 15V5.25m18 0A2.25 2.25 0 0 0 18.75 3H5.25A2.25 2.25 0 0 0 3 5.25m18 0V12a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 12V5.25"
          />
        </svg>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div>
          <div className="skeleton h-8 w-48 rounded-lg mb-2" />
          <div className="skeleton h-4 w-64 rounded-lg" />
        </div>

        <div className="flex gap-1 border-b border-surface-200 dark:border-surface-800">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-2 px-4 py-3">
              <div className="skeleton w-5 h-5 rounded" />
              <div className="skeleton h-4 w-16 rounded hidden sm:block" />
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="skeleton w-10 h-10 rounded-xl" />
            <div>
              <div className="skeleton h-5 w-40 rounded-lg mb-1" />
              <div className="skeleton h-3 w-56 rounded-lg" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="space-y-1.5">
                <div className="skeleton h-3 w-28 rounded-lg" />
                <div className="skeleton h-12 w-full rounded-xl" />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-5 mt-5">
            {[1, 2].map((i) => (
              <div key={i} className="space-y-1.5">
                <div className="skeleton h-3 w-24 rounded-lg" />
                <div className="skeleton h-12 w-full rounded-xl" />
              </div>
            ))}
          </div>

          <div className="flex gap-3 mt-8 pt-6 border-t border-surface-100 dark:border-surface-800">
            <div className="skeleton h-12 w-36 rounded-xl" />
            <div className="skeleton h-12 w-24 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  const activeAvailabilityMeta =
    AVAILABILITY_STATES.find((s) => s.value === currentAvailabilityState) ??
    AVAILABILITY_STATES[0];

  return (
    <div
      className={cn(
        "space-y-6 animate-fade-in pb-12",
        isAr ? "text-right" : "text-left",
      )}
      dir={isAr ? "rtl" : "ltr"}
    >
      <div>
        <h1 className="text-2xl font-bold text-surface-900 dark:text-white">
          {lang(t.title)}
        </h1>
        <p className="text-sm text-surface-500 dark:text-surface-400 mt-1">
          {lang(t.subtitle)}
        </p>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-surface-200 dark:border-surface-800">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-all",
              activeTab === tab.key
                ? "border-primary-600 text-primary-600 dark:border-primary-400 dark:text-primary-400"
                : "border-transparent text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-300",
            )}
          >
            {tab.icon}
            <span className="hidden sm:inline">
              {isAr ? tab.labelAr : tab.labelEn}
            </span>
          </button>
        ))}
      </div>

      {/* Profile Tab */}
      {activeTab === "profile" && (
        <div className="space-y-6">
          {/* Store Availability Card */}
          <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-surface-100 dark:border-surface-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-success-100 dark:bg-success-500/10 flex items-center justify-center text-success-600 dark:text-success-400">
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5.636 5.636a9 9 0 1 0 12.728 0M12 3v9"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-surface-900 dark:text-white">
                    {lang(t.availabilityTitle)}
                  </h3>
                  <p className="text-xs text-surface-500 dark:text-surface-400">
                    {lang(t.availabilityDesc)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-semibold border",
                    activeAvailabilityMeta.badgeClass,
                  )}
                >
                  {isAr ? activeAvailabilityMeta.ar : activeAvailabilityMeta.en}
                </span>
                <span
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-medium border",
                    store?.isAcceptingNewOrders
                      ? "bg-success-50 text-success-700 border-success-200 dark:bg-success-500/10 dark:text-success-400 dark:border-success-500/20"
                      : "bg-surface-100 text-surface-500 border-surface-200 dark:bg-surface-800 dark:text-surface-400 dark:border-surface-700",
                  )}
                >
                  {store?.isAcceptingNewOrders
                    ? lang(t.acceptingOrders)
                    : lang(t.notAcceptingOrders)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {AVAILABILITY_STATES.map((opt) => {
                const isActive = currentAvailabilityState === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isAvailabilityBusy}
                    onClick={() => handleAvailabilityChange(opt.value)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-semibold border-2 transition-all disabled:opacity-50",
                      isActive
                        ? "border-primary-600 bg-primary-600 text-white shadow-sm"
                        : "border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800/50 text-surface-700 dark:text-surface-300 hover:border-primary-400 dark:hover:border-primary-500",
                    )}
                  >
                    {isAr ? opt.ar : opt.en}
                  </button>
                );
              })}

              {currentAvailabilityState === "Closed" && (
                <button
                  type="button"
                  disabled={isAvailabilityBusy}
                  onClick={() => handleAvailabilityChange("Open")}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-success-600 text-white hover:bg-success-700 transition-all disabled:opacity-50"
                >
                  {lang(t.reopenStore)}
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                {lang(t.availabilityReason)}
              </label>
              <input
                type="text"
                value={availabilityReason}
                onChange={(e) => setAvailabilityReason(e.target.value)}
                placeholder={lang(t.availabilityReasonPlaceholder)}
                className={inputClasses}
              />
            </div>

            {availabilityWarningText && (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-warning-200 dark:border-warning-500/30 bg-warning-50 dark:bg-warning-500/10 p-3 text-xs text-warning-700 dark:text-warning-300">
                <div className="flex items-start gap-2">
                  <svg
                    className="w-4 h-4 text-warning-600 dark:text-warning-400 flex-shrink-0 mt-0.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
                    />
                  </svg>
                  <span>{availabilityWarningText}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAvailabilityWarning(null)}
                  className="text-warning-600 dark:text-warning-400 hover:opacity-75 flex-shrink-0"
                  aria-label={isAr ? "إغلاق" : "Dismiss"}
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18 18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            )}

            {/* ── Order Types subsection ─────────────────────────── */}
            <div className="pt-4 border-t border-surface-100 dark:border-surface-800">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 rounded-xl bg-surface-50 dark:bg-surface-800/50 border border-surface-200 dark:border-surface-700">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-semibold text-surface-800 dark:text-surface-200">
                      {lang(t.acceptsScheduledOrders)}
                    </p>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                        acceptsScheduledOrders
                          ? "bg-info-50 text-info-700 border-info-200 dark:bg-info-500/10 dark:text-info-400 dark:border-info-500/20"
                          : "bg-surface-100 text-surface-500 border-surface-200 dark:bg-surface-800 dark:text-surface-400 dark:border-surface-700",
                      )}
                    >
                      {acceptsScheduledOrders
                        ? isAr
                          ? "مفعّل"
                          : "Enabled"
                        : isAr
                          ? "معطّل"
                          : "Disabled"}
                    </span>
                  </div>
                  <p className="text-xs text-surface-500 dark:text-surface-400 mt-1">
                    {lang(t.acceptsScheduledOrdersHint)}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {isSavingScheduledFlag && (
                    <svg
                      className="w-4 h-4 animate-spin text-surface-400"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                  )}
                  <ToggleSwitch
                    checked={acceptsScheduledOrders}
                    disabled={isScheduledToggleBusy}
                    onChange={handleToggleScheduledOrders}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Profile Info Card */}
          <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
              <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-500/10 flex items-center justify-center text-primary-600 dark:text-primary-400">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.5 21v-7.5a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349M3.75 21V9.349m0 0a3.001 3.001 0 0 0 3.75-.615A2.993 2.993 0 0 0 9.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 0 0 2.25 1.016c.896 0 1.7-.393 2.25-1.015a3.001 3.001 0 0 0 3.75.614m-16.5 0a3.004 3.004 0 0 1-.621-4.72l1.189-1.19A1.5 1.5 0 0 1 5.378 3h13.243a1.5 1.5 0 0 1 1.06.44l1.19 1.189a3 3 0 0 1-.621 4.72M6.75 18h3.75a.75.75 0 0 0 .75-.75V13.5a.75.75 0 0 0-.75-.75H6.75a.75.75 0 0 0-.75.75v3.75c0 .414.336.75.75.75Z"
                  />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-semibold text-surface-900 dark:text-white">
                  {lang(t.profileTitle)}
                </h3>
                <p className="text-xs text-surface-500 dark:text-surface-400">
                  {lang(t.profileDesc)}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.storeNameAr)}
                </label>
                <input
                  value={profile.nameAr}
                  onChange={(e) =>
                    setProfile({ ...profile, nameAr: e.target.value })
                  }
                  className={cn(inputClasses, "text-right")}
                  dir="rtl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.storeNameEn)}
                </label>
                <input
                  value={profile.nameEn}
                  onChange={(e) =>
                    setProfile({ ...profile, nameEn: e.target.value })
                  }
                  className={cn(inputClasses, "text-left")}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.phone)}
                </label>
                <input
                  value={store?.phoneNumber || ""}
                  className={cn(inputClasses, "opacity-60 cursor-not-allowed")}
                  dir="ltr"
                  disabled
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.email)}
                </label>
                <input
                  value={profile.email}
                  onChange={(e) =>
                    setProfile({ ...profile, email: e.target.value })
                  }
                  className={inputClasses}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.descriptionAr)}{" "}
                  <span className="font-normal text-surface-400">
                    ({lang(t.optional)})
                  </span>
                </label>
                <textarea
                  value={profile.descriptionAr}
                  onChange={(e) =>
                    setProfile({ ...profile, descriptionAr: e.target.value })
                  }
                  rows={2}
                  className={cn(inputClasses, "resize-none text-right")}
                  dir="rtl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.descriptionEn)}{" "}
                  <span className="font-normal text-surface-400">
                    ({lang(t.optional)})
                  </span>
                </label>
                <textarea
                  value={profile.descriptionEn}
                  onChange={(e) =>
                    setProfile({ ...profile, descriptionEn: e.target.value })
                  }
                  rows={2}
                  className={cn(inputClasses, "resize-none text-left")}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.streetAr)}{" "}
                  <span className="font-normal text-surface-400">
                    ({lang(t.optional)})
                  </span>
                </label>
                <input
                  value={profile.streetAr}
                  onChange={(e) =>
                    setProfile({ ...profile, streetAr: e.target.value })
                  }
                  className={cn(inputClasses, "text-right")}
                  dir="rtl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.streetEn)}{" "}
                  <span className="font-normal text-surface-400">
                    ({lang(t.optional)})
                  </span>
                </label>
                <input
                  value={profile.streetEn}
                  onChange={(e) =>
                    setProfile({ ...profile, streetEn: e.target.value })
                  }
                  className={cn(inputClasses, "text-left")}
                  dir="ltr"
                />
              </div>

              {/* City — display current + cityId dropdown */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.city)}
                </label>

                {profile.city && (
                  <p className="text-xs text-surface-500 dark:text-surface-400">
                    {lang(t.currentCity)}: {profile.city}
                  </p>
                )}

                <select
                  value={profile.cityId}
                  onChange={(e) =>
                    setProfile({ ...profile, cityId: e.target.value })
                  }
                  className={inputClasses}
                  disabled={citiesLoading}
                >
                  <option value="">
                    {citiesLoading ? lang(t.loadingCities) : lang(t.changeCity)}
                  </option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isAr ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.minimumOrderAmount)}
                </label>
                <input
                  type="number"
                  value={profile.minimumOrderAmount}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      minimumOrderAmount: Math.max(0, Number(e.target.value)),
                    })
                  }
                  min="0"
                  step="0.01"
                  className={inputClasses}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                  {lang(t.estimatedPreparationMinutes)}
                </label>
                <input
                  type="number"
                  value={profile.estimatedPreparationMinutes}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      estimatedPreparationMinutes: Math.max(
                        1,
                        Number(e.target.value),
                      ),
                    })
                  }
                  min="1"
                  className={inputClasses}
                />
              </div>
            </div>
            <div className="flex gap-3 mt-8 pt-6 border-t border-surface-100 dark:border-surface-800">
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={isSaving}
                className={cn(
                  "px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200 bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.98] dark:bg-primary-500 dark:hover:bg-primary-600 shadow-sm hover:shadow-md disabled:opacity-50 flex items-center gap-2",
                )}
              >
                {isSaving ? (
                  <>
                    <svg
                      className="w-4 h-4 animate-spin"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    {lang(t.saving)}
                  </>
                ) : (
                  lang(t.saveChanges)
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delivery Settings Tab */}
      {activeTab === "delivery" && (
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-info-100 dark:bg-info-500/10 flex items-center justify-center text-info-600 dark:text-info-400">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-semibold text-surface-900 dark:text-white">
                {lang(t.deliveryTitle)}
              </h3>
              <p className="text-xs text-surface-500 dark:text-surface-400">
                {lang(t.deliveryDesc)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-surface-50 dark:bg-surface-800/50 border border-surface-200 dark:border-surface-700 p-5 space-y-4 mb-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-surface-900 dark:text-white">
                  {lang(t.pickupAvailable)}
                </h4>
                <p className="text-xs text-surface-500 dark:text-surface-400 mt-1 leading-relaxed">
                  {lang(t.pickupAvailableHint)}
                </p>
              </div>
              <ToggleSwitch
                checked={deliveryForm.isPickupAvailable}
                onChange={(checked) =>
                  setDeliveryForm((prev) => ({
                    ...prev,
                    isPickupAvailable: checked,
                  }))
                }
                disabled={isSavingDelivery}
              />
            </div>

            {deliveryForm.isPickupAvailable && (
              <div className="rounded-xl bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 px-3 py-2 flex items-start gap-2">
                <svg
                  className="w-4 h-4 text-success-600 dark:text-success-400 mt-0.5 flex-shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                  />
                </svg>
                <p className="text-xs text-success-700 dark:text-success-400 leading-relaxed">
                  {isAr
                    ? "العملاء سيرون خيار «الاستلام من المتجر» في صفحة الدفع بدون أي رسوم توصيل."
                    : "Customers will see a “Pickup from Store” option at checkout with no delivery fees."}
                </p>
              </div>
            )}
          </div>

          {deliveryLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 flex items-center justify-between p-4 rounded-xl bg-surface-50 dark:bg-surface-800/50 border border-surface-200 dark:border-surface-700">
                  <span className="text-sm font-medium text-surface-800 dark:text-surface-200">
                    {lang(t.supportsOwnDelivery)}
                  </span>
                  <ToggleSwitch
                    checked={deliveryForm.supportsOwnDelivery}
                    onChange={(checked) =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        supportsOwnDelivery: checked,
                        isOwnDeliveryCurrentlyAvailable: checked
                          ? prev.isOwnDeliveryCurrentlyAvailable
                          : false,
                      }))
                    }
                  />
                </div>

                <div className="flex-1 flex items-center justify-between p-4 rounded-xl bg-surface-50 dark:bg-surface-800/50 border border-surface-200 dark:border-surface-700">
                  <span className="text-sm font-medium text-surface-800 dark:text-surface-200">
                    {lang(t.isOwnDeliveryAvailable)}
                  </span>
                  <ToggleSwitch
                    checked={deliveryForm.isOwnDeliveryCurrentlyAvailable}
                    disabled={!deliveryForm.supportsOwnDelivery}
                    onChange={(checked) =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        isOwnDeliveryCurrentlyAvailable: checked,
                      }))
                    }
                  />
                </div>
              </div>

              {/* Fixed Delivery Cost Toggle + Input */}
              <div className="p-4 rounded-xl bg-surface-50 dark:bg-surface-800/50 border border-surface-200 dark:border-surface-700 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-surface-800 dark:text-surface-200">
                      {lang(t.useFixedDeliveryCost)}
                    </p>
                    <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
                      {lang(t.useFixedDeliveryCostHint)}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={deliveryForm.useFixedDeliveryCost}
                    disabled={!deliveryForm.supportsOwnDelivery}
                    onChange={(checked) =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        useFixedDeliveryCost: checked,
                        ownDeliveryFixedCost: checked
                          ? prev.ownDeliveryFixedCost
                          : 0,
                      }))
                    }
                  />
                </div>

                {deliveryForm.useFixedDeliveryCost && (
                  <div className="space-y-1.5 pt-2 border-t border-surface-200/70 dark:border-surface-700/70">
                    <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                      {lang(t.ownDeliveryFixedCost)}
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      disabled={!deliveryForm.supportsOwnDelivery}
                      value={deliveryForm.ownDeliveryFixedCost || ""}
                      onChange={(e) =>
                        setDeliveryForm((prev) => ({
                          ...prev,
                          ownDeliveryFixedCost:
                            e.target.value === ""
                              ? 0
                              : Math.max(0, Number(e.target.value)),
                        }))
                      }
                      placeholder="0.00"
                      className={cn(
                        inputClasses,
                        "bg-white dark:bg-surface-900",
                        !deliveryForm.supportsOwnDelivery &&
                          "opacity-50 cursor-not-allowed",
                      )}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                    {lang(t.ownDeliveryEstimatedMinutes)}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={deliveryForm.ownDeliveryEstimatedMinutes}
                    onChange={(e) =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        ownDeliveryEstimatedMinutes: Math.max(
                          1,
                          Number(e.target.value),
                        ),
                      }))
                    }
                    className={inputClasses}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                    {lang(t.ownDeliveryCapacity)}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={deliveryForm.ownDeliveryCapacity}
                    onChange={(e) =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        ownDeliveryCapacity: e.target.value,
                      }))
                    }
                    placeholder={lang(t.optional)}
                    className={inputClasses}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                    {lang(t.ownDeliveryStartHour)}{" "}
                    <span className="font-normal text-surface-400">
                      ({lang(t.optional)})
                    </span>
                  </label>
                  <input
                    type="time"
                    value={deliveryForm.ownDeliveryStartHour}
                    onChange={(e) =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        ownDeliveryStartHour: e.target.value,
                      }))
                    }
                    className={inputClasses}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                    {lang(t.ownDeliveryEndHour)}{" "}
                    <span className="font-normal text-surface-400">
                      ({lang(t.optional)})
                    </span>
                  </label>
                  <input
                    type="time"
                    value={deliveryForm.ownDeliveryEndHour}
                    onChange={(e) =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        ownDeliveryEndHour: e.target.value,
                      }))
                    }
                    className={inputClasses}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-surface-600 dark:text-surface-400">
                    {lang(t.confirmationMethod)}
                  </label>
                  <select
                    value={deliveryForm.confirmationMethod}
                    onChange={(e) =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        confirmationMethod: e.target
                          .value as StoreDeliveryConfirmationMethod,
                      }))
                    }
                    className={cn(inputClasses, "cursor-pointer")}
                  >
                    {CONFIRMATION_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {isAr ? m.ar : m.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-surface-100 dark:border-surface-800">
                <button
                  type="button"
                  onClick={handleSaveDeliverySettings}
                  disabled={isSavingDelivery}
                  className={cn(
                    "px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200 bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.98] dark:bg-primary-500 dark:hover:bg-primary-600 shadow-sm hover:shadow-md disabled:opacity-50 flex items-center gap-2",
                  )}
                >
                  {isSavingDelivery ? (
                    <>
                      <svg
                        className="w-4 h-4 animate-spin"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>
                      {lang(t.saving)}
                    </>
                  ) : (
                    lang(t.saveChanges)
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Working Hours Tab */}
      {activeTab === "hours" && (
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-success-100 dark:bg-success-500/10 flex items-center justify-center text-success-600 dark:text-success-400">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-semibold text-surface-900 dark:text-white">
                {lang(t.hoursTitle)}
              </h3>
              <p className="text-xs text-surface-500 dark:text-surface-400">
                {lang(t.hoursDesc)}
              </p>
            </div>
          </div>
          {hoursLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div key={i} className="skeleton h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {workingHours.map((hour) => (
                <div
                  key={hour.dayOfWeek}
                  className={cn(
                    "flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-4 rounded-xl",
                    hour.isActive
                      ? "bg-surface-50 dark:bg-surface-800/50"
                      : "bg-surface-50/50 dark:bg-surface-900/50 opacity-60",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <ToggleSwitch
                      checked={hour.isActive}
                      onChange={(checked) =>
                        handleHourChange(hour.dayOfWeek, { isActive: checked })
                      }
                    />
                    <span className="w-24 sm:w-28 text-sm font-medium text-surface-700 dark:text-surface-300">
                      {isAr ? hour.dayAr : hour.dayEn}
                    </span>
                  </div>
                  {hour.isActive ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="time"
                        value={hour.openingTime}
                        onChange={(e) =>
                          handleHourChange(hour.dayOfWeek, {
                            openingTime: e.target.value,
                          })
                        }
                        className="rounded-xl py-2 px-3 bg-surface-100 dark:bg-surface-800 text-sm text-surface-900 dark:text-white border-2 border-transparent focus:outline-none focus:border-primary-500/50"
                      />
                      <span className="text-surface-400 text-sm">
                        {lang(t.to)}
                      </span>
                      <input
                        type="time"
                        value={hour.closingTime}
                        onChange={(e) =>
                          handleHourChange(hour.dayOfWeek, {
                            closingTime: e.target.value,
                          })
                        }
                        className="rounded-xl py-2 px-3 bg-surface-100 dark:bg-surface-800 text-sm text-surface-900 dark:text-white border-2 border-transparent focus:outline-none focus:border-primary-500/50"
                      />
                      {hour.isOvernight && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-info-50 text-info-700 dark:bg-info-500/10 dark:text-info-400">
                          {lang(t.overnight)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-sm text-surface-400 flex-1">
                      {lang(t.closed)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Images Tab */}
      {activeTab === "images" && (
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-info-100 dark:bg-info-500/10 flex items-center justify-center text-info-600 dark:text-info-400 flex-shrink-0">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-semibold text-surface-900 dark:text-white">
                {lang(t.imagesTitle)}
              </h3>
              <p className="text-xs text-surface-500 dark:text-surface-400">
                {lang(t.imagesDesc)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Logo */}
            <div>
              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-2">
                {lang(t.logo)}
              </label>
              <div className="relative aspect-square rounded-2xl bg-surface-100 dark:bg-surface-800 overflow-hidden group">
                {store?.logoUrl && !logoImgError ? (
                  <>
                    <img
                      src={resolveMediaUrl(store.logoUrl) ?? ""}
                      alt="Logo"
                      className="w-full h-full object-cover"
                      onError={() => setLogoImgError(true)}
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                      <label className="p-3 rounded-xl bg-white/90 text-surface-700 hover:bg-white transition-colors cursor-pointer">
                        {isUploadingLogo ? (
                          <svg
                            className="w-5 h-5 animate-spin"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            />
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                            />
                          </svg>
                        ) : (
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z"
                            />
                          </svg>
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          disabled={isUploadingLogo}
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleImageUpload(e.target.files[0], "logo");
                            }
                          }}
                        />
                      </label>
                    </div>
                  </>
                ) : (
                  <label className="w-full h-full flex flex-col items-center justify-center gap-2 text-surface-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors cursor-pointer">
                    {isUploadingLogo ? (
                      <svg
                        className="w-8 h-8 animate-spin"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-8 h-8"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.5}
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 4.5v15m7.5-7.5h-15"
                        />
                      </svg>
                    )}
                    <span className="text-xs font-medium">
                      {isUploadingLogo ? lang(t.saving) : lang(t.uploadLogo)}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      disabled={isUploadingLogo}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleImageUpload(e.target.files[0], "logo");
                        }
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Cover */}
            <div>
              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-2">
                {lang(t.cover)}
              </label>
              <div className="relative aspect-video rounded-2xl bg-surface-100 dark:bg-surface-800 overflow-hidden group">
                {store?.coverImageUrl && !coverImgError ? (
                  <>
                    <img
                      src={resolveMediaUrl(store.coverImageUrl) ?? ""}
                      alt="Cover"
                      className="w-full h-full object-cover"
                      onError={() => setCoverImgError(true)}
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                      <label className="p-3 rounded-xl bg-white/90 text-surface-700 hover:bg-white transition-colors cursor-pointer">
                        {isUploadingCover ? (
                          <svg
                            className="w-5 h-5 animate-spin"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            />
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                            />
                          </svg>
                        ) : (
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z"
                            />
                          </svg>
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          disabled={isUploadingCover}
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleImageUpload(e.target.files[0], "cover");
                            }
                          }}
                        />
                      </label>
                    </div>
                  </>
                ) : (
                  <label className="w-full h-full flex flex-col items-center justify-center gap-2 text-surface-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors cursor-pointer">
                    {isUploadingCover ? (
                      <svg
                        className="w-8 h-8 animate-spin"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-8 h-8"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.5}
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 4.5v15m7.5-7.5h-15"
                        />
                      </svg>
                    )}
                    <span className="text-xs font-medium">
                      {isUploadingCover ? lang(t.saving) : lang(t.uploadCover)}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      disabled={isUploadingCover}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleImageUpload(e.target.files[0], "cover");
                        }
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Store Types Tab */}
      {activeTab === "storeTypes" && (
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-500/10 flex items-center justify-center text-primary-600 dark:text-primary-400 flex-shrink-0">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z"
                />
              </svg>
            </div>
            <div className="flex-1 min-w-0 text-start">
              <h3 className="text-base font-semibold text-surface-900 dark:text-white">
                {lang(t.storeTypesTitle)}
              </h3>
              <p className="text-xs text-surface-500 dark:text-surface-400">
                {lang(t.storeTypesDesc)}
              </p>
            </div>
          </div>
          <StoreTypesSection
            store={store}
            isAr={isAr}
            lang={lang}
            onTypesChanged={() => {
              refetchProfile();
              refreshStore();
            }}
          />
        </div>
      )}

      {/* Appearance Tab */}
      {activeTab === "appearance" && (
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-warning-100 dark:bg-warning-500/10 flex items-center justify-center text-warning-600 dark:text-warning-400">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9.53 16.122a3 3 0 0 0-5.78 1.128 2.25 2.25 0 0 1-2.4 2.245 4.5 4.5 0 0 0 8.4-2.245c0-.399-.078-.78-.22-1.128Zm0 0a15.998 15.998 0 0 0 3.388-1.62m-5.043-.025a15.994 15.994 0 0 1 1.622-3.395m3.42 3.42a15.995 15.995 0 0 0 4.764-4.648l3.876-5.814a1.151 1.151 0 0 0-1.597-1.597L14.146 6.32a15.996 15.996 0 0 0-4.649 4.763m3.42 3.42a6.776 6.776 0 0 0-3.42-3.42"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-semibold text-surface-900 dark:text-white">
                {lang(t.appearanceTitle)}
              </h3>
              <p className="text-xs text-surface-500 dark:text-surface-400">
                {lang(t.appearanceDesc)}
              </p>
            </div>
          </div>
          <div className="mb-8">
            <h4 className="text-sm font-semibold text-surface-700 dark:text-surface-300 mb-3">
              {lang(t.themeSection)}
            </h4>
            <div className="grid grid-cols-3 gap-3">
              {themeOptions.map((mode) => (
                <button
                  key={mode.key}
                  type="button"
                  onClick={() => setTheme(mode.key)}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all",
                    themeMode === mode.key
                      ? "border-primary-500 bg-primary-50 dark:bg-primary-500/10"
                      : "border-surface-200 dark:border-surface-700 hover:border-surface-300 dark:hover:border-surface-600",
                  )}
                >
                  {mode.icon}
                  <span className="text-sm font-medium">
                    {isAr ? mode.labelAr : mode.labelEn}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-surface-700 dark:text-surface-300 mb-3">
              {lang(t.accentSection)}
            </h4>
            <div className="flex gap-3 flex-wrap">
              {availableAccents.map((config) => (
                <button
                  key={config.name}
                  type="button"
                  onClick={() => setAccent(config.name as AccentColor)}
                  className={cn(
                    "w-10 h-10 rounded-full transition-all duration-200 hover:scale-110",
                    accent === config.name &&
                      "ring-2 ring-offset-2 ring-primary-500 dark:ring-offset-surface-950 scale-110",
                  )}
                  style={{ backgroundColor: config.primary }}
                  title={isAr ? config.nameAr : config.name}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
