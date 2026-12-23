import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useLanguage } from "@/shared/hooks/useLanguage";
import { useToast } from "@shared/components/Toaster";
import { cn } from "@shared/utils/cn";
import { translateText } from "@shared/utils/translate";
import { storeApi } from "@/config/store.api";
import { useMenuCategories } from "@shared/hooks/useMenuCategories";
import {
  useProduct,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useSetProductAvailability,
  useSetProductFeatured,
  useSetProductDiscount,
  useClearProductDiscount,
  useUpsertProductHandlingProfile,
  useProductOptions,
  useCreateProductOption,
  useDeleteProductOption,
  useSetProductImage,
} from "@shared/hooks/useStoreProducts";
import { getProductImage } from "@/shared/utils/Parser";
import { useStore } from "@/app/providers/StoreProvider";
import type {
  CreateProductDto,
  UpdateProductDto,
  CreateProductOptionDto,
  CreateProductOptionValueDto,
  TemperatureClass,
  UpsertProductHandlingProfileDto,
} from "@shared/types";

// ============================================
// Types
// ============================================

interface HandlingProfileForm {
  temperatureClass: TemperatureClass;
  preparationType: string;
  maximumHoldingDurationMinutes: number;
  maximumTransitDurationMinutes: number;
  requiredStorage: string;
  handlingInstructions: string;
  compatibilityGroup: string;
}

interface MenuItemForm {
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  price: number;
  discountedPrice?: number;
  menuCategoryId: string;
  isAvailable: boolean;
  isFeatured: boolean;
  preparationTimeMinutes: number;
  imageUrl?: string;
  hasHandlingProfile: boolean;
  handlingProfile: HandlingProfileForm;
}

interface LocalOptionGroup extends CreateProductOptionDto {
  id?: string;
  values: LocalOptionValue[];
}

interface LocalOptionValue extends Omit<
  CreateProductOptionValueDto,
  "additionalPrice"
> {
  id?: string;
  additionalPrice: number;
}

// ============================================
// Translations
// ============================================

const t = {
  newItem: { ar: "إضافة منتج جديد", en: "Add New Item" },
  editItem: { ar: "تعديل المنتج", en: "Edit Item" },
  backToMenu: { ar: "العودة للقائمة", en: "Back to Menu" },
  notFound: { ar: "المنتج غير موجود", en: "Item not found" },
  notFoundDesc: {
    ar: "قد يكون تم حذف هذا المنتج أو أن الرابط غير صحيح.",
    en: "This item may have been deleted or the link is invalid.",
  },
  basicInfo: { ar: "معلومات أساسية", en: "Basic Information" },
  pricing: { ar: "التسعير", en: "Pricing" },
  options: { ar: "خيارات المنتج", en: "Product Options" },
  handlingProfile: { ar: "ملف المناولة والتخزين", en: "Handling Profile" },
  enableHandlingProfile: {
    ar: "تفعيل إعدادات المناولة والتخزين الخاصة",
    en: "Configure custom handling & storage profile",
  },
  temperatureClass: { ar: "تصنيف الحرارة / النوع", en: "Temperature Class" },
  preparationType: { ar: "نوع التحضير", en: "Preparation Type" },
  preparationTypePlaceholder: {
    ar: "مثال: طازج عند الطلب",
    en: "e.g. Made to order",
  },
  maxHoldingMinutes: {
    ar: "أقصى مدة حفظ (دقيقة)",
    en: "Max Holding Duration (min)",
  },
  maxTransitMinutes: {
    ar: "أقصى مدة توصيل (دقيقة)",
    en: "Max Transit Duration (min)",
  },
  requiredStorage: { ar: "التخزين المطلوب", en: "Required Storage" },
  requiredStoragePlaceholder: {
    ar: "مثال: يحفظ مبرداً 2-4°C",
    en: "e.g. Keep chilled 2-4°C",
  },
  compatibilityGroup: { ar: "مجموعة التوافق", en: "Compatibility Group" },
  compatibilityGroupPlaceholder: {
    ar: "مثال: منتجات ساخنة",
    en: "e.g. Hot items",
  },
  handlingInstructions: {
    ar: "تعليمات المناولة",
    en: "Handling Instructions",
  },
  handlingInstructionsPlaceholder: {
    ar: "تعليمات خاصة للسائق أو التغليف...",
    en: "Special packaging or driver instructions...",
  },
  holdingDurationRequired: {
    ar: "أقصى مدة حفظ يجب أن تكون أكبر من صفر",
    en: "Max holding duration must be greater than zero",
  },
  transitDurationRequired: {
    ar: "أقصى مدة توصيل يجب أن تكون أكبر من صفر",
    en: "Max transit duration must be greater than zero",
  },
  settings: { ar: "الإعدادات", en: "Settings" },
  image: { ar: "صورة المنتج", en: "Product Image" },
  nameAr: { ar: "الاسم (عربي)", en: "Name (Arabic)" },
  nameEn: { ar: "الاسم (إنجليزي)", en: "Name (English)" },
  nameArPlaceholder: { ar: "مثال: برجر كلاسيك", en: "e.g. Classic Burger" },
  nameEnPlaceholder: { ar: "مثال: Classic Burger", en: "e.g. Classic Burger" },
  descriptionAr: { ar: "الوصف (عربي)", en: "Description (Arabic)" },
  descriptionEn: { ar: "الوصف (إنجليزي)", en: "Description (English)" },
  descriptionArPlaceholder: {
    ar: "وصف المنتج بالعربية...",
    en: "Arabic product description...",
  },
  descriptionEnPlaceholder: {
    ar: "وصف المنتج بالإنجليزية...",
    en: "English product description...",
  },
  price: { ar: "السعر", en: "Price" },
  discountedPrice: {
    ar: "سعر الخصم (اختياري)",
    en: "Discounted Price (optional)",
  },
  category: { ar: "التصنيف", en: "Category" },
  categoryLockedHint: {
    ar: "لا يمكن تغيير التصنيف بعد إنشاء المنتج",
    en: "Category cannot be changed after creation",
  },
  selectCategory: { ar: "اختر التصنيف", en: "Select category" },
  preparationTime: { ar: "وقت التحضير (دقيقة)", en: "Preparation Time (min)" },
  available: { ar: "متاح للطلب", en: "Available for ordering" },
  featured: { ar: "منتج مميز", en: "Featured Product" },
  save: { ar: "حفظ", en: "Save" },
  saving: { ar: "جاري الحفظ...", en: "Saving..." },
  addItem: { ar: "إضافة المنتج", en: "Add Item" },
  saveChanges: { ar: "حفظ التغييرات", en: "Save Changes" },
  delete: { ar: "حذف", en: "Delete" },
  cancel: { ar: "إلغاء", en: "Cancel" },
  deleteConfirmTitle: { ar: "تأكيد الحذف", en: "Confirm Delete" },
  deleteConfirmDesc: {
    ar: "هل أنت متأكد من حذف هذا المنتج؟",
    en: "Are you sure you want to delete this item?",
  },
  deleteWarning: {
    ar: "لا يمكن التراجع عن هذا الإجراء.",
    en: "This action cannot be undone.",
  },
  nameArRequired: { ar: "الاسم العربي مطلوب", en: "Arabic name is required" },
  nameEnRequired: {
    ar: "الاسم الإنجليزي مطلوب",
    en: "English name is required",
  },
  priceRequired: {
    ar: "السعر يجب أن يكون أكبر من صفر",
    en: "Price must be greater than zero",
  },
  discountedPricePositive: {
    ar: "سعر الخصم يجب أن يكون أكبر من صفر",
    en: "Discounted price must be greater than zero",
  },
  discountedPriceLessThanPrice: {
    ar: "سعر الخصم يجب أن يكون أقل من السعر الأصلي",
    en: "Discounted price must be less than the regular price",
  },
  categoryRequired: {
    ar: "يرجى اختيار التصنيف",
    en: "Please select a category",
  },
  prepTimeRequired: {
    ar: "وقت التحضير مطلوب",
    en: "Preparation time is required",
  },
  validationError: {
    ar: "يرجى مراجعة الحقول المطلوبة",
    en: "Please fix the highlighted fields",
  },
  addSuccess: { ar: "تم إضافة المنتج بنجاح", en: "Item added successfully" },
  updateSuccess: {
    ar: "تم تحديث المنتج بنجاح",
    en: "Item updated successfully",
  },
  saveError: { ar: "فشل حفظ المنتج", en: "Failed to save item" },
  deleteSuccess: { ar: "تم حذف المنتج بنجاح", en: "Item deleted successfully" },
  deleteError: { ar: "فشل حذف المنتج", en: "Failed to delete item" },
  optional: { ar: "اختياري", en: "Optional" },
  translateToArabic: { ar: "ترجمة إلى العربية", en: "Translate to Arabic" },
  translateToEnglish: {
    ar: "ترجمة إلى الإنجليزية",
    en: "Translate to English",
  },
  translateSuccessAr: {
    ar: "تمت الترجمة إلى العربية",
    en: "Translated to Arabic",
  },
  translateSuccessEn: {
    ar: "تمت الترجمة إلى الإنجليزية",
    en: "Translated to English",
  },
  translateError: { ar: "فشلت الترجمة", en: "Translation failed" },
  uploadImage: { ar: "رفع صورة", en: "Upload Image" },
  changeImage: { ar: "تغيير الصورة", en: "Change Image" },
  removeImage: { ar: "إزالة الصورة", en: "Remove Image" },
  uploading: { ar: "جاري الرفع...", en: "Uploading..." },
  uploadSuccess: {
    ar: "تم رفع الصورة بنجاح",
    en: "Image uploaded successfully",
  },
  uploadError: { ar: "فشل رفع الصورة", en: "Failed to upload image" },
  imageSizeError: {
    ar: "حجم الصورة يجب أن يكون أقل من 5 ميجابايت",
    en: "Image size must be less than 5MB",
  },
  imageTypeError: {
    ar: "يرجى اختيار صورة بصيغة JPEG, PNG, WebP أو GIF",
    en: "Please select a JPEG, PNG, WebP or GIF image",
  },
  addOptionGroup: { ar: "إضافة مجموعة خيارات", en: "Add Option Group" },
  removeOptionGroup: { ar: "حذف المجموعة", en: "Remove Group" },
  optionGroupName: { ar: "اسم المجموعة", en: "Group Name" },
  optionNameArPlaceholder: { ar: "مثال: حجم", en: "e.g. Size" },
  optionNameEnPlaceholder: { ar: "مثال: Size", en: "e.g. Size" },
  isRequired: { ar: "إلزامي", en: "Required" },
  isMultiple: { ar: "اختيار متعدد", en: "Multiple Selection" },
  displayOrder: { ar: "ترتيب العرض", en: "Display Order" },
  values: { ar: "قيم الخيار", en: "Option Values" },
  addValue: { ar: "إضافة قيمة", en: "Add Value" },
  removeValue: { ar: "حذف", en: "Remove" },
  valueNameAr: { ar: "اسم القيمة (عربي)", en: "Value Name (Arabic)" },
  valueNameEn: { ar: "اسم القيمة (إنجليزي)", en: "Value Name (English)" },
  valueAdditionalPrice: { ar: "سعر إضافي", en: "Extra Price" },
  valueNameArPlaceholder: { ar: "مثال: كبير", en: "e.g. Large" },
  valueNameEnPlaceholder: { ar: "مثال: Large", en: "e.g. Large" },
  valuePricePlaceholder: { ar: "0.00", en: "0.00" },
  valueNameRequired: { ar: "اسم القيمة مطلوب", en: "Value name is required" },
  optionGroupNameRequired: {
    ar: "اسم المجموعة بالعربية والإنجليزية مطلوب",
    en: "Group name in Arabic and English is required",
  },
  atLeastOneValue: {
    ar: "يجب إضافة قيمة واحدة على الأقل",
    en: "Add at least one value",
  },
  isDefault: { ar: "القيمة الافتراضية", en: "Default Value" },
} as const;

const TEMPERATURE_OPTIONS: Array<{
  value: TemperatureClass;
  ar: string;
  en: string;
}> = [
  { value: "Ambient", ar: "درجة حرارة الغرفة (عادي)", en: "Ambient" },
  { value: "Hot", ar: "ساخن", en: "Hot" },
  { value: "Chilled", ar: "مبرد", en: "Chilled" },
  { value: "Frozen", ar: "مجمد", en: "Frozen" },
  { value: "Fragile", ar: "قابل للكسر", en: "Fragile" },
  { value: "SpecialHandling", ar: "عناية خاصة", en: "Special Handling" },
];

// ============================================
// Helpers
// ============================================

const EMPTY_HANDLING_PROFILE: HandlingProfileForm = {
  temperatureClass: "Ambient",
  preparationType: "",
  maximumHoldingDurationMinutes: 30,
  maximumTransitDurationMinutes: 30,
  requiredStorage: "",
  handlingInstructions: "",
  compatibilityGroup: "",
};

const EMPTY_FORM: MenuItemForm = {
  nameAr: "",
  nameEn: "",
  descriptionAr: "",
  descriptionEn: "",
  price: 0,
  discountedPrice: undefined,
  menuCategoryId: "",
  isAvailable: true,
  isFeatured: false,
  preparationTimeMinutes: 15,
  imageUrl: undefined,
  hasHandlingProfile: false,
  handlingProfile: { ...EMPTY_HANDLING_PROFILE },
};

const toHandlingProfileDto = (
  hasProfile: boolean,
  profile: HandlingProfileForm,
): UpsertProductHandlingProfileDto | null => {
  if (!hasProfile) return null;
  return {
    temperatureClass: profile.temperatureClass,
    preparationType: profile.preparationType.trim() || null,
    maximumHoldingDurationMinutes:
      Number(profile.maximumHoldingDurationMinutes) || 30,
    maximumTransitDurationMinutes:
      Number(profile.maximumTransitDurationMinutes) || 30,
    requiredStorage: profile.requiredStorage.trim() || null,
    handlingInstructions: profile.handlingInstructions.trim() || null,
    compatibilityGroup: profile.compatibilityGroup.trim() || null,
  };
};

const areHandlingProfilesEqual = (
  a: UpsertProductHandlingProfileDto | null | undefined,
  b: UpsertProductHandlingProfileDto | null | undefined,
): boolean => {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    a.temperatureClass === b.temperatureClass &&
    (a.preparationType ?? null) === (b.preparationType ?? null) &&
    Number(a.maximumHoldingDurationMinutes) ===
      Number(b.maximumHoldingDurationMinutes) &&
    Number(a.maximumTransitDurationMinutes) ===
      Number(b.maximumTransitDurationMinutes) &&
    (a.requiredStorage ?? null) === (b.requiredStorage ?? null) &&
    (a.handlingInstructions ?? null) === (b.handlingInstructions ?? null) &&
    (a.compatibilityGroup ?? null) === (b.compatibilityGroup ?? null)
  );
};

const areOptionsEqual = (
  a: LocalOptionGroup[],
  b: LocalOptionGroup[],
): boolean => {
  if (a.length !== b.length) return false;

  return a.every((group, gi) => {
    const other = b[gi];
    if (!other) return false;
    if (
      group.nameAr !== other.nameAr ||
      group.nameEn !== other.nameEn ||
      group.isRequired !== other.isRequired ||
      group.isMultiple !== other.isMultiple ||
      group.displayOrder !== other.displayOrder
    ) {
      return false;
    }

    if (group.values.length !== other.values.length) return false;
    return group.values.every((value, vi) => {
      const otherValue = other.values[vi];
      return (
        value.nameAr === otherValue?.nameAr &&
        value.nameEn === otherValue?.nameEn &&
        Number(value.additionalPrice) === Number(otherValue?.additionalPrice) &&
        Boolean(value.isDefault) === Boolean(otherValue?.isDefault) &&
        Number(value.displayOrder) === Number(otherValue?.displayOrder)
      );
    });
  });
};

// ============================================
// Delete Confirm Modal
// ============================================

const DeleteConfirmModal: React.FC<{
  name: string;
  onConfirm: () => void;
  onCancel: () => void;
  isDeleting: boolean;
  isAr: boolean;
  lang: (obj: { ar: string; en: string }) => string;
}> = ({ name, onConfirm, onCancel, isDeleting, isAr, lang }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel, isDeleting]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      dir={isAr ? "rtl" : "ltr"}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
      onClick={() => !isDeleting && onCancel()}
    >
      <div
        className="bg-white dark:bg-surface-900 p-6 rounded-2xl max-w-sm w-full animate-scale-in border border-surface-200 dark:border-surface-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-12 rounded-full bg-error-100 dark:bg-error-500/10 flex items-center justify-center mb-4 mx-auto">
          <svg
            className="w-6 h-6 text-error-500"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
            />
          </svg>
        </div>
        <h4 className="text-lg font-semibold text-surface-900 dark:text-white mb-2 text-center">
          {lang(t.deleteConfirmTitle)}
        </h4>
        <p className="text-sm text-surface-500 dark:text-surface-400 mb-6 text-center">
          {lang(t.deleteConfirmDesc)} {name ? `"${name}"` : ""}{" "}
          {lang(t.deleteWarning)}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-200 dark:hover:bg-surface-700 transition-colors disabled:opacity-50"
          >
            {lang(t.cancel)}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className={cn(
              "flex-1 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200",
              "bg-error-600 text-white hover:bg-error-700 active:scale-[0.98]",
              "dark:bg-error-500 dark:hover:bg-error-600",
              "shadow-sm hover:shadow-md",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "flex items-center justify-center gap-2",
            )}
          >
            {isDeleting ? (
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
              lang(t.delete)
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// Main Component
// ============================================

export const MenuItemPage: React.FC = () => {
  const { itemId } = useParams<{ itemId: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { currentLanguage } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { store } = useStore();

  const isAr = currentLanguage === "ar";
  const lang = (obj: { ar: string; en: string }) => (isAr ? obj.ar : obj.en);

  const isNew = !itemId || itemId === "new";
  const isEdit = !isNew;

  const { data: categoriesData, isLoading: categoriesLoading } =
    useMenuCategories();
  const categories = categoriesData ?? [];

  const { data: existingProduct, isLoading: productLoading } = useProduct(
    isEdit ? itemId : undefined,
  );
  const { data: existingOptions = [], isLoading: optionsLoading } =
    useProductOptions(isEdit ? itemId : undefined);

  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();
  const setAvailability = useSetProductAvailability();
  const setFeatured = useSetProductFeatured();
  const setDiscount = useSetProductDiscount();
  const clearDiscount = useClearProductDiscount();
  const upsertHandlingProfile = useUpsertProductHandlingProfile();
  const setImage = useSetProductImage();

  const createOption = useCreateProductOption();
  const deleteOption = useDeleteProductOption();

  const isLoading =
    (isEdit && (productLoading || optionsLoading)) || categoriesLoading;
  const isSaving =
    createProduct.isPending ||
    updateProduct.isPending ||
    createOption.isPending ||
    deleteOption.isPending ||
    setAvailability.isPending ||
    setFeatured.isPending ||
    setDiscount.isPending ||
    clearDiscount.isPending ||
    upsertHandlingProfile.isPending ||
    setImage.isPending;
  const isDeleting = deleteProduct.isPending;

  const [form, setForm] = useState<MenuItemForm>(EMPTY_FORM);
  const [options, setOptions] = useState<LocalOptionGroup[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [translatingField, setTranslatingField] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const hydratedProductIdRef = useRef<string | null>(null);
  const hydratedOptionsIdRef = useRef<string | null>(null);

  // Reset hydration tracking when route itemId changes
  useEffect(() => {
    hydratedProductIdRef.current = null;
    hydratedOptionsIdRef.current = null;
    if (isNew) {
      setForm(EMPTY_FORM);
      setOptions([]);
      setErrors({});
      setImageError(false);
    }
  }, [itemId, isNew]);

  useEffect(() => {
    if (
      isEdit &&
      existingProduct &&
      hydratedProductIdRef.current !== existingProduct.id
    ) {
      hydratedProductIdRef.current = existingProduct.id;
      const hp = existingProduct.handlingProfile;
      setForm({
        nameAr: existingProduct.nameAr || "",
        nameEn: existingProduct.nameEn || "",
        descriptionAr: existingProduct.descriptionAr || "",
        descriptionEn: existingProduct.descriptionEn || "",
        price: existingProduct.price || 0,
        discountedPrice: existingProduct.discountedPrice ?? undefined,
        menuCategoryId: existingProduct.menuCategoryId || "",
        isAvailable: existingProduct.isAvailable ?? true,
        isFeatured: existingProduct.isFeatured ?? false,
        preparationTimeMinutes: existingProduct.preparationTimeMinutes || 15,
        imageUrl: existingProduct.imageUrl,
        hasHandlingProfile: Boolean(hp),
        handlingProfile: hp
          ? {
              temperatureClass: hp.temperatureClass,
              preparationType: hp.preparationType ?? "",
              maximumHoldingDurationMinutes:
                hp.maximumHoldingDurationMinutes || 30,
              maximumTransitDurationMinutes:
                hp.maximumTransitDurationMinutes || 30,
              requiredStorage: hp.requiredStorage ?? "",
              handlingInstructions: hp.handlingInstructions ?? "",
              compatibilityGroup: hp.compatibilityGroup ?? "",
            }
          : { ...EMPTY_HANDLING_PROFILE },
      });
      setImageError(false);
    }
  }, [isEdit, existingProduct]);

  useEffect(() => {
    if (
      isEdit &&
      !optionsLoading &&
      itemId &&
      hydratedOptionsIdRef.current !== itemId
    ) {
      hydratedOptionsIdRef.current = itemId;
      const localOptions: LocalOptionGroup[] = existingOptions.map((group) => ({
        id: group.id,
        nameAr: group.nameAr ?? "",
        nameEn: group.nameEn ?? "",
        isRequired: group.isRequired,
        isMultiple: group.isMultiple,
        displayOrder: group.displayOrder || 0,
        values: (group.values ?? []).map((v) => ({
          id: v.id,
          nameAr: v.nameAr ?? "",
          nameEn: v.nameEn ?? "",
          additionalPrice: v.additionalPrice || 0,
          isDefault: v.isDefault || false,
          displayOrder: v.displayOrder || 0,
        })),
      }));
      setOptions(localOptions);
    }
  }, [isEdit, optionsLoading, itemId, existingOptions]);

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const updateField = <K extends keyof MenuItemForm>(
    field: K,
    value: MenuItemForm[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (field === "imageUrl") {
      setImageError(false);
    }
    clearError(field);
  };

  const updateHandlingField = <K extends keyof HandlingProfileForm>(
    field: K,
    value: HandlingProfileForm[K],
  ) => {
    setForm((prev) => ({
      ...prev,
      handlingProfile: {
        ...prev.handlingProfile,
        [field]: value,
      },
    }));
    clearError(`handlingProfile.${field}`);
  };

  const addOptionGroup = () => {
    setOptions((prev) => [
      ...prev,
      {
        nameAr: "",
        nameEn: "",
        isRequired: false,
        isMultiple: false,
        displayOrder: prev.length,
        values: [
          {
            nameAr: "",
            nameEn: "",
            additionalPrice: 0,
            isDefault: false,
            displayOrder: 0,
          },
        ],
      },
    ]);
  };

  const removeOptionGroup = (index: number) => {
    setOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const updateOptionGroup = <K extends keyof LocalOptionGroup>(
    index: number,
    field: K,
    value: LocalOptionGroup[K],
  ) => {
    setOptions((prev) =>
      prev.map((group, i) =>
        i === index ? { ...group, [field]: value } : group,
      ),
    );
    clearError(`options[${index}].name`);
  };

  const addOptionValue = (groupIndex: number) => {
    setOptions((prev) =>
      prev.map((group, i) =>
        i === groupIndex
          ? {
              ...group,
              values: [
                ...group.values,
                {
                  nameAr: "",
                  nameEn: "",
                  additionalPrice: 0,
                  isDefault: false,
                  displayOrder: group.values.length,
                },
              ],
            }
          : group,
      ),
    );
    clearError(`options[${groupIndex}].values`);
  };

  const removeOptionValue = (groupIndex: number, valueIndex: number) => {
    setOptions((prev) =>
      prev.map((group, i) =>
        i === groupIndex
          ? {
              ...group,
              values: group.values.filter((_, vi) => vi !== valueIndex),
            }
          : group,
      ),
    );
  };

  const updateOptionValue = <K extends keyof LocalOptionValue>(
    groupIndex: number,
    valueIndex: number,
    field: K,
    value: LocalOptionValue[K],
  ) => {
    setOptions((prev) =>
      prev.map((group, i) =>
        i === groupIndex
          ? {
              ...group,
              values: group.values.map((val, vi) =>
                vi === valueIndex ? { ...val, [field]: value } : val,
              ),
            }
          : group,
      ),
    );
    clearError(`options[${groupIndex}].values[${valueIndex}].name`);
  };

  // ── Image upload via the media files endpoint ("Product" purpose) ──
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      toast.error(lang(t.imageTypeError));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(lang(t.imageSizeError));
      return;
    }

    setIsUploading(true);
    try {
      const uploaded = await storeApi.files.upload(file, "Product");
      if (!uploaded.url) {
        throw new Error(lang(t.uploadError));
      }
      updateField("imageUrl", uploaded.url);
      toast.success(lang(t.uploadSuccess));
    } catch (err) {
      const message = err instanceof Error ? err.message : lang(t.uploadError);
      toast.error(message);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveImage = () => {
    updateField("imageUrl", undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleTranslateField = async (field: "name" | "description") => {
    setTranslatingField(field);
    try {
      if (isAr) {
        if (field === "name" && form.nameAr.trim()) {
          const translated = await translateText(form.nameAr, "en");
          updateField("nameEn", translated);
        }
        if (field === "description" && form.descriptionAr.trim()) {
          const translated = await translateText(form.descriptionAr, "en");
          updateField("descriptionEn", translated);
        }
        toast.success(lang(t.translateSuccessEn));
      } else {
        if (field === "name" && form.nameEn.trim()) {
          const translated = await translateText(form.nameEn, "ar");
          updateField("nameAr", translated);
        }
        if (field === "description" && form.descriptionEn.trim()) {
          const translated = await translateText(form.descriptionEn, "ar");
          updateField("descriptionAr", translated);
        }
        toast.success(lang(t.translateSuccessAr));
      }
    } catch {
      toast.error(lang(t.translateError));
    } finally {
      setTranslatingField(null);
    }
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.nameAr.trim()) e.nameAr = lang(t.nameArRequired);
    if (!form.nameEn.trim()) e.nameEn = lang(t.nameEnRequired);
    if (!form.price || form.price <= 0) e.price = lang(t.priceRequired);
    if (form.discountedPrice !== undefined) {
      if (form.discountedPrice <= 0) {
        e.discountedPrice = lang(t.discountedPricePositive);
      } else if (form.price > 0 && form.discountedPrice >= form.price) {
        e.discountedPrice = lang(t.discountedPriceLessThanPrice);
      }
    }
    if (isNew && !form.menuCategoryId) {
      e.menuCategoryId = lang(t.categoryRequired);
    }
    if (!form.preparationTimeMinutes || form.preparationTimeMinutes <= 0) {
      e.preparationTimeMinutes = lang(t.prepTimeRequired);
    }

    if (form.hasHandlingProfile) {
      if (
        !form.handlingProfile.maximumHoldingDurationMinutes ||
        form.handlingProfile.maximumHoldingDurationMinutes <= 0
      ) {
        e["handlingProfile.maximumHoldingDurationMinutes"] = lang(
          t.holdingDurationRequired,
        );
      }
      if (
        !form.handlingProfile.maximumTransitDurationMinutes ||
        form.handlingProfile.maximumTransitDurationMinutes <= 0
      ) {
        e["handlingProfile.maximumTransitDurationMinutes"] = lang(
          t.transitDurationRequired,
        );
      }
    }

    options.forEach((group, gi) => {
      const groupPrefix = `options[${gi}]`;
      if (!group.nameAr.trim() || !group.nameEn.trim()) {
        e[`${groupPrefix}.name`] = lang(t.optionGroupNameRequired);
      }
      if (group.values.length === 0) {
        e[`${groupPrefix}.values`] = lang(t.atLeastOneValue);
      }
      group.values.forEach((val, vi) => {
        if (!val.nameAr.trim() || !val.nameEn.trim()) {
          e[`${groupPrefix}.values[${vi}].name`] = lang(t.valueNameRequired);
        }
      });
    });

    setErrors(e);
    if (Object.keys(e).length > 0) {
      toast.error(lang(t.validationError));
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;

    const handlingProfileDto = toHandlingProfileDto(
      form.hasHandlingProfile,
      form.handlingProfile,
    );

    try {
      if (isNew) {
        const dto: CreateProductDto = {
          menuCategoryId: form.menuCategoryId,
          nameAr: form.nameAr.trim(),
          nameEn: form.nameEn.trim(),
          descriptionAr: form.descriptionAr.trim() || undefined,
          descriptionEn: form.descriptionEn.trim() || undefined,
          price: form.price,
          imageUrl: form.imageUrl || undefined,
          preparationTimeMinutes: Number(form.preparationTimeMinutes) || 15,
          isAvailable: form.isAvailable,
          isFeatured: form.isFeatured,
          ...(handlingProfileDto
            ? { handlingProfile: handlingProfileDto }
            : {}),
        };

        const created = await createProduct.mutateAsync(dto);

        if (form.imageUrl && created.imageUrl !== form.imageUrl) {
          await setImage.mutateAsync({
            productId: created.id,
            imageUrl: form.imageUrl,
          });
        }

        if (form.discountedPrice !== undefined && form.discountedPrice > 0) {
          await setDiscount.mutateAsync({
            productId: created.id,
            discountedPrice: form.discountedPrice,
          });
        }

        for (const group of options) {
          await createOption.mutateAsync({
            productId: created.id,
            dto: {
              nameAr: group.nameAr.trim(),
              nameEn: group.nameEn.trim(),
              isRequired: group.isRequired,
              isMultiple: group.isMultiple,
              displayOrder: Number(group.displayOrder) || 0,
              values: group.values.map((v) => ({
                nameAr: v.nameAr.trim(),
                nameEn: v.nameEn.trim(),
                additionalPrice: Math.max(0, Number(v.additionalPrice) || 0),
                isDefault: Boolean(v.isDefault),
                displayOrder: Number(v.displayOrder) || 0,
              })),
            },
          });
        }

        toast.success(lang(t.addSuccess));
      } else {
        const dto: UpdateProductDto = {
          nameAr: form.nameAr.trim(),
          nameEn: form.nameEn.trim(),
          descriptionAr: form.descriptionAr.trim() || undefined,
          descriptionEn: form.descriptionEn.trim() || undefined,
          price: form.price,
          imageUrl: form.imageUrl || undefined,
          preparationTimeMinutes: Number(form.preparationTimeMinutes) || 15,
          handlingProfile: handlingProfileDto,
        };

        await updateProduct.mutateAsync({ productId: itemId!, dto });

        // Persist image only if changed from the server value
        const originalImageUrl = existingProduct?.imageUrl ?? undefined;
        const nextImageUrl = form.imageUrl ?? undefined;
        if (nextImageUrl !== originalImageUrl) {
          await setImage.mutateAsync({
            productId: itemId!,
            imageUrl: nextImageUrl ?? "",
          });
        }

        // Persist discount changes via dedicated discount endpoints
        const originalDiscount = existingProduct?.discountedPrice ?? undefined;
        const nextDiscount = form.discountedPrice;
        if (nextDiscount !== originalDiscount) {
          if (nextDiscount !== undefined && nextDiscount > 0) {
            await setDiscount.mutateAsync({
              productId: itemId!,
              discountedPrice: nextDiscount,
            });
          } else if (originalDiscount !== undefined) {
            await clearDiscount.mutateAsync(itemId!);
          }
        }

        // Sync handling profile via dedicated endpoint if enabled and modified
        if (
          handlingProfileDto &&
          !areHandlingProfilesEqual(
            existingProduct?.handlingProfile,
            handlingProfileDto,
          )
        ) {
          await upsertHandlingProfile.mutateAsync({
            productId: itemId!,
            dto: handlingProfileDto,
          });
        }

        if (
          existingProduct &&
          existingProduct.isAvailable !== form.isAvailable
        ) {
          await setAvailability.mutateAsync({
            productId: itemId!,
            isAvailable: form.isAvailable,
          });
        }
        if (existingProduct && existingProduct.isFeatured !== form.isFeatured) {
          await setFeatured.mutateAsync({
            productId: itemId!,
            isFeatured: form.isFeatured,
          });
        }

        const existingLocalOptions: LocalOptionGroup[] = existingOptions.map(
          (group) => ({
            id: group.id,
            nameAr: group.nameAr ?? "",
            nameEn: group.nameEn ?? "",
            isRequired: group.isRequired,
            isMultiple: group.isMultiple,
            displayOrder: group.displayOrder || 0,
            values: (group.values ?? []).map((v) => ({
              id: v.id,
              nameAr: v.nameAr ?? "",
              nameEn: v.nameEn ?? "",
              additionalPrice: v.additionalPrice || 0,
              isDefault: v.isDefault || false,
              displayOrder: v.displayOrder || 0,
            })),
          }),
        );

        const optionsChanged = !areOptionsEqual(existingLocalOptions, options);

        if (optionsChanged) {
          for (const group of existingOptions) {
            await deleteOption.mutateAsync(group.id);
          }
          for (const group of options) {
            await createOption.mutateAsync({
              productId: itemId!,
              dto: {
                nameAr: group.nameAr.trim(),
                nameEn: group.nameEn.trim(),
                isRequired: group.isRequired,
                isMultiple: group.isMultiple,
                displayOrder: Number(group.displayOrder) || 0,
                values: group.values.map((v) => ({
                  nameAr: v.nameAr.trim(),
                  nameEn: v.nameEn.trim(),
                  additionalPrice: Math.max(0, Number(v.additionalPrice) || 0),
                  isDefault: Boolean(v.isDefault),
                  displayOrder: Number(v.displayOrder) || 0,
                })),
              },
            });
          }
        }

        toast.success(lang(t.updateSuccess));
      }
      navigate("/dashboard/menu");
    } catch (err) {
      const message = err instanceof Error ? err.message : lang(t.saveError);
      toast.error(message);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteProduct.mutateAsync(itemId!);
      toast.success(lang(t.deleteSuccess));
      setShowDeleteModal(false);
      navigate("/dashboard/menu");
    } catch (err) {
      const message = err instanceof Error ? err.message : lang(t.deleteError);
      toast.error(message);
    }
  };

  const inputClasses = (hasError: boolean) =>
    cn(
      "w-full px-4 py-3 rounded-xl text-sm transition-all duration-200",
      "bg-surface-100 dark:bg-surface-800",
      "text-surface-900 dark:text-white",
      "placeholder:text-surface-400 dark:placeholder:text-surface-500",
      "border-2",
      hasError
        ? "border-error-400 dark:border-error-500 focus:border-error-500"
        : "border-transparent focus:border-primary-500/50 focus:bg-surface-50 dark:focus:bg-surface-800/50",
      "focus:outline-none",
    );

  const TranslateBtn: React.FC<{ field: "name" | "description" }> = ({
    field,
  }) => {
    const hasSource = isAr
      ? field === "name"
        ? form.nameAr.trim()
        : form.descriptionAr.trim()
      : field === "name"
        ? form.nameEn.trim()
        : form.descriptionEn.trim();

    if (!hasSource || hasSource.length < 2) return null;

    const isBusy = translatingField === field;

    return (
      <button
        type="button"
        onClick={() => handleTranslateField(field)}
        disabled={isBusy}
        className={cn(
          "absolute top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg",
          "text-[11px] font-semibold transition-all duration-200",
          "bg-primary-50 text-primary-700 border border-primary-200",
          "dark:bg-primary-500/10 dark:text-primary-400 dark:border-primary-500/20",
          "hover:bg-primary-100 dark:hover:bg-primary-500/20 active:scale-[0.95]",
          "disabled:opacity-50 disabled:cursor-not-allowed shadow-sm",
          "focus:outline-none focus:ring-2 focus:ring-primary-500/50",
          isAr ? "left-2" : "right-2",
        )}
        title={isAr ? lang(t.translateToEnglish) : lang(t.translateToArabic)}
      >
        {isBusy ? (
          <svg
            className="w-3.5 h-3.5 animate-spin shrink-0"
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
            className="w-3.5 h-3.5 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M10.5 21l5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 016.375.371m-1.586 1.586a7.5 7.5 0 011.586 1.586M5.62 3a48.453 48.453 0 01.371 6.375M5.62 3c.078.004.156.006.234.008m1.586 1.586a7.458 7.458 0 011.586 1.586m1.586-1.586L5.62 3m-1.586 1.586L3 5.621"
            />
          </svg>
        )}
        <span className="whitespace-nowrap">
          {isAr ? "ترجمة" : "Translate"}
        </span>
      </button>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in max-w-3xl mx-auto">
        <div className="skeleton h-8 w-48 rounded-lg" />
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-8 space-y-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="skeleton h-12 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isEdit && !existingProduct) {
    return (
      <div
        className="max-w-3xl mx-auto py-20 text-center space-y-4 animate-fade-in"
        dir={isAr ? "rtl" : "ltr"}
      >
        <h2 className="text-xl font-bold text-surface-900 dark:text-white">
          {lang(t.notFound)}
        </h2>
        <p className="text-sm text-surface-500 dark:text-surface-400">
          {lang(t.notFoundDesc)}
        </p>
        <Link
          to="/dashboard/menu"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary-600 text-white hover:bg-primary-700 transition-colors"
        >
          {lang(t.backToMenu)}
        </Link>
      </div>
    );
  }

  const productDisplayName =
    (isAr ? form.nameAr : form.nameEn) || form.nameEn || form.nameAr;

  return (
    <div
      className={cn(
        "w-full max-w-4xl mx-auto min-w-0 overflow-x-clip space-y-6 animate-fade-in pb-12",
        isAr ? "text-right" : "text-left",
      )}
      dir={isAr ? "rtl" : "ltr"}
    >
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          to="/dashboard/menu"
          aria-label={lang(t.backToMenu)}
          className="p-2 rounded-xl text-surface-400 hover:text-surface-600 dark:hover:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors"
        >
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
              d={
                isAr
                  ? "M8.25 4.5l7.5 7.5-7.5 7.5"
                  : "M15.75 19.5 8.25 12l7.5-7.5"
              }
            />
          </svg>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-surface-900 dark:text-white">
            {isNew ? lang(t.newItem) : lang(t.editItem)}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isUploading}
            className={cn(
              "px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200",
              "bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.98]",
              "dark:bg-primary-500 dark:hover:bg-primary-600",
              "shadow-sm hover:shadow-md",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "flex items-center gap-2",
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
              <>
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
                    d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                  />
                </svg>
                {isNew ? lang(t.addItem) : lang(t.saveChanges)}
              </>
            )}
          </button>
          {isEdit && (
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              disabled={isDeleting || isSaving}
              className={cn(
                "px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200",
                "bg-red-500 text-white hover:bg-red-600 dark:bg-red-600 dark:hover:bg-red-700",
                "active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed",
              )}
            >
              {lang(t.delete)}
            </button>
          )}
        </div>
      </div>

      {/* Form */}
      <div className="space-y-6">
        {/* Basic Info + Image */}
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-primary-100 dark:bg-primary-500/10 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-primary-600 dark:text-primary-400"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"
                />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-surface-900 dark:text-surface-100">
              {lang(t.basicInfo)}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Image Upload */}
            <div className="md:col-span-1">
              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-2">
                {lang(t.image)}
              </label>
              <div className="relative aspect-square rounded-2xl bg-surface-100 dark:bg-surface-800 overflow-hidden group">
                {form.imageUrl && !imageError ? (
                  <>
                    <img
                      src={getProductImage(
                        { id: isEdit ? itemId! : "", imageUrl: form.imageUrl },
                        store?.id,
                        "medium",
                      )}
                      alt={productDisplayName || "Product"}
                      className="w-full h-full object-cover"
                      onError={() => setImageError(true)}
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label={lang(t.changeImage)}
                        title={lang(t.changeImage)}
                        className="p-2 rounded-xl bg-white/90 text-surface-700 hover:bg-white transition-colors"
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
                            d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z"
                          />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        aria-label={lang(t.removeImage)}
                        title={lang(t.removeImage)}
                        className="p-2 rounded-xl bg-white/90 text-error-500 hover:bg-white transition-colors"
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
                            d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                          />
                        </svg>
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="w-full h-full flex flex-col items-center justify-center gap-2 text-surface-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                  >
                    {isUploading ? (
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
                      {isUploading ? lang(t.uploading) : lang(t.uploadImage)}
                    </span>
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>

            {/* Names & Descriptions */}
            <div className="md:col-span-2 space-y-5">
              {isAr ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                      {lang(t.nameAr)} <span className="text-error-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={form.nameAr}
                        onChange={(e) => updateField("nameAr", e.target.value)}
                        className={cn(
                          inputClasses(!!errors.nameAr),
                          "text-right",
                          form.nameAr.trim() && "pl-24",
                        )}
                        placeholder={lang(t.nameArPlaceholder)}
                        dir="rtl"
                      />
                      <TranslateBtn field="name" />
                    </div>
                    {errors.nameAr && (
                      <p className="text-xs text-error-500 mt-1">
                        {errors.nameAr}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                      {lang(t.nameEn)} <span className="text-error-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.nameEn}
                      onChange={(e) => updateField("nameEn", e.target.value)}
                      className={cn(inputClasses(!!errors.nameEn), "text-left")}
                      placeholder={lang(t.nameEnPlaceholder)}
                      dir="ltr"
                    />
                    {errors.nameEn && (
                      <p className="text-xs text-error-500 mt-1">
                        {errors.nameEn}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                      {lang(t.nameEn)} <span className="text-error-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={form.nameEn}
                        onChange={(e) => updateField("nameEn", e.target.value)}
                        className={cn(
                          inputClasses(!!errors.nameEn),
                          "text-left",
                          form.nameEn.trim() && "pr-24",
                        )}
                        placeholder={lang(t.nameEnPlaceholder)}
                        dir="ltr"
                      />
                      <TranslateBtn field="name" />
                    </div>
                    {errors.nameEn && (
                      <p className="text-xs text-error-500 mt-1">
                        {errors.nameEn}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                      {lang(t.nameAr)} <span className="text-error-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.nameAr}
                      onChange={(e) => updateField("nameAr", e.target.value)}
                      className={cn(
                        inputClasses(!!errors.nameAr),
                        "text-right",
                      )}
                      placeholder={lang(t.nameArPlaceholder)}
                      dir="rtl"
                    />
                    {errors.nameAr && (
                      <p className="text-xs text-error-500 mt-1">
                        {errors.nameAr}
                      </p>
                    )}
                  </div>
                </>
              )}

              {isAr ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                      {lang(t.descriptionAr)}{" "}
                      <span className="font-normal text-surface-400">
                        ({lang(t.optional)})
                      </span>
                    </label>
                    <div className="relative">
                      <textarea
                        value={form.descriptionAr}
                        onChange={(e) =>
                          updateField("descriptionAr", e.target.value)
                        }
                        rows={2}
                        className={cn(
                          inputClasses(false),
                          "resize-none text-right",
                          form.descriptionAr.trim() && "pl-24",
                        )}
                        placeholder={lang(t.descriptionArPlaceholder)}
                        dir="rtl"
                      />
                      <TranslateBtn field="description" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                      {lang(t.descriptionEn)}{" "}
                      <span className="font-normal text-surface-400">
                        ({lang(t.optional)})
                      </span>
                    </label>
                    <textarea
                      value={form.descriptionEn}
                      onChange={(e) =>
                        updateField("descriptionEn", e.target.value)
                      }
                      rows={2}
                      className={cn(
                        inputClasses(false),
                        "resize-none text-left",
                      )}
                      placeholder={lang(t.descriptionEnPlaceholder)}
                      dir="ltr"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                      {lang(t.descriptionEn)}{" "}
                      <span className="font-normal text-surface-400">
                        ({lang(t.optional)})
                      </span>
                    </label>
                    <div className="relative">
                      <textarea
                        value={form.descriptionEn}
                        onChange={(e) =>
                          updateField("descriptionEn", e.target.value)
                        }
                        rows={2}
                        className={cn(
                          inputClasses(false),
                          "resize-none text-left",
                          form.descriptionEn.trim() && "pr-24",
                        )}
                        placeholder={lang(t.descriptionEnPlaceholder)}
                        dir="ltr"
                      />
                      <TranslateBtn field="description" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                      {lang(t.descriptionAr)}{" "}
                      <span className="font-normal text-surface-400">
                        ({lang(t.optional)})
                      </span>
                    </label>
                    <textarea
                      value={form.descriptionAr}
                      onChange={(e) =>
                        updateField("descriptionAr", e.target.value)
                      }
                      rows={2}
                      className={cn(
                        inputClasses(false),
                        "resize-none text-right",
                      )}
                      placeholder={lang(t.descriptionArPlaceholder)}
                      dir="rtl"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-success-100 dark:bg-success-500/10 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-success-600 dark:text-success-400"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6v12m-3-2.818.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-surface-900 dark:text-surface-100">
              {lang(t.pricing)}
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                {lang(t.price)} <span className="text-error-500">*</span>
              </label>
              <input
                type="number"
                value={form.price || ""}
                onChange={(e) =>
                  updateField(
                    "price",
                    e.target.value === ""
                      ? 0
                      : Math.max(0, Number(e.target.value)),
                  )
                }
                min="0"
                step="0.01"
                className={inputClasses(!!errors.price)}
                placeholder="0.00"
              />
              {errors.price && (
                <p className="text-xs text-error-500 mt-1">{errors.price}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                {lang(t.discountedPrice)}{" "}
                <span className="font-normal text-surface-400">
                  ({lang(t.optional)})
                </span>
              </label>
              <input
                type="number"
                value={form.discountedPrice ?? ""}
                onChange={(e) =>
                  updateField(
                    "discountedPrice",
                    e.target.value === ""
                      ? undefined
                      : Math.max(0, Number(e.target.value)),
                  )
                }
                min="0"
                step="0.01"
                className={inputClasses(!!errors.discountedPrice)}
                placeholder="0.00"
              />
              {errors.discountedPrice && (
                <p className="text-xs text-error-500 mt-1">
                  {errors.discountedPrice}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Options */}
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-6 sm:px-8 py-5 bg-gradient-to-r from-success-50/50 to-transparent dark:from-success-500/5 border-b border-surface-100 dark:border-surface-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-success-500 to-success-600 dark:from-success-400 dark:to-success-500 flex items-center justify-center shadow-lg shadow-success-500/20">
                <svg
                  className="w-5 h-5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8.25 6.75h12M8.25 12h12M8.25 17.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
                  />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-semibold text-surface-900 dark:text-surface-100">
                  {lang(t.options)}
                </h3>
                <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
                  {lang(t.optional)} — {lang(t.addOptionGroup)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={addOptionGroup}
              className="group relative inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-success-600 to-success-500 hover:from-success-700 hover:to-success-600 text-white shadow-lg shadow-success-500/25 hover:shadow-success-500/40 transition-all duration-300 active:scale-[0.96]"
            >
              <svg
                className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 4.5v15m7.5-7.5h-15"
                />
              </svg>
              <span>{lang(t.addOptionGroup)}</span>
            </button>
          </div>

          <div className="p-6 sm:p-8">
            {options.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 rounded-2xl bg-success-50 dark:bg-success-500/5 flex items-center justify-center mb-4">
                  <svg
                    className="w-8 h-8 text-success-400 dark:text-success-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v6m3-3H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <p className="text-sm text-surface-500 dark:text-surface-400">
                  {lang(t.optional)} — {lang(t.addOptionGroup)}
                </p>
                <button
                  type="button"
                  onClick={addOptionGroup}
                  className="mt-4 text-sm font-medium text-success-600 dark:text-success-400 hover:text-success-700 dark:hover:text-success-300 transition-colors"
                >
                  + {lang(t.addOptionGroup)}
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {options.map((group, groupIndex) => {
                  const groupNameError = errors[`options[${groupIndex}].name`];
                  const groupValuesError =
                    errors[`options[${groupIndex}].values`];

                  return (
                    <div
                      key={group.id ?? `new-group-${groupIndex}`}
                      className="group-option bg-surface-50/50 dark:bg-surface-800/30 border border-surface-200 dark:border-surface-700 rounded-2xl overflow-hidden transition-all duration-200 hover:border-success-200 dark:hover:border-success-800"
                    >
                      <div className="flex items-center justify-between gap-4 px-5 py-4 bg-white/50 dark:bg-surface-800/50 border-b border-surface-100 dark:border-surface-800">
                        <div className="flex items-center gap-3">
                          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-success-100 dark:bg-success-500/10 text-success-600 dark:text-success-400 text-xs font-bold">
                            {groupIndex + 1}
                          </span>
                          <h4 className="text-sm font-semibold text-surface-700 dark:text-surface-300">
                            {(isAr ? group.nameAr : group.nameEn) ||
                              group.nameAr ||
                              group.nameEn ||
                              lang(t.optionGroupName)}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeOptionGroup(groupIndex)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-error-600 hover:text-error-700 dark:text-error-400 dark:hover:text-error-300 hover:bg-error-50 dark:hover:bg-error-500/10 transition-all duration-200"
                        >
                          <svg
                            className="w-3.5 h-3.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2}
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                            />
                          </svg>
                          {lang(t.removeOptionGroup)}
                        </button>
                      </div>

                      <div className="p-5 space-y-5">
                        <div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                                {lang(t.nameAr)}{" "}
                                <span className="text-error-500">*</span>
                              </label>
                              <input
                                type="text"
                                value={group.nameAr}
                                onChange={(e) =>
                                  updateOptionGroup(
                                    groupIndex,
                                    "nameAr",
                                    e.target.value,
                                  )
                                }
                                className={cn(
                                  inputClasses(
                                    !!groupNameError && !group.nameAr.trim(),
                                  ),
                                  "text-right placeholder:text-surface-300 dark:placeholder:text-surface-600",
                                )}
                                placeholder={lang(t.optionNameArPlaceholder)}
                                dir="rtl"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                                {lang(t.nameEn)}{" "}
                                <span className="text-error-500">*</span>
                              </label>
                              <input
                                type="text"
                                value={group.nameEn}
                                onChange={(e) =>
                                  updateOptionGroup(
                                    groupIndex,
                                    "nameEn",
                                    e.target.value,
                                  )
                                }
                                className={cn(
                                  inputClasses(
                                    !!groupNameError && !group.nameEn.trim(),
                                  ),
                                  "text-left placeholder:text-surface-300 dark:placeholder:text-surface-600",
                                )}
                                placeholder={lang(t.optionNameEnPlaceholder)}
                                dir="ltr"
                              />
                            </div>
                          </div>
                          {groupNameError && (
                            <p className="text-xs text-error-500 mt-1.5">
                              {groupNameError}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 pt-1">
                          <label className="flex items-center gap-2.5 cursor-pointer select-none group/check">
                            <input
                              type="checkbox"
                              checked={group.isRequired}
                              onChange={(e) =>
                                updateOptionGroup(
                                  groupIndex,
                                  "isRequired",
                                  e.target.checked,
                                )
                              }
                              className="sr-only"
                            />
                            <div
                              className={cn(
                                "w-5 h-5 rounded-md border-2 transition-all duration-200 flex items-center justify-center",
                                group.isRequired
                                  ? "bg-success-600 border-success-600 shadow-sm shadow-success-500/20"
                                  : "border-surface-300 dark:border-surface-600 hover:border-success-400 dark:hover:border-success-500",
                              )}
                            >
                              {group.isRequired && (
                                <svg
                                  className="w-3 h-3 text-white"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  strokeWidth={3}
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M4.5 12.75l6 6 9-13.5"
                                  />
                                </svg>
                              )}
                            </div>
                            <span className="text-sm text-surface-700 dark:text-surface-300 group-hover/check:text-surface-900 dark:group-hover/check:text-surface-100 transition-colors">
                              {lang(t.isRequired)}
                            </span>
                          </label>

                          <label className="flex items-center gap-2.5 cursor-pointer select-none group/check">
                            <input
                              type="checkbox"
                              checked={group.isMultiple}
                              onChange={(e) =>
                                updateOptionGroup(
                                  groupIndex,
                                  "isMultiple",
                                  e.target.checked,
                                )
                              }
                              className="sr-only"
                            />
                            <div
                              className={cn(
                                "w-5 h-5 rounded-md border-2 transition-all duration-200 flex items-center justify-center",
                                group.isMultiple
                                  ? "bg-success-600 border-success-600 shadow-sm shadow-success-500/20"
                                  : "border-surface-300 dark:border-surface-600 hover:border-success-400 dark:hover:border-success-500",
                              )}
                            >
                              {group.isMultiple && (
                                <svg
                                  className="w-3 h-3 text-white"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  strokeWidth={3}
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M4.5 12.75l6 6 9-13.5"
                                  />
                                </svg>
                              )}
                            </div>
                            <span className="text-sm text-surface-700 dark:text-surface-300 group-hover/check:text-surface-900 dark:group-hover/check:text-surface-100 transition-colors">
                              {lang(t.isMultiple)}
                            </span>
                          </label>

                          <div className="flex items-center gap-2 ms-auto">
                            <label className="text-xs text-surface-500 dark:text-surface-400">
                              {lang(t.displayOrder)}
                            </label>
                            <input
                              type="number"
                              value={group.displayOrder}
                              onChange={(e) =>
                                updateOptionGroup(
                                  groupIndex,
                                  "displayOrder",
                                  Math.max(0, Number(e.target.value) || 0),
                                )
                              }
                              className="w-16 px-2 py-1.5 rounded-lg border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-800 text-sm text-surface-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-success-500/20 focus:border-success-400 transition-all"
                              min="0"
                            />
                          </div>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-surface-200/60 dark:border-surface-700/60">
                          <div className="flex items-center justify-between">
                            <h5 className="text-sm font-medium text-surface-700 dark:text-surface-300">
                              {lang(t.values)}
                              <span className="ms-2 text-xs font-normal text-surface-400 dark:text-surface-500">
                                ({group.values.length})
                              </span>
                            </h5>
                            <button
                              type="button"
                              onClick={() => addOptionValue(groupIndex)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-success-600 hover:text-success-700 dark:text-success-400 dark:hover:text-success-300 transition-colors"
                            >
                              <svg
                                className="w-3.5 h-3.5"
                                fill="none"
                                viewBox="0 0 24 24"
                                strokeWidth={2.5}
                                stroke="currentColor"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M12 4.5v15m7.5-7.5h-15"
                                />
                              </svg>
                              {lang(t.addValue)}
                            </button>
                          </div>

                          {group.values.length === 0 ? (
                            <div className="text-center py-6 border-2 border-dashed border-surface-200 dark:border-surface-700 rounded-xl">
                              <p className="text-xs text-surface-400 dark:text-surface-500">
                                {lang(t.atLeastOneValue)}
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {group.values.map((value, valueIndex) => {
                                const valueError =
                                  errors[
                                    `options[${groupIndex}].values[${valueIndex}].name`
                                  ];

                                return (
                                  <div
                                    key={value.id ?? `new-val-${valueIndex}`}
                                    className="p-4 bg-white dark:bg-surface-800/50 rounded-xl border border-surface-200 dark:border-surface-700 hover:border-success-200 dark:hover:border-success-800 transition-all duration-200"
                                  >
                                    <div className="flex flex-wrap items-center gap-3">
                                      <div className="flex-1 min-w-[100px]">
                                        <label className="block text-[10px] font-medium text-surface-500 dark:text-surface-400 mb-0.5 uppercase tracking-wider">
                                          {lang(t.valueNameAr)}
                                        </label>
                                        <input
                                          type="text"
                                          value={value.nameAr}
                                          onChange={(e) =>
                                            updateOptionValue(
                                              groupIndex,
                                              valueIndex,
                                              "nameAr",
                                              e.target.value,
                                            )
                                          }
                                          className={cn(
                                            inputClasses(
                                              !!valueError &&
                                                !value.nameAr.trim(),
                                            ),
                                            "py-1.5 px-3 text-sm text-right",
                                          )}
                                          placeholder={lang(
                                            t.valueNameArPlaceholder,
                                          )}
                                          dir="rtl"
                                        />
                                      </div>

                                      <div className="flex-1 min-w-[100px]">
                                        <label className="block text-[10px] font-medium text-surface-500 dark:text-surface-400 mb-0.5 uppercase tracking-wider">
                                          {lang(t.valueNameEn)}
                                        </label>
                                        <input
                                          type="text"
                                          value={value.nameEn}
                                          onChange={(e) =>
                                            updateOptionValue(
                                              groupIndex,
                                              valueIndex,
                                              "nameEn",
                                              e.target.value,
                                            )
                                          }
                                          className={cn(
                                            inputClasses(
                                              !!valueError &&
                                                !value.nameEn.trim(),
                                            ),
                                            "py-1.5 px-3 text-sm text-left",
                                          )}
                                          placeholder={lang(
                                            t.valueNameEnPlaceholder,
                                          )}
                                          dir="ltr"
                                        />
                                      </div>

                                      <div className="w-24">
                                        <label className="block text-[10px] font-medium text-surface-500 dark:text-surface-400 mb-0.5 uppercase tracking-wider">
                                          {lang(t.valueAdditionalPrice)}
                                        </label>
                                        <input
                                          type="number"
                                          value={value.additionalPrice || ""}
                                          onChange={(e) =>
                                            updateOptionValue(
                                              groupIndex,
                                              valueIndex,
                                              "additionalPrice",
                                              e.target.value === ""
                                                ? 0
                                                : Math.max(
                                                    0,
                                                    Number(e.target.value),
                                                  ),
                                            )
                                          }
                                          min="0"
                                          step="0.01"
                                          className={cn(
                                            inputClasses(false),
                                            "py-1.5 px-3 text-sm",
                                          )}
                                          placeholder={lang(
                                            t.valuePricePlaceholder,
                                          )}
                                        />
                                      </div>

                                      <div className="w-16">
                                        <label className="block text-[10px] font-medium text-surface-500 dark:text-surface-400 mb-0.5 uppercase tracking-wider">
                                          {lang(t.displayOrder)}
                                        </label>
                                        <input
                                          type="number"
                                          value={value.displayOrder}
                                          onChange={(e) =>
                                            updateOptionValue(
                                              groupIndex,
                                              valueIndex,
                                              "displayOrder",
                                              Math.max(
                                                0,
                                                Number(e.target.value) || 0,
                                              ),
                                            )
                                          }
                                          min="0"
                                          className={cn(
                                            inputClasses(false),
                                            "py-1.5 px-2 text-sm text-center",
                                          )}
                                        />
                                      </div>

                                      <div className="flex items-center">
                                        <label className="flex items-center gap-1.5 cursor-pointer select-none group/check">
                                          <input
                                            type="checkbox"
                                            checked={value.isDefault}
                                            onChange={(e) =>
                                              updateOptionValue(
                                                groupIndex,
                                                valueIndex,
                                                "isDefault",
                                                e.target.checked,
                                              )
                                            }
                                            className="sr-only"
                                          />
                                          <div
                                            className={cn(
                                              "w-4 h-4 rounded border-2 transition-all duration-200 flex items-center justify-center",
                                              value.isDefault
                                                ? "bg-success-600 border-success-600"
                                                : "border-surface-300 dark:border-surface-600 hover:border-success-400 dark:hover:border-success-500",
                                            )}
                                          >
                                            {value.isDefault && (
                                              <svg
                                                className="w-2.5 h-2.5 text-white"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                strokeWidth={3}
                                                stroke="currentColor"
                                              >
                                                <path
                                                  strokeLinecap="round"
                                                  strokeLinejoin="round"
                                                  d="M4.5 12.75l6 6 9-13.5"
                                                />
                                              </svg>
                                            )}
                                          </div>
                                          <span className="text-[10px] font-medium text-surface-500 dark:text-surface-400 uppercase tracking-wider">
                                            {lang(t.isDefault)}
                                          </span>
                                        </label>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          removeOptionValue(
                                            groupIndex,
                                            valueIndex,
                                          )
                                        }
                                        aria-label={lang(t.removeValue)}
                                        title={lang(t.removeValue)}
                                        className="self-end p-1.5 rounded-lg text-surface-400 hover:text-error-500 hover:bg-error-50 dark:hover:bg-error-500/10 transition-all duration-200"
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
                                            d="M6 18L18 6M6 6l12 12"
                                          />
                                        </svg>
                                      </button>
                                    </div>
                                    {valueError && (
                                      <p className="text-xs text-error-500 mt-2">
                                        {valueError}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {groupValuesError && (
                            <p className="text-xs text-error-500 mt-1">
                              {groupValuesError}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Handling Profile */}
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-4 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-info-100 dark:bg-info-500/10 flex items-center justify-center">
                <svg
                  className="w-5 h-5 text-info-600 dark:text-info-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m21 7.5-9-5.25L3 7.5m18 0-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9"
                  />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-semibold text-surface-900 dark:text-surface-100">
                  {lang(t.handlingProfile)}
                </h3>
                <p className="text-xs text-surface-500 dark:text-surface-400">
                  {lang(t.optional)}
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.hasHandlingProfile}
                onChange={(e) =>
                  updateField("hasHandlingProfile", e.target.checked)
                }
                className="sr-only"
              />
              <div
                className={cn(
                  "w-5 h-5 rounded-md border-2 transition-all duration-200 flex items-center justify-center",
                  form.hasHandlingProfile
                    ? "bg-primary-600 border-primary-600"
                    : "border-surface-300 dark:border-surface-600",
                )}
              >
                {form.hasHandlingProfile && (
                  <svg
                    className="w-3.5 h-3.5 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={3}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m4.5 12.75 6 6 9-13.5"
                    />
                  </svg>
                )}
              </div>
              <span className="text-sm font-medium text-surface-700 dark:text-surface-300">
                {lang(t.enableHandlingProfile)}
              </span>
            </label>
          </div>

          {form.hasHandlingProfile && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                    {lang(t.temperatureClass)}
                  </label>
                  <select
                    value={form.handlingProfile.temperatureClass}
                    onChange={(e) =>
                      updateHandlingField(
                        "temperatureClass",
                        e.target.value as TemperatureClass,
                      )
                    }
                    className={cn(inputClasses(false), "cursor-pointer")}
                  >
                    {TEMPERATURE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isAr ? opt.ar : opt.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                    {lang(t.preparationType)}{" "}
                    <span className="font-normal text-surface-400">
                      ({lang(t.optional)})
                    </span>
                  </label>
                  <input
                    type="text"
                    value={form.handlingProfile.preparationType}
                    onChange={(e) =>
                      updateHandlingField("preparationType", e.target.value)
                    }
                    className={inputClasses(false)}
                    placeholder={lang(t.preparationTypePlaceholder)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                    {lang(t.maxHoldingMinutes)}{" "}
                    <span className="text-error-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={
                      form.handlingProfile.maximumHoldingDurationMinutes || ""
                    }
                    onChange={(e) =>
                      updateHandlingField(
                        "maximumHoldingDurationMinutes",
                        e.target.value === ""
                          ? 0
                          : Math.max(0, Number(e.target.value)),
                      )
                    }
                    className={inputClasses(
                      !!errors["handlingProfile.maximumHoldingDurationMinutes"],
                    )}
                  />
                  {errors["handlingProfile.maximumHoldingDurationMinutes"] && (
                    <p className="text-xs text-error-500 mt-1">
                      {errors["handlingProfile.maximumHoldingDurationMinutes"]}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                    {lang(t.maxTransitMinutes)}{" "}
                    <span className="text-error-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={
                      form.handlingProfile.maximumTransitDurationMinutes || ""
                    }
                    onChange={(e) =>
                      updateHandlingField(
                        "maximumTransitDurationMinutes",
                        e.target.value === ""
                          ? 0
                          : Math.max(0, Number(e.target.value)),
                      )
                    }
                    className={inputClasses(
                      !!errors["handlingProfile.maximumTransitDurationMinutes"],
                    )}
                  />
                  {errors["handlingProfile.maximumTransitDurationMinutes"] && (
                    <p className="text-xs text-error-500 mt-1">
                      {errors["handlingProfile.maximumTransitDurationMinutes"]}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                    {lang(t.requiredStorage)}{" "}
                    <span className="font-normal text-surface-400">
                      ({lang(t.optional)})
                    </span>
                  </label>
                  <input
                    type="text"
                    value={form.handlingProfile.requiredStorage}
                    onChange={(e) =>
                      updateHandlingField("requiredStorage", e.target.value)
                    }
                    className={inputClasses(false)}
                    placeholder={lang(t.requiredStoragePlaceholder)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                    {lang(t.compatibilityGroup)}{" "}
                    <span className="font-normal text-surface-400">
                      ({lang(t.optional)})
                    </span>
                  </label>
                  <input
                    type="text"
                    value={form.handlingProfile.compatibilityGroup}
                    onChange={(e) =>
                      updateHandlingField("compatibilityGroup", e.target.value)
                    }
                    className={inputClasses(false)}
                    placeholder={lang(t.compatibilityGroupPlaceholder)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                  {lang(t.handlingInstructions)}{" "}
                  <span className="font-normal text-surface-400">
                    ({lang(t.optional)})
                  </span>
                </label>
                <textarea
                  rows={2}
                  value={form.handlingProfile.handlingInstructions}
                  onChange={(e) =>
                    updateHandlingField("handlingInstructions", e.target.value)
                  }
                  className={cn(inputClasses(false), "resize-none")}
                  placeholder={lang(t.handlingInstructionsPlaceholder)}
                />
              </div>
            </div>
          )}
        </div>

        {/* Settings */}
        <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6 pb-3 border-b border-surface-100 dark:border-surface-800">
            <div className="w-10 h-10 rounded-xl bg-warning-100 dark:bg-warning-500/10 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-warning-600 dark:text-warning-400"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-surface-900 dark:text-surface-100">
              {lang(t.settings)}
            </h3>
          </div>
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                  {lang(t.category)} <span className="text-error-500">*</span>
                </label>
                <select
                  value={form.menuCategoryId}
                  onChange={(e) =>
                    updateField("menuCategoryId", e.target.value)
                  }
                  disabled={isEdit}
                  className={cn(
                    inputClasses(!!errors.menuCategoryId),
                    isEdit ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
                  )}
                >
                  <option value="">{lang(t.selectCategory)}</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {isAr ? cat.nameAr : cat.nameEn}
                    </option>
                  ))}
                </select>
                {isEdit && (
                  <p className="text-[11px] text-surface-400 dark:text-surface-500 mt-1">
                    {lang(t.categoryLockedHint)}
                  </p>
                )}
                {errors.menuCategoryId && (
                  <p className="text-xs text-error-500 mt-1">
                    {errors.menuCategoryId}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                  {lang(t.preparationTime)}{" "}
                  <span className="text-error-500">*</span>
                </label>
                <input
                  type="number"
                  value={form.preparationTimeMinutes || ""}
                  onChange={(e) =>
                    updateField(
                      "preparationTimeMinutes",
                      e.target.value === ""
                        ? 0
                        : Math.max(0, Number(e.target.value)),
                    )
                  }
                  min="1"
                  className={inputClasses(!!errors.preparationTimeMinutes)}
                />
                {errors.preparationTimeMinutes && (
                  <p className="text-xs text-error-500 mt-1">
                    {errors.preparationTimeMinutes}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.isAvailable}
                  onChange={(e) => updateField("isAvailable", e.target.checked)}
                  className="sr-only"
                />
                <div
                  className={cn(
                    "w-5 h-5 rounded-md border-2 transition-all duration-200 flex items-center justify-center",
                    form.isAvailable
                      ? "bg-primary-600 border-primary-600"
                      : "border-surface-300 dark:border-surface-600",
                  )}
                >
                  {form.isAvailable && (
                    <svg
                      className="w-3.5 h-3.5 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={3}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="m4.5 12.75 6 6 9-13.5"
                      />
                    </svg>
                  )}
                </div>
                <span className="text-sm text-surface-700 dark:text-surface-300">
                  {lang(t.available)}
                </span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => updateField("isFeatured", e.target.checked)}
                  className="sr-only"
                />
                <div
                  className={cn(
                    "w-5 h-5 rounded-md border-2 transition-all duration-200 flex items-center justify-center",
                    form.isFeatured
                      ? "bg-primary-600 border-primary-600"
                      : "border-surface-300 dark:border-surface-600",
                  )}
                >
                  {form.isFeatured && (
                    <svg
                      className="w-3.5 h-3.5 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={3}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="m4.5 12.75 6 6 9-13.5"
                      />
                    </svg>
                  )}
                </div>
                <span className="text-sm text-surface-700 dark:text-surface-300">
                  {lang(t.featured)}
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isUploading}
            className={cn(
              "flex-1 sm:flex-none px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200",
              "bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.98]",
              "dark:bg-primary-500 dark:hover:bg-primary-600",
              "shadow-sm hover:shadow-md",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              "flex items-center justify-center gap-2",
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
              <>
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
                    d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                  />
                </svg>
                {isNew ? lang(t.addItem) : lang(t.saveChanges)}
              </>
            )}
          </button>
          <Link
            to="/dashboard/menu"
            className="flex-1 sm:flex-none px-6 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-200 dark:hover:bg-surface-700 active:scale-[0.98] transition-all duration-200 text-center"
          >
            {lang(t.cancel)}
          </Link>
        </div>
      </div>

      {/* Delete Modal */}
      {showDeleteModal && (
        <DeleteConfirmModal
          name={productDisplayName}
          onConfirm={handleDelete}
          onCancel={() => setShowDeleteModal(false)}
          isDeleting={isDeleting}
          isAr={isAr}
          lang={lang}
        />
      )}
    </div>
  );
};

export default MenuItemPage;
