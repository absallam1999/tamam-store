import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useLanguage } from "@/shared/hooks/useLanguage";
import { useToast } from "@shared/components/Toaster";
import { useQuery } from "@tanstack/react-query";
import { storeApi } from "@/config/store.api";
import { cn } from "@shared/utils/cn";
import { formatCurrency, getRelativeTime } from "@shared/utils/formatters";
import {
  useStoreOrder,
  useAcceptOrder,
  useSubmitOrderAlternatives,
  useStartPreparation,
  useReportPreparationDelay,
  useReadyForDriver,
  usePickedUpOrder,
  useCompletePickup,
  useStartStoreDelivery,
  useCompleteStoreDelivery,
  useReportStoreDeliveryIssue,
  useCancelOrder,
  type FrontendOrderStatus,
} from "@/shared/hooks/useStoreOrders";
import { useStoreProducts } from "@shared/hooks/useStoreProducts";
import type {
  StartStoreDeliveryDto,
  StoreOrderItemDto,
  StoreOrderItemOptionDto,
  SubmitAlternativeItemDto,
} from "@shared/types";

// ============================================
// Safe helpers
// ============================================

const safeGetRelativeTime = (dateStr: string | undefined | null): string => {
  if (!dateStr) return "—";
  try {
    return getRelativeTime(dateStr) || "—";
  } catch {
    return "—";
  }
};

const safeFormatDateTime = (
  dateStr: string | undefined | null,
  options: Intl.DateTimeFormatOptions,
  locale: string,
): string => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(locale, options);
  } catch {
    return "—";
  }
};

const safeFormatTime = (
  dateStr: string | undefined | null,
  locale: string,
): string => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "—";
  }
};

// ============================================
// Bilingual product / option helpers
// ============================================

type RawOption = string | StoreOrderItemOptionDto;

const pickName = (
  ar: string | undefined,
  en: string | undefined,
  legacy?: string,
  isAr?: boolean,
): string => {
  const candidates = isAr ? [ar, en, legacy] : [en, ar, legacy];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) return trimmed;
  }
  return "";
};

const getProductDisplayName = (
  item: {
    productNameAr?: string;
    productNameEn?: string;
    productName?: string;
  },
  isAr: boolean,
): string =>
  pickName(item.productNameAr, item.productNameEn, item.productName, isAr) ||
  "—";

const formatOption = (o: RawOption, isAr: boolean): string => {
  if (typeof o === "string") return o.trim();
  const optionName = pickName(
    o.optionNameAr,
    o.optionNameEn,
    o.optionName,
    isAr,
  );
  const valueName = pickName(o.valueNameAr, o.valueNameEn, o.valueName, isAr);
  if (optionName && valueName) return `${optionName}: ${valueName}`;
  return valueName || optionName;
};

const getOptionLines = (raw: RawOption[], isAr: boolean): string[] =>
  raw.map((o) => formatOption(o, isAr)).filter(Boolean);

function classifyOrderItems(
  items: StoreOrderItemDto[],
  orderSubtotal: number,
): {
  replacedIds: Set<string>;
  replacementIds: Set<string>;
  oldSubtotal: number;
  newSubtotal: number;
} {
  const getSub = (i: StoreOrderItemDto) =>
    Number(i.subtotal ?? i.quantity * i.unitPrice) || 0;

  const replacedIds = new Set<string>();
  const replacementIds = new Set<string>();

  const hasExplicitStatus = items.some(
    (i) => i.status === "Replaced" || Boolean(i.replacedFromItemId),
  );

  if (hasExplicitStatus) {
    for (const item of items) {
      if (item.status === "Replaced") replacedIds.add(item.id);
      else if (item.replacedFromItemId) replacementIds.add(item.id);
    }
    const activeItems = items.filter((i) => !replacedIds.has(i.id));
    const newSubtotal =
      orderSubtotal > 0
        ? orderSubtotal
        : activeItems.reduce((s, i) => s + getSub(i), 0);
    const oldSubtotal = items
      .filter((i) => !replacementIds.has(i.id))
      .reduce((s, i) => s + getSub(i), 0);
    return { replacedIds, replacementIds, oldSubtotal, newSubtotal };
  }

  const totalAll = items.reduce((s, i) => s + getSub(i), 0);
  const excess = Math.round((totalAll - orderSubtotal) * 100) / 100;

  if (items.length >= 2 && orderSubtotal > 0 && excess > 0.02) {
    const singleMatchIdx = items
      .slice(0, -1)
      .findIndex((i) => Math.abs(getSub(i) - excess) <= 0.02);

    if (singleMatchIdx >= 0) {
      replacedIds.add(items[singleMatchIdx].id);
      replacementIds.add(items[items.length - 1].id);
    } else {
      let acc = 0;
      for (let idx = 0; idx < items.length - 1; idx += 1) {
        const sub = getSub(items[idx]);
        if (acc + sub <= excess + 0.02) {
          replacedIds.add(items[idx].id);
          acc += sub;
        }
        if (Math.abs(acc - excess) <= 0.02) break;
      }
      if (Math.abs(acc - excess) > 0.02) {
        replacedIds.clear();
      } else {
        replacementIds.add(items[items.length - 1].id);
      }
    }
  }

  const activeItems = items.filter((i) => !replacedIds.has(i.id));
  const newSubtotal =
    orderSubtotal > 0
      ? orderSubtotal
      : activeItems.reduce((s, i) => s + getSub(i), 0);
  const oldSubtotal =
    replacedIds.size > 0
      ? items
          .filter((i) => !replacementIds.has(i.id))
          .reduce((s, i) => s + getSub(i), 0)
      : newSubtotal;

  return { replacedIds, replacementIds, oldSubtotal, newSubtotal };
}

// ============================================
// Translations
// ============================================

const t = {
  back: { ar: "العودة للطلبات", en: "Back to Orders" },
  orderDetails: { ar: "تفاصيل الطلب", en: "Order Details" },
  products: { ar: "المنتجات", en: "Products" },
  orderSummary: { ar: "ملخص الطلب", en: "Order Summary" },
  customer: { ar: "العميل", en: "Customer" },
  deliveryAddress: { ar: "عنوان التوصيل", en: "Delivery Address" },
  building: { ar: "عمارة", en: "Bldg" },
  floor: { ar: "الدور", en: "Floor" },
  apartment: { ar: "شقة", en: "Apt" },
  openInMaps: { ar: "فتح في الخرائط", en: "Open in Maps" },
  driverInfo: { ar: "بيانات السائق", en: "Driver" },
  notes: { ar: "ملاحظات العميل", en: "Customer Notes" },
  rejectionReasonDisplay: { ar: "سبب الرفض", en: "Rejection Reason" },
  subtotal: { ar: "المجموع الفرعي", en: "Subtotal" },
  deliveryFee: { ar: "رسوم التوصيل", en: "Delivery Fee" },
  discount: { ar: "الخصم", en: "Discount" },
  total: { ar: "الإجمالي", en: "Total" },
  items: { ar: "عناصر", en: "items" },
  item: { ar: "عنصر", en: "item" },
  statusPending: { ar: "قيد الانتظار", en: "Pending" },
  statusAccepted: { ar: "مقبول", en: "Accepted" },
  statusPreparing: { ar: "قيد التحضير", en: "Preparing" },
  statusReady: { ar: "جاهز للتوصيل", en: "Ready for Pickup" },
  statusPickedUp: { ar: "في الطريق", en: "In Transit" },
  statusDelivered: { ar: "تم التوصيل", en: "Delivered" },
  statusCancelled: { ar: "ملغي", en: "Cancelled" },
  statusRejected: { ar: "مرفوض", en: "Rejected" },
  statusTimeout: { ar: "انتهى وقت القبول", en: "Acceptance Timeout" },
  statusDeliveryFailed: { ar: "فشل التوصيل", en: "Delivery Failed" },
  statusAwaitingCustomerAlt: {
    ar: "بانتظار اختيار العميل للبدائل",
    en: "Awaiting Customer Alternatives",
  },
  statusAwaitingStoreAlt: {
    ar: "بانتظار تأكيد المتجر للبديل",
    en: "Confirm Customer Alternative",
  },
  awaitingCustomerAltTitle: {
    ar: "بانتظار قرار العميل بشأن البدائل",
    en: "Awaiting Customer Alternative Decision",
  },
  awaitingCustomerAltDesc: {
    ar: "العميل يراجع البدائل المقترحة حالياً. يمكنك إرسال بدائل إضافية أو إلغاء الطلب في أي وقت.",
    en: "The customer is reviewing the suggested alternatives. You can send more alternatives or cancel the order at any time.",
  },
  awaitingStoreAltTitle: {
    ar: "العميل اختار بديلاً — بانتظار تأكيدك",
    en: "Customer Selected an Alternative — Confirmation Needed",
  },
  awaitingStoreAltDesc: {
    ar: "راجع قائمة المنتجات المحدّثة أدناه ثم اضغط تأكيد وقبول الطلب أو رفضه.",
    en: "Review the updated items below, then accept to confirm or reject the order.",
  },
  timeoutNoticeTitle: {
    ar: "انتهت مهلة قبول الطلب",
    en: "Acceptance Deadline Expired",
  },
  timeoutNoticeDesc: {
    ar: "لم يتم قبول الطلب خلال المهلة المحددة وتم إغلاقه تلقائياً.",
    en: "This order was not accepted within the deadline and timed out automatically.",
  },
  confirmAlternativeAccept: {
    ar: "تأكيد البديل وقبول الطلب",
    en: "Confirm Alternative & Accept",
  },
  sendAlternativesBtn: {
    ar: "اقتراح / إرسال بدائل",
    en: "Send Alternatives",
  },
  alternativesModalTitle: {
    ar: "اقتراح منتجات بديلة للعميل",
    en: "Suggest Alternative Products",
  },
  alternativesSentSuccess: {
    ar: "تم إرسال البدائل المقترحة للعميل بنجاح",
    en: "Alternative suggestions sent to customer",
  },
  selectAtLeastOneAlternative: {
    ar: "يرجى اختيار منتج بديل واحد على الأقل",
    en: "Please select at least one alternative product",
  },
  altQuantityLabel: { ar: "الكمية المقترحة", en: "Suggested Qty" },
  altNotesLabel: { ar: "ملاحظات (اختياري)", en: "Notes (optional)" },
  originalItem: { ar: "المنتج الأصلي", en: "Original" },
  selectProduct: { ar: "اختر منتجاً بديلاً", en: "Select alternative product" },
  replacedBadge: { ar: "مُستبدل / مرفوض", en: "Replaced" },
  replacementBadge: { ar: "بديل مقبول", en: "Replacement" },
  oldSubtotal: { ar: "المجموع السابق", en: "Previous Subtotal" },
  newSubtotal: { ar: "المجموع الجديد", en: "New Subtotal" },
  priceDifference: { ar: "فرق السعر", en: "Price Difference" },
  loadError: { ar: "فشل تحميل الطلب", en: "Failed to load order" },
  statusUpdated: { ar: "تم تحديث حالة الطلب", en: "Order status updated" },
  statusUpdateError: { ar: "فشل تحديث الحالة", en: "Failed to update status" },
  scheduledDelivery: { ar: "موعد التوصيل", en: "Scheduled Delivery" },
  scheduledOrderTitle: { ar: "طلب مجدول", en: "Scheduled Order" },
  scheduledOrderNotice: {
    ar: "هذا الطلب مجدول — يُرجى تحضيره ليكون جاهزاً في موعد التوصيل المحدد.",
    en: "This is a scheduled order — please prepare it to be ready for the requested delivery time.",
  },
  noItems: { ar: "لا توجد منتجات", en: "No items" },
  actions: { ar: "إجراءات", en: "Actions" },
  retry: { ar: "إعادة المحاولة", en: "Retry" },
  cancel: { ar: "إلغاء", en: "Cancel" },
  cancelOrder: { ar: "إلغاء الطلب", en: "Cancel Order" },
  confirmCancel: { ar: "تأكيد إلغاء الطلب", en: "Confirm Order Cancellation" },
  cancelWarning: {
    ar: "سيتم خصم 10 جنيه من محفظة المتجر وتعويض العميل",
    en: "10 EGP will be deducted from your store wallet to compensate the customer",
  },
  cancelWarningTitle: { ar: "تنبيه هام", en: "Important Notice" },
  cancelReasonLabel: { ar: "سبب الإلغاء", en: "Cancellation Reason" },
  cancelReasonPlaceholder: {
    ar: "اذكر سبب إلغاء الطلب",
    en: "Enter the reason for cancelling this order",
  },
  cancelSuccess: {
    ar: "تم إلغاء الطلب بنجاح",
    en: "Order cancelled successfully",
  },
  cancelError: { ar: "فشل إلغاء الطلب", en: "Failed to cancel order" },
  scheduled: { ar: "مجدول", en: "Scheduled" },
  tamamDelivery: { ar: "توصيل تمام", en: "Tamam Delivery" },
  storeDelivery: { ar: "توصيل المتجر", en: "Store Delivery" },
  // ── NEW: pickup mode labels ─────────────────────────────────────
  pickupFromStore: { ar: "استلام من المتجر", en: "Pickup from Store" },
  completePickup: { ar: "تم استلام العميل", en: "Mark as Collected" },
  // ───────────────────────────────────────────────────────────────
  pickupCode: { ar: "كود الاستلام", en: "Pickup Code" },
  acceptOrder: { ar: "قبول الطلب", en: "Accept Order" },
  startPreparing: { ar: "بدء التحضير", en: "Start Preparing" },
  readyForPickup: { ar: "جاهز للاستلام", en: "Ready for Pickup" },
  confirmPickup: { ar: "تأكيد الاستلام", en: "Confirm Pickup" },
  startStoreDelivery: { ar: "بدء توصيل المتجر", en: "Start Store Delivery" },
  markDelivered: { ar: "تأكيد التسليم", en: "Mark Delivered" },
  reportDelay: { ar: "الإبلاغ عن تأخير التحضير", en: "Report Prep Delay" },
  delayMinutes: { ar: "دقائق التأخير الإضافية", en: "Additional Minutes" },
  delayReason: { ar: "سبب التأخير (اختياري)", en: "Delay reason (optional)" },
  delayReported: {
    ar: "تم الإبلاغ عن التأخير",
    en: "Preparation delay reported",
  },
  delayAlreadyReported: {
    ar: "تم الإبلاغ عن تأخير لهذا الطلب مسبقاً",
    en: "A preparation delay has already been reported for this order",
  },
  delayAlreadyReportedHint: {
    ar: "يمكن الإبلاغ عن تأخير واحد فقط لكل طلب.",
    en: "Only one delay can be reported per order.",
  },
  reportDeliveryIssue: {
    ar: "الإبلاغ عن مشكلة توصيل",
    en: "Report Delivery Issue",
  },
  issueReason: { ar: "تفاصيل المشكلة", en: "Issue details" },
  issueReported: {
    ar: "تم الإبلاغ عن مشكلة التوصيل",
    en: "Delivery issue reported",
  },
  driverName: { ar: "اسم السائق (اختياري)", en: "Driver Name (optional)" },
  driverPhone: { ar: "هاتف السائق (اختياري)", en: "Driver Phone (optional)" },
  dispatchNow: { ar: "بدء التوصيل الآن", en: "Dispatch Now" },
  submit: { ar: "إرسال", en: "Submit" },
  waitingForCustomer: {
    ar: "بانتظار رد العميل",
    en: "Waiting for the customer",
  },
} as const;

// ============================================
// Status Configuration
// ============================================

const getStatusConfig = (isAr: boolean, rawStatus?: string) => {
  const base = {
    pending: {
      label: isAr ? t.statusPending.ar : t.statusPending.en,
      className:
        "bg-warning-50 text-warning-700 border-warning-200 dark:bg-warning-500/10 dark:text-warning-400 dark:border-warning-500/20",
      dot: "bg-warning-500",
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
    accepted: {
      label: isAr ? t.statusAccepted.ar : t.statusAccepted.en,
      className:
        "bg-info-50 text-info-700 border-info-200 dark:bg-info-500/10 dark:text-info-400 dark:border-info-500/20",
      dot: "bg-info-500",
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
            d="m4.5 12.75 6 6 9-13.5"
          />
        </svg>
      ),
    },
    preparing: {
      label: isAr ? t.statusPreparing.ar : t.statusPreparing.en,
      className:
        "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/20",
      dot: "bg-purple-500",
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
    ready: {
      label: isAr ? t.statusReady.ar : t.statusReady.en,
      className:
        "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20",
      dot: "bg-emerald-500",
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
            d="m4.5 12.75 6 6 9-13.5"
          />
        </svg>
      ),
    },
    picked_up: {
      label: isAr ? t.statusPickedUp.ar : t.statusPickedUp.en,
      className:
        "bg-primary-50 text-primary-700 border-primary-200 dark:bg-primary-500/10 dark:text-primary-400 dark:border-primary-500/20",
      dot: "bg-primary-500",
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
    delivered: {
      label: isAr ? t.statusDelivered.ar : t.statusDelivered.en,
      className:
        "bg-success-50 text-success-700 border-success-200 dark:bg-success-500/10 dark:text-success-400 dark:border-success-500/20",
      dot: "bg-success-500",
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
            d="m4.5 12.75 6 6 9-13.5"
          />
        </svg>
      ),
    },
    cancelled: {
      label: isAr ? t.statusCancelled.ar : t.statusCancelled.en,
      className:
        "bg-error-50 text-error-700 border-error-200 dark:bg-error-500/10 dark:text-error-400 dark:border-error-500/20",
      dot: "bg-error-500",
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
            d="M6 18 18 6M6 6l12 12"
          />
        </svg>
      ),
    },
  };

  if (rawStatus === "AwaitingCustomerAlternativeDecision") {
    return {
      ...base,
      pending: {
        ...base.pending,
        label: isAr
          ? t.statusAwaitingCustomerAlt.ar
          : t.statusAwaitingCustomerAlt.en,
      },
    };
  }

  if (rawStatus === "AwaitingStoreAlternativeConfirmation") {
    return {
      ...base,
      pending: {
        ...base.accepted,
        label: isAr ? t.statusAwaitingStoreAlt.ar : t.statusAwaitingStoreAlt.en,
      },
    };
  }

  if (rawStatus === "AcceptanceTimeout") {
    return {
      ...base,
      cancelled: {
        ...base.cancelled,
        label: isAr ? t.statusTimeout.ar : t.statusTimeout.en,
      },
    };
  }

  if (rawStatus === "Rejected") {
    return {
      ...base,
      cancelled: {
        ...base.cancelled,
        label: isAr ? t.statusRejected.ar : t.statusRejected.en,
      },
    };
  }

  if (rawStatus === "DeliveryFailed") {
    return {
      ...base,
      cancelled: {
        ...base.cancelled,
        label: isAr ? t.statusDeliveryFailed.ar : t.statusDeliveryFailed.en,
      },
    };
  }

  return base;
};

type PrimaryActionKind =
  | "accept"
  | "start_preparation"
  | "mark_ready"
  | "confirm_pickup"
  | "complete_pickup"      // ← NEW
  | "start_store_delivery"
  | "complete_store_delivery";

// ============================================
// Main Component
// ============================================

export const OrderDetailsPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>();

  const navigate = useNavigate();
  const toast = useToast();
  const { currentLanguage } = useLanguage();
  const isAr = currentLanguage === "ar";
  const lang = (obj: { ar: string; en: string }) => (isAr ? obj.ar : obj.en);

  const [showAlternativesModal, setShowAlternativesModal] = useState(false);
  const [standaloneAltMap, setStandaloneAltMap] = useState<
    Record<string, string>
  >({});
  const [standaloneAltQtyMap, setStandaloneAltQtyMap] = useState<
    Record<string, number>
  >({});
  const [standaloneAltNotes, setStandaloneAltNotes] = useState("");

  const [cancelReason, setCancelReason] = useState("");
  const [showCancelModal, setShowCancelModal] = useState(false);

  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");

  const [showDelayModal, setShowDelayModal] = useState(false);
  const [delayMinutes, setDelayMinutes] = useState(15);
  const [delayReason, setDelayReason] = useState("");

  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueReason, setIssueReason] = useState("");

  const [delayReportedFor, setDelayReportedFor] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem("store-order-delay-reported");
      return raw ? new Set<string>(JSON.parse(raw)) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  });

  const { data: order, isLoading, error, refetch } = useStoreOrder(orderId);
  const { data: productsPage } = useStoreProducts({
    isAvailable: true,
    pageIndex: 1,
    pageSize: 100,
    enabled: showAlternativesModal,
  });
  const availableProducts = productsPage?.items ?? [];

  const deliveryCityId = order?.deliveryAddress?.cityId;
  const { data: citiesList = [] } = useQuery({
    queryKey: ["storeCitiesLookup"],
    queryFn: () => storeApi.cities.lookup(),
    enabled:
      Boolean(deliveryCityId) &&
      !order?.deliveryAddress?.cityNameAr &&
      !order?.deliveryAddress?.cityNameEn &&
      !order?.deliveryAddress?.cityName,
    staleTime: 10 * 60_000,
  });

  const acceptOrder = useAcceptOrder();
  const submitAlternatives = useSubmitOrderAlternatives();
  const startPreparation = useStartPreparation();
  const reportPrepDelay = useReportPreparationDelay();
  const readyForDriver = useReadyForDriver();
  const pickedUpOrder = usePickedUpOrder();
  const completePickup = useCompletePickup();              // ← NEW
  const startStoreDelivery = useStartStoreDelivery();
  const completeStoreDelivery = useCompleteStoreDelivery();
  const reportDeliveryIssue = useReportStoreDeliveryIssue();
  const cancelOrder = useCancelOrder();

  const isUpdating =
    acceptOrder.isPending ||
    submitAlternatives.isPending ||
    startPreparation.isPending ||
    reportPrepDelay.isPending ||
    readyForDriver.isPending ||
    pickedUpOrder.isPending ||
    completePickup.isPending ||                          // ← NEW
    startStoreDelivery.isPending ||
    completeStoreDelivery.isPending ||
    reportDeliveryIssue.isPending ||
    cancelOrder.isPending;

  const isUpdatingRef = useRef(isUpdating);
  isUpdatingRef.current = isUpdating;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || isUpdatingRef.current) return;
      setShowAlternativesModal(false);
      setShowCancelModal(false);
      setShowDispatchModal(false);
      setShowDelayModal(false);
      setShowIssueModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const executePrimaryAction = async (kind: PrimaryActionKind) => {
    if (!order) return;
    if (kind === "start_store_delivery") {
      setDriverName(order.storeDriverName ?? "");
      setDriverPhone(order.storeDriverPhone ?? "");
      setShowDispatchModal(true);
      return;
    }

    try {
      switch (kind) {
        case "accept":
          await acceptOrder.mutateAsync(order.id);
          break;
        case "start_preparation":
          await startPreparation.mutateAsync(order.id);
          break;
        case "mark_ready":
          await readyForDriver.mutateAsync(order.id);
          break;
        case "confirm_pickup":
          await pickedUpOrder.mutateAsync(order.id);
          break;
        case "complete_pickup":                          // ← NEW
          await completePickup.mutateAsync(order.id);
          break;
        case "complete_store_delivery":
          await completeStoreDelivery.mutateAsync(order.id);
          break;
      }
      toast.success(lang(t.statusUpdated));
      refetch();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : lang(t.statusUpdateError),
      );
    }
  };

  const handleDispatchStoreDelivery = async () => {
    if (!order) return;
    try {
      const dto: StartStoreDeliveryDto = {
        storeDriverName: driverName.trim() || null,
        storeDriverPhone: driverPhone.trim() || null,
        outForDeliveryImmediately: true,
      };
      await startStoreDelivery.mutateAsync({ orderId: order.id, dto });
      toast.success(lang(t.statusUpdated));
      setShowDispatchModal(false);
      refetch();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : lang(t.statusUpdateError),
      );
    }
  };

  const handleSubmitStandaloneAlternatives = async () => {
    if (!order) return;

    const alternatives: SubmitAlternativeItemDto[] = [];
    for (const item of order.items ?? []) {
      const suggestedProductId = standaloneAltMap[item.id];
      if (suggestedProductId) {
        alternatives.push({
          originalStoreOrderItemId: item.id,
          suggestedProductId,
          suggestedQuantity: Math.max(
            1,
            Number(standaloneAltQtyMap[item.id]) || item.quantity,
          ),
          notes: standaloneAltNotes.trim() || null,
        });
      }
    }

    if (alternatives.length === 0) {
      toast.warning(lang(t.selectAtLeastOneAlternative));
      return;
    }

    try {
      await submitAlternatives.mutateAsync({
        orderId: order.id,
        alternatives,
      });
      toast.success(lang(t.alternativesSentSuccess));
      setShowAlternativesModal(false);
      setStandaloneAltMap({});
      setStandaloneAltQtyMap({});
      setStandaloneAltNotes("");
      refetch();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : lang(t.statusUpdateError),
      );
    }
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    if (!cancelReason.trim()) {
      toast.error(
        isAr ? "يرجى إدخال سبب الإلغاء" : "Please enter a cancellation reason",
      );
      return;
    }
    try {
      await cancelOrder.mutateAsync({
        orderId: order.id,
        reason: cancelReason.trim(),
      });
      toast.success(lang(t.cancelSuccess));
      setShowCancelModal(false);
      setCancelReason("");
      refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : lang(t.cancelError));
    }
  };

  const handleReportDelay = async () => {
    if (!order) return;

    if (delayReportedFor.has(order.id)) {
      toast.warning(lang(t.delayAlreadyReported));
      setShowDelayModal(false);
      return;
    }

    try {
      await reportPrepDelay.mutateAsync({
        orderId: order.id,
        dto: {
          additionalMinutes: Math.max(1, Number(delayMinutes) || 10),
          reason: delayReason.trim() || null,
        },
      });

      setDelayReportedFor((prev) => {
        const next = new Set(prev);
        next.add(order.id);
        try {
          localStorage.setItem(
            "store-order-delay-reported",
            JSON.stringify([...next]),
          );
        } catch {
          /* ignore quota errors */
        }
        return next;
      });

      toast.success(lang(t.delayReported));
      setShowDelayModal(false);
      setDelayReason("");
      refetch();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : lang(t.statusUpdateError),
      );
    }
  };

  const handleReportDeliveryIssue = async () => {
    if (!order) return;
    try {
      await reportDeliveryIssue.mutateAsync({
        orderId: order.id,
        dto: { reason: issueReason.trim() || null },
      });
      toast.success(lang(t.issueReported));
      setShowIssueModal(false);
      setIssueReason("");
      refetch();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : lang(t.statusUpdateError),
      );
    }
  };

  const getPaymentMethodLabel = (
    method: string | null | undefined,
    isAr: boolean,
  ): string => {
    if (!method) return "";
    const map: Record<string, { ar: string; en: string }> = {
      Cash: { ar: "نقدي", en: "Cash" },
      Wallet: { ar: "المحفظة", en: "Wallet" },
    };
    const entry = map[method];
    if (!entry) return method;
    return isAr ? entry.ar : entry.en;
  };

  // ────────────────────────────────────────────────────────────────
  // Loading State
  // ────────────────────────────────────────────────────────────────
  if (isLoading && !order) {
    return (
      <div
        className={cn(
          "space-y-6 animate-fade-in",
          isAr ? "text-right" : "text-left",
        )}
        dir={isAr ? "rtl" : "ltr"}
      >
        <div className="skeleton h-40 rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="skeleton h-64 rounded-2xl" />
            <div className="skeleton h-48 rounded-2xl" />
          </div>
          <div className="space-y-4">
            <div className="skeleton h-40 rounded-2xl" />
            <div className="skeleton h-32 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  // Error State
  if (error || !order) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800">
        <div className="w-20 h-20 rounded-2xl bg-error-100 dark:bg-error-500/10 flex items-center justify-center mb-5">
          <svg
            className="w-10 h-10 text-error-500"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-surface-500 dark:text-surface-400 mb-2">
          {lang(t.loadError)}
        </h3>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => refetch()}
            className="btn btn-primary btn-sm"
          >
            {lang(t.retry)}
          </button>
          <button
            type="button"
            onClick={() => navigate("/dashboard/orders")}
            className="btn btn-ghost btn-sm"
          >
            {lang(t.back)}
          </button>
        </div>
      </div>
    );
  }

  const status: FrontendOrderStatus = order.status || "pending";
  const sc =
    getStatusConfig(isAr, order.rawStatus)[status] ||
    getStatusConfig(isAr).pending;

  const isStoreDelivery = order.deliveryMode === "StoreDelivery";
  const isPickupFromStore = order.deliveryMode === "PickupFromStore";   // ← NEW
  const isAwaitingCustomerAlt =
    order.rawStatus === "AwaitingCustomerAlternativeDecision";
  const isAwaitingStoreConfirm =
    order.rawStatus === "AwaitingStoreAlternativeConfirmation";
  const isTimedOut = order.rawStatus === "AcceptanceTimeout";

  const primaryAction: { kind: PrimaryActionKind; label: string } | null =
    isAwaitingCustomerAlt
      ? null
      : isAwaitingStoreConfirm
        ? { kind: "accept", label: lang(t.confirmAlternativeAccept) }
        : status === "pending"
          ? { kind: "accept", label: lang(t.acceptOrder) }
          : status === "accepted"
            ? { kind: "start_preparation", label: lang(t.startPreparing) }
            : status === "preparing"
              ? isStoreDelivery
                ? {
                    kind: "start_store_delivery",
                    label: lang(t.startStoreDelivery),
                  }
                : { kind: "mark_ready", label: lang(t.readyForPickup) }
              : status === "ready"
                ? isStoreDelivery
                  ? {
                      kind: "start_store_delivery",
                      label: lang(t.startStoreDelivery),
                    }
                  : isPickupFromStore                                // ← NEW
                    ? { kind: "complete_pickup", label: lang(t.completePickup) }
                    : { kind: "confirm_pickup", label: lang(t.confirmPickup) }
                : status === "picked_up" && isStoreDelivery
                  ? {
                      kind: "complete_store_delivery",
                      label: lang(t.markDelivered),
                    }
                  : null;

  const addr = order.deliveryAddress;
  const matchedCity = addr?.cityId
    ? citiesList.find((c) => c.id === addr.cityId)
    : undefined;
  const resolvedCityName = isAr
    ? addr?.cityNameAr ||
      addr?.cityName ||
      matchedCity?.nameAr ||
      matchedCity?.nameEn
    : addr?.cityNameEn ||
      addr?.cityName ||
      matchedCity?.nameEn ||
      matchedCity?.nameAr;

  const baseAddressText =
    addr?.fullAddress?.trim() ||
    [addr?.street, addr?.district]
      .map((s) => s?.trim())
      .filter(Boolean)
      .join(isAr ? "، " : ", ");

  const addressText = [
    baseAddressText,
    resolvedCityName &&
    !baseAddressText.toLowerCase().includes(resolvedCityName.toLowerCase())
      ? resolvedCityName
      : "",
  ]
    .filter(Boolean)
    .join(isAr ? "، " : ", ");

  const hasAddressCoords =
    addr &&
    Number.isFinite(addr.latitude) &&
    Number.isFinite(addr.longitude) &&
    (addr.latitude !== 0 || addr.longitude !== 0);

  const allItems = order.items ?? [];
  const { replacedIds, replacementIds, oldSubtotal, newSubtotal } =
    classifyOrderItems(allItems, order.subtotal || 0);
  const hasReplacements = replacedIds.size > 0;
  const activeItems = allItems.filter((i) => !replacedIds.has(i.id));
  const priceDiff = newSubtotal - oldSubtotal;

  const canSubmitAlternatives = isAwaitingCustomerAlt;

  const canCancel =
    ["accepted", "preparing"].includes(status) ||
    isAwaitingCustomerAlt ||
    isAwaitingStoreConfirm;

  const canReportDelay =
    ["accepted", "preparing"].includes(status) &&
    !delayReportedFor.has(order.id) &&
    !order.hasDelayBeenReported;

  const delayAlreadyReported = delayReportedFor.has(order.id);
  const canReportDeliveryIssue = status === "picked_up" && isStoreDelivery;

  const isWaitingOnCustomer = isAwaitingCustomerAlt && !isUpdating;

  return (
    <div
      className={cn(
        "space-y-6 animate-fade-in pb-12",
        isAr ? "text-right" : "text-left",
      )}
      dir={isAr ? "rtl" : "ltr"}
    >
      {/* Header Card */}
      <div className="bg-white dark:bg-surface-900 rounded-3xl border border-surface-200 dark:border-surface-800 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => navigate("/dashboard/orders")}
              className="p-2 rounded-xl text-surface-400 hover:text-surface-600 dark:hover:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors flex-shrink-0"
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
            </button>
            <div
              className={cn(
                "w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0",
                sc.className.split(" ")[0],
                sc.className.split(" ")[1],
              )}
            >
              {sc.icon}
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-surface-900 dark:text-white font-mono">
                #{order.orderNumber}
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                {order.hasDelayBeenReported && (
                  <div className="px-2.5 py-1 rounded-full text-xs font-medium bg-info-50 text-info-700 dark:bg-info-500/10 dark:text-info-400 border border-info-200 dark:border-info-500/20">
                    {order.additionalDelayMinutes != null &&
                    order.additionalDelayMinutes > 0
                      ? isAr
                        ? `تأخير +${order.additionalDelayMinutes} د`
                        : `Delayed +${order.additionalDelayMinutes} min`
                      : isAr
                        ? "تأخير مُسجَّل"
                        : "Delay reported"}
                  </div>
                )}

                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border",
                    sc.className,
                  )}
                >
                  <span className={cn("w-1.5 h-1.5 rounded-full", sc.dot)} />
                  {sc.label}
                </span>

                {(order.orderType === "Scheduled" ||
                  Boolean(order.scheduledDeliveryTime)) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-info-50 text-info-700 border border-info-200 dark:bg-info-500/10 dark:text-info-400 dark:border-info-500/20">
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
                        d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
                      />
                    </svg>
                    {lang(t.scheduled)}
                  </span>
                )}

                {/* ── Delivery-mode badge — 3-way ───────────────────── */}
                <span
                  className={cn(
                    "px-2.5 py-1 rounded-full text-xs font-semibold",
                    isStoreDelivery
                      ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                      : isPickupFromStore
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                        : "bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300",
                  )}
                >
                  {isStoreDelivery
                    ? lang(t.storeDelivery)
                    : isPickupFromStore
                      ? lang(t.pickupFromStore)
                      : lang(t.tamamDelivery)}
                </span>

                {/* ── Pickup code — shows for TamamDelivery + Pickup ─ */}
                {order.pickupCode &&
                  (order.deliveryMode === "TamamDelivery" ||
                    order.deliveryMode === "PickupFromStore") && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-mono font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                      {lang(t.pickupCode)}: {order.pickupCode}
                    </span>
                  )}

                <span className="text-xs text-surface-400">
                  {safeGetRelativeTime(order.createdAt)}
                </span>

                {order.paymentMethod && (
                  <>
                    <span className="text-xs text-surface-300">•</span>
                    <span className="text-xs text-surface-500">
                      {getPaymentMethodLabel(order.paymentMethod, isAr)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
            {canSubmitAlternatives && (
              <button
                type="button"
                onClick={() => setShowAlternativesModal(true)}
                disabled={isUpdating}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-amber-500 text-white hover:bg-amber-600 active:scale-[0.98] shadow-sm disabled:opacity-50"
              >
                {lang(t.sendAlternativesBtn)}
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                disabled={isUpdating}
                className={cn(
                  "px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200",
                  "bg-warning-50 text-warning-700 border border-warning-200 hover:bg-warning-100",
                  "dark:bg-warning-500/10 dark:text-warning-400 dark:border-warning-500/20 dark:hover:bg-warning-500/20",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                )}
              >
                {lang(t.cancelOrder)}
              </button>
            )}
            {primaryAction && (
              <button
                type="button"
                onClick={() => executePrimaryAction(primaryAction.kind)}
                disabled={isUpdating}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.98] shadow-sm hover:shadow-md disabled:opacity-50 flex items-center gap-2"
              >
                {isUpdating ? (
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
                  primaryAction.label
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Acceptance Timeout Banner */}
          {isTimedOut && (
            <div className="p-4 rounded-2xl bg-error-50/90 dark:bg-error-500/10 border border-error-200 dark:border-error-500/25 flex items-start gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-error-100 dark:bg-error-500/20 flex items-center justify-center flex-shrink-0 text-error-600 dark:text-error-400">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.8}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-error-800 dark:text-error-300">
                  {lang(t.timeoutNoticeTitle)}
                </h4>
                <p className="text-xs text-error-700/85 dark:text-error-300/80 mt-1">
                  {lang(t.timeoutNoticeDesc)}
                </p>
              </div>
            </div>
          )}

          {/* Awaiting Customer Alternative Decision */}
          {isAwaitingCustomerAlt && (
            <div className="p-4 rounded-2xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 flex items-start justify-between gap-3.5 shadow-sm flex-wrap">
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center flex-shrink-0 text-amber-600 dark:text-amber-400">
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
                    />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-amber-800 dark:text-amber-300">
                    {lang(t.awaitingCustomerAltTitle)}
                  </h4>
                  <p className="text-xs text-amber-700/85 dark:text-amber-300/80 mt-1">
                    {lang(t.awaitingCustomerAltDesc)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAlternativesModal(true)}
                disabled={isUpdating}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700 transition-colors flex-shrink-0 disabled:opacity-50"
              >
                {lang(t.sendAlternativesBtn)}
              </button>
            </div>
          )}

          {/* Awaiting Store Confirmation of Customer's Alternative */}
          {isAwaitingStoreConfirm && (
            <div className="p-4 rounded-2xl bg-info-50/90 dark:bg-info-500/10 border border-info-200 dark:border-info-500/25 flex items-start gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-info-100 dark:bg-info-500/20 flex items-center justify-center flex-shrink-0 text-info-600 dark:text-info-400">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.8}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m4.5 12.75 6 6 9-13.5"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-info-800 dark:text-info-300">
                  {lang(t.awaitingStoreAltTitle)}
                </h4>
                <p className="text-xs text-info-700/85 dark:text-info-300/80 mt-1">
                  {lang(t.awaitingStoreAltDesc)}
                </p>
              </div>
            </div>
          )}

          {/* Scheduled Order Banner */}
          {(order.orderType === "Scheduled" ||
            Boolean(order.scheduledDeliveryTime)) && (
            <div className="p-4 rounded-2xl bg-info-50/90 dark:bg-info-500/10 border border-info-200 dark:border-info-500/25 flex items-start gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-info-100 dark:bg-info-500/20 flex items-center justify-center flex-shrink-0">
                <svg
                  className="w-5 h-5 text-info-600 dark:text-info-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.8}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-info-800 dark:text-info-300">
                    {lang(t.scheduledOrderTitle)}
                  </h4>
                  {order.scheduledDeliveryTime && (
                    <span className="text-xs font-bold text-info-700 dark:text-info-300 bg-white/70 dark:bg-surface-900/50 px-2.5 py-1 rounded-lg border border-info-200/70 dark:border-info-500/20 tabular-nums">
                      {safeFormatDateTime(
                        order.scheduledDeliveryTime,
                        { weekday: "short", month: "short", day: "numeric" },
                        isAr ? "ar-EG" : "en-US",
                      )}{" "}
                      ·{" "}
                      {safeFormatTime(
                        order.scheduledDeliveryTime,
                        isAr ? "ar-EG" : "en-US",
                      )}
                    </span>
                  )}
                </div>
                <p className="text-xs text-info-700/85 dark:text-info-300/80 mt-1">
                  {lang(t.scheduledOrderNotice)}
                </p>
              </div>
            </div>
          )}

          {/* Order Items */}
          <div className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-200 dark:border-surface-800 overflow-hidden shadow-sm">
            <div className="p-5 border-b border-surface-100 dark:border-surface-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-surface-900 dark:text-white">
                {lang(t.products)}
              </h3>
              <span className="text-sm text-surface-500">
                {activeItems.length}{" "}
                {activeItems.length === 1 ? lang(t.item) : lang(t.items)}
              </span>
            </div>
            {allItems.length > 0 ? (
              <div className="divide-y divide-surface-100 dark:divide-surface-800">
                {allItems.map((item, idx) => {
                  const productName = getProductDisplayName(item, isAr);
                  const optionLines = getOptionLines(item.options ?? [], isAr);
                  const isReplaced = replacedIds.has(item.id);
                  const isReplacement =
                    !isReplaced && replacementIds.has(item.id);
                  const itemSubtotal =
                    item.subtotal ?? item.quantity * item.unitPrice;

                  return (
                    <div
                      key={item.id ?? item.productId ?? idx}
                      className={cn(
                        "p-4 transition-colors",
                        isReplaced
                          ? "bg-error-50/40 dark:bg-error-500/5 opacity-80"
                          : "hover:bg-surface-50 dark:hover:bg-surface-800/30",
                      )}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span
                              className={cn(
                                "inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-lg text-xs font-bold",
                                isReplaced
                                  ? "bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400 line-through"
                                  : "bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-400",
                              )}
                            >
                              {item.quantity}x
                            </span>
                            <p
                              className={cn(
                                "text-sm font-medium truncate",
                                isReplaced
                                  ? "line-through decoration-2 decoration-error-500 text-error-600 dark:text-error-400"
                                  : "text-surface-900 dark:text-white",
                              )}
                            >
                              {productName}
                            </p>
                            {isReplaced && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400">
                                {lang(t.replacedBadge)}
                              </span>
                            )}
                            {isReplacement && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400">
                                {lang(t.replacementBadge)}
                              </span>
                            )}
                          </div>
                        </div>
                        <p
                          className={cn(
                            "text-sm font-semibold tabular-nums flex-shrink-0",
                            isReplaced
                              ? "line-through decoration-2 decoration-error-500 text-error-600 dark:text-error-400"
                              : "text-surface-900 dark:text-white",
                          )}
                        >
                          {formatCurrency(itemSubtotal)}
                        </p>
                      </div>

                      {optionLines.length > 0 && (
                        <div
                          className={cn(
                            "mt-2 space-y-1",
                            isAr ? "pr-[44px]" : "pl-[44px]",
                          )}
                        >
                          {optionLines.map((line, optIdx) => (
                            <div
                              key={optIdx}
                              className="flex items-start gap-2 text-xs"
                            >
                              <span className="text-surface-400 dark:text-surface-500 mt-0.5 shrink-0">
                                <svg
                                  className="w-3 h-3"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  strokeWidth={2}
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                  />
                                </svg>
                              </span>
                              <span
                                className={cn(
                                  isReplaced
                                    ? "line-through text-error-500/80 dark:text-error-400/80"
                                    : "text-surface-500 dark:text-surface-400",
                                )}
                              >
                                {line}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {item.specialInstructions && (
                        <p
                          className={cn(
                            "mt-1.5 text-xs italic",
                            isReplaced
                              ? "line-through text-error-500/80"
                              : "text-amber-600 dark:text-amber-400",
                            isAr ? "pr-[44px]" : "pl-[44px]",
                          )}
                        >
                          {item.specialInstructions}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center min-h-[200px]">
                <svg
                  className="w-12 h-12 text-surface-300 dark:text-surface-600 mb-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007Z"
                  />
                </svg>
                <p className="text-sm text-surface-500 dark:text-surface-400">
                  {lang(t.noItems)}
                </p>
              </div>
            )}
          </div>

          {/* Order Summary */}
          <div className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-200 dark:border-surface-800 p-6 shadow-sm">
            <h3 className="text-base font-semibold text-surface-900 dark:text-white mb-5 pb-3 border-b border-surface-100 dark:border-surface-800">
              {lang(t.orderSummary)}
            </h3>
            <div className="space-y-3">
              {hasReplacements ? (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-500">
                      {lang(t.oldSubtotal)}
                    </span>
                    <span className="font-medium line-through decoration-error-500 text-error-600 dark:text-error-400 tabular-nums">
                      {formatCurrency(oldSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-500">
                      {lang(t.newSubtotal)}
                    </span>
                    <span className="font-semibold text-surface-900 dark:text-white tabular-nums">
                      {formatCurrency(newSubtotal)}
                    </span>
                  </div>
                  {Math.abs(priceDiff) > 0.01 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-surface-500">
                        {lang(t.priceDifference)}
                      </span>
                      <span
                        className={cn(
                          "font-semibold tabular-nums",
                          priceDiff > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-success-600 dark:text-success-400",
                        )}
                      >
                        {priceDiff > 0 ? "+" : ""}
                        {formatCurrency(priceDiff)}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex justify-between text-sm">
                  <span className="text-surface-500">{lang(t.subtotal)}</span>
                  <span className="font-medium text-surface-700 dark:text-surface-300 tabular-nums">
                    {formatCurrency(newSubtotal)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-sm">
                <span className="text-surface-500">{lang(t.deliveryFee)}</span>
                <span className="font-medium text-surface-700 dark:text-surface-300 tabular-nums">
                  {formatCurrency(order.deliveryFee || 0)}
                </span>
              </div>

              {(order.discount ?? 0) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-success-600">{lang(t.discount)}</span>
                  <span className="font-medium text-success-600 tabular-nums">
                    -{formatCurrency(order.discount || 0)}
                  </span>
                </div>
              )}

              <div className="flex justify-between pt-3 border-t border-surface-100 dark:border-surface-800">
                <span className="font-semibold text-surface-900 dark:text-white">
                  {lang(t.total)}
                </span>
                <span className="text-lg font-bold text-surface-900 dark:text-white tabular-nums">
                  {formatCurrency(order.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Special instructions / Rejection reason */}
          {(order.specialInstructions || order.rejectionReason) && (
            <div className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-200 dark:border-surface-800 p-6 shadow-sm space-y-4">
              {order.specialInstructions && (
                <div>
                  <h4 className="text-xs font-semibold text-surface-500 uppercase mb-1">
                    {lang(t.notes)}
                  </h4>
                  <p className="text-sm text-surface-700 dark:text-surface-300">
                    {order.specialInstructions}
                  </p>
                </div>
              )}
              {order.rejectionReason && (
                <div>
                  <h4 className="text-xs font-semibold text-error-600 uppercase mb-1">
                    {lang(t.rejectionReasonDisplay)}
                  </h4>
                  <p className="text-sm text-error-700 dark:text-error-400">
                    {order.rejectionReason}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Customer & Delivery Address Info */}
          <div className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-200 dark:border-surface-800 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-semibold text-surface-900 dark:text-white pb-3 border-b border-surface-100 dark:border-surface-800">
              {lang(t.customer)}
            </h3>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary-100 dark:bg-primary-500/10 flex items-center justify-center flex-shrink-0">
                <span className="text-lg font-bold text-primary-600 dark:text-primary-400">
                  {(order.customerName || "?")[0]}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-surface-900 dark:text-white truncate">
                  {order.customerName || "—"}
                </p>
                {order.customerPhone && (
                  <a
                    href={`tel:${order.customerPhone}`}
                    className="text-sm text-primary-600 dark:text-primary-400 hover:underline inline-block mt-0.5 font-mono"
                    dir="ltr"
                  >
                    {order.customerPhone}
                  </a>
                )}
              </div>
            </div>

            {(addressText || hasAddressCoords) && (
              <div className="pt-3 border-t border-surface-100 dark:border-surface-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-surface-500 flex items-center gap-1.5">
                    <svg
                      className="w-3.5 h-3.5 text-primary-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"
                      />
                    </svg>
                    {lang(t.deliveryAddress)}
                    {addr?.label?.trim() ? ` (${addr.label.trim()})` : ""}
                  </p>
                  {hasAddressCoords && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${addr!.latitude},${addr!.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline flex-shrink-0"
                    >
                      {lang(t.openInMaps)}
                    </a>
                  )}
                </div>

                {addressText && (
                  <p className="text-sm font-medium text-surface-800 dark:text-surface-200 leading-relaxed">
                    {addressText}
                  </p>
                )}

                {(addr?.buildingNumber ||
                  addr?.floor ||
                  addr?.apartmentNumber) && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {addr.buildingNumber && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-300">
                        {lang(t.building)}: {addr.buildingNumber}
                      </span>
                    )}
                    {addr.floor && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-300">
                        {lang(t.floor)}: {addr.floor}
                      </span>
                    )}
                    {addr.apartmentNumber && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-300">
                        {lang(t.apartment)}: {addr.apartmentNumber}
                      </span>
                    )}
                  </div>
                )}

                {addr?.additionalInstructions && (
                  <p className="text-xs text-surface-500 dark:text-surface-400 bg-surface-50 dark:bg-surface-800/50 p-2 rounded-lg">
                    {addr.additionalInstructions}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Driver Info */}
          {(order.driver ||
            order.storeDriverName ||
            order.storeDriverPhone) && (
            <div className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-200 dark:border-surface-800 p-6 shadow-sm">
              <h3 className="text-base font-semibold text-surface-900 dark:text-white mb-4 pb-3 border-b border-surface-100 dark:border-surface-800">
                {lang(t.driverInfo)}
              </h3>
              <p className="font-semibold text-surface-900 dark:text-white text-sm">
                {order.driver?.fullName || order.storeDriverName || "—"}
              </p>
              {(order.driver?.phoneNumber || order.storeDriverPhone) && (
                <p className="text-sm text-surface-500 mt-0.5" dir="ltr">
                  {order.driver?.phoneNumber || order.storeDriverPhone}
                </p>
              )}
            </div>
          )}

          {/* Scheduled Delivery */}
          {order.scheduledDeliveryTime && (
            <div className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-200 dark:border-surface-800 p-6 shadow-sm">
              <h3 className="text-base font-semibold text-surface-900 dark:text-white mb-5 pb-3 border-b border-surface-100 dark:border-surface-800">
                {lang(t.scheduledDelivery)}
              </h3>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-info-100 dark:bg-info-500/10 flex items-center justify-center">
                  <svg
                    className="w-6 h-6 text-info-600 dark:text-info-400"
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
                  <p className="text-lg font-bold text-surface-900 dark:text-white tabular-nums">
                    {safeFormatTime(
                      order.scheduledDeliveryTime,
                      isAr ? "ar-EG" : "en-US",
                    )}
                  </p>
                  <p className="text-xs text-surface-500">
                    {safeFormatDateTime(
                      order.scheduledDeliveryTime,
                      { weekday: "long", month: "short", day: "numeric" },
                      isAr ? "ar-EG" : "en-US",
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-200 dark:border-surface-800 p-6 shadow-sm">
            <h3 className="text-base font-semibold text-surface-900 dark:text-white mb-5 pb-3 border-b border-surface-100 dark:border-surface-800">
              {lang(t.actions)}
            </h3>
            <div className="space-y-2">
              {primaryAction && (
                <button
                  type="button"
                  onClick={() => executePrimaryAction(primaryAction.kind)}
                  disabled={isUpdating}
                  className="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.98] shadow-sm disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  {primaryAction.label}
                </button>
              )}
              {canSubmitAlternatives && (
                <button
                  type="button"
                  onClick={() => setShowAlternativesModal(true)}
                  disabled={isUpdating}
                  className="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-amber-500 text-white hover:bg-amber-600 active:scale-[0.98] shadow-sm disabled:opacity-50 transition-all"
                >
                  {lang(t.sendAlternativesBtn)}
                </button>
              )}
              {canReportDelay && (
                <button
                  type="button"
                  onClick={() => setShowDelayModal(true)}
                  disabled={isUpdating}
                  className="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-info-50 text-info-700 border border-info-200 hover:bg-info-100 dark:bg-info-500/10 dark:text-info-400 dark:border-info-500/20 disabled:opacity-50 transition-all"
                >
                  {lang(t.reportDelay)}
                </button>
              )}

              {delayAlreadyReported &&
                ["accepted", "preparing"].includes(status) && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-50 dark:bg-surface-800/50 border border-surface-200 dark:border-surface-700">
                    <svg
                      className="w-4 h-4 text-surface-400 flex-shrink-0 mt-0.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
                      />
                    </svg>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-surface-600 dark:text-surface-400">
                        {lang(t.delayAlreadyReported)}
                      </p>
                      <p className="text-[11px] text-surface-400 dark:text-surface-500 mt-0.5">
                        {lang(t.delayAlreadyReportedHint)}
                      </p>
                    </div>
                  </div>
                )}
              {canReportDeliveryIssue && (
                <button
                  type="button"
                  onClick={() => setShowIssueModal(true)}
                  disabled={isUpdating}
                  className="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-error-50 text-error-700 border border-error-200 hover:bg-error-100 dark:bg-error-500/10 dark:text-error-400 dark:border-error-500/20 disabled:opacity-50 transition-all"
                >
                  {lang(t.reportDeliveryIssue)}
                </button>
              )}
              {canCancel && (
                <button
                  type="button"
                  onClick={() => setShowCancelModal(true)}
                  disabled={isUpdating}
                  className="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-warning-50 text-warning-700 border border-warning-200 hover:bg-warning-100 dark:bg-warning-500/10 dark:text-warning-400 dark:border-warning-500/20 disabled:opacity-50 transition-all"
                >
                  {lang(t.cancelOrder)}
                </button>
              )}

              {isWaitingOnCustomer && !canCancel && (
                <div className="flex items-center justify-center gap-2 p-3 rounded-xl bg-amber-50/60 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20 text-xs text-amber-700 dark:text-amber-300">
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
                      d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                    />
                  </svg>
                  {lang(t.waitingForCustomer)}
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate("/dashboard/orders")}
                className="w-full px-4 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-200 dark:hover:bg-surface-700 active:scale-[0.98] transition-all"
              >
                {lang(t.back)}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Standalone Submit Alternatives Modal */}
      {showAlternativesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto"
          onClick={() => !isUpdating && setShowAlternativesModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white dark:bg-surface-900 w-full max-w-lg rounded-2xl border border-surface-200 dark:border-surface-800 shadow-2xl my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-surface-200 dark:border-surface-800 flex items-center justify-between">
              <h3 className="text-lg font-bold text-surface-900 dark:text-white">
                {lang(t.alternativesModalTitle)}
              </h3>
              <button
                type="button"
                onClick={() => setShowAlternativesModal(false)}
                className="p-2 rounded-xl text-surface-400 hover:text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800"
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
                    d="M6 18 18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {activeItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-surface-50 dark:bg-surface-800/50 border border-surface-200 dark:border-surface-700 space-y-2"
                  >
                    <p className="text-xs font-semibold text-surface-700 dark:text-surface-300">
                      {lang(t.originalItem)}:{" "}
                      {getProductDisplayName(item, isAr)} ({item.quantity}x)
                    </p>
                    <div className="flex gap-2">
                      <select
                        value={standaloneAltMap[item.id] || ""}
                        onChange={(e) =>
                          setStandaloneAltMap((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        className="flex-1 rounded-lg py-2 px-3 bg-white dark:bg-surface-900 text-surface-900 dark:text-white border border-surface-200 dark:border-surface-700 text-xs"
                      >
                        <option value="">{lang(t.selectProduct)}</option>
                        {availableProducts
                          .filter((p) => p.id !== item.productId)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {isAr
                                ? p.nameAr || p.nameEn
                                : p.nameEn || p.nameAr}{" "}
                              ({formatCurrency(p.effectivePrice ?? p.price)})
                            </option>
                          ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={standaloneAltQtyMap[item.id] ?? item.quantity}
                        onChange={(e) =>
                          setStandaloneAltQtyMap((prev) => ({
                            ...prev,
                            [item.id]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        aria-label={lang(t.altQuantityLabel)}
                        className="w-20 rounded-lg py-2 px-2.5 bg-white dark:bg-surface-900 text-surface-900 dark:text-white border border-surface-200 dark:border-surface-700 text-xs text-center"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <textarea
                value={standaloneAltNotes}
                onChange={(e) => setStandaloneAltNotes(e.target.value)}
                placeholder={lang(t.altNotesLabel)}
                rows={2}
                className="w-full rounded-xl py-2.5 px-4 bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white placeholder:text-surface-400 border-2 border-transparent focus:outline-none focus:border-primary-500/50 text-sm resize-none"
              />

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowAlternativesModal(false)}
                  disabled={isUpdating}
                  className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-200"
                >
                  {lang(t.cancel)}
                </button>
                <button
                  type="button"
                  onClick={handleSubmitStandaloneAlternatives}
                  disabled={isUpdating}
                  className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-amber-600 text-white hover:bg-amber-700 active:scale-[0.98] shadow-sm disabled:opacity-50"
                >
                  {lang(t.submit)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Order Modal */}
      {showCancelModal && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-20 sm:pt-24 bg-black/50 backdrop-blur-sm animate-fade-in overflow-y-auto"
          onClick={() => !isUpdating && setShowCancelModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md rounded-2xl overflow-hidden animate-fade-in-scale mb-8 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-surface-200 dark:border-surface-800 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-surface-900 dark:text-white">
                  {lang(t.confirmCancel)}
                </h3>
                <p className="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
                  {isAr
                    ? "سيتم إلغاء الطلب وتعويض العميل"
                    : "Order will be cancelled and customer compensated"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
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
                    d="M6 18 18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-xl bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/20">
                <div className="w-10 h-10 rounded-xl bg-warning-100 dark:bg-warning-500/20 flex items-center justify-center flex-shrink-0">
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
                      d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
                    />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-warning-700 dark:text-warning-400 mb-1">
                    {lang(t.cancelWarningTitle)}
                  </p>
                  <p className="text-sm text-warning-600 dark:text-warning-300 leading-relaxed">
                    {lang(t.cancelWarning)}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                  {lang(t.cancelReasonLabel)}{" "}
                  <span className="text-error-500">*</span>
                </label>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder={lang(t.cancelReasonPlaceholder)}
                  rows={3}
                  dir={isAr ? "rtl" : "ltr"}
                  className="w-full px-4 py-3 rounded-xl text-sm bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white placeholder:text-surface-400 border-2 border-transparent focus:outline-none focus:border-warning-500/50 resize-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelModal(false);
                    setCancelReason("");
                  }}
                  disabled={isUpdating}
                  className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-200 dark:hover:bg-surface-700 disabled:opacity-50"
                >
                  {lang(t.cancel)}
                </button>
                <button
                  type="button"
                  onClick={handleCancelOrder}
                  disabled={isUpdating || !cancelReason.trim()}
                  className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-warning-600 text-white hover:bg-warning-700 active:scale-[0.98] shadow-sm disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {lang(t.confirmCancel)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Store Own Delivery Dispatch Modal */}
      {showDispatchModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
          onClick={() => !isUpdating && setShowDispatchModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white dark:bg-surface-900 w-full max-w-md rounded-2xl border border-surface-200 dark:border-surface-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-surface-200 dark:border-surface-800 flex items-center justify-between">
              <h3 className="text-lg font-bold text-surface-900 dark:text-white">
                {lang(t.startStoreDelivery)}
              </h3>
              <button
                type="button"
                onClick={() => setShowDispatchModal(false)}
                className="p-2 rounded-xl text-surface-400 hover:text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800"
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
                    d="M6 18 18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                  {lang(t.driverName)}
                </label>
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full rounded-xl py-2.5 px-4 bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white text-sm border-2 border-transparent focus:outline-none focus:border-primary-500/50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                  {lang(t.driverPhone)}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  className="w-full rounded-xl py-2.5 px-4 bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white text-sm border-2 border-transparent focus:outline-none focus:border-primary-500/50"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDispatchModal(false)}
                  disabled={isUpdating}
                  className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-200"
                >
                  {lang(t.cancel)}
                </button>
                <button
                  type="button"
                  onClick={handleDispatchStoreDelivery}
                  disabled={isUpdating}
                  className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.98] shadow-sm disabled:opacity-50"
                >
                  {lang(t.dispatchNow)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Report Preparation Delay Modal */}
      {showDelayModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
          onClick={() => !isUpdating && setShowDelayModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white dark:bg-surface-900 w-full max-w-md rounded-2xl border border-surface-200 dark:border-surface-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-surface-900 dark:text-white">
              {lang(t.reportDelay)}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-surface-600 dark:text-surface-400 mb-1.5">
                {lang(t.delayMinutes)}
              </label>
              <input
                type="number"
                min="1"
                value={delayMinutes}
                onChange={(e) =>
                  setDelayMinutes(Math.max(1, Number(e.target.value)))
                }
                className="w-full rounded-xl py-2.5 px-4 bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white text-sm border-2 border-transparent focus:outline-none focus:border-primary-500/50"
              />
            </div>
            <textarea
              value={delayReason}
              onChange={(e) => setDelayReason(e.target.value)}
              placeholder={lang(t.delayReason)}
              rows={3}
              className="w-full rounded-xl py-3 px-4 bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white text-sm border-2 border-transparent focus:outline-none focus:border-primary-500/50 resize-none"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowDelayModal(false)}
                disabled={isUpdating}
                className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300"
              >
                {lang(t.cancel)}
              </button>
              <button
                type="button"
                onClick={handleReportDelay}
                disabled={isUpdating}
                className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-info-600 text-white hover:bg-info-700 disabled:opacity-50"
              >
                {lang(t.submit)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Delivery Issue Modal */}
      {showIssueModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in"
          onClick={() => !isUpdating && setShowIssueModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white dark:bg-surface-900 w-full max-w-md rounded-2xl border border-surface-200 dark:border-surface-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-surface-900 dark:text-white">
              {lang(t.reportDeliveryIssue)}
            </h3>
            <textarea
              value={issueReason}
              onChange={(e) => setIssueReason(e.target.value)}
              placeholder={lang(t.issueReason)}
              rows={3}
              className="w-full rounded-xl py-3 px-4 bg-surface-100 dark:bg-surface-800 text-surface-900 dark:text-white text-sm border-2 border-transparent focus:outline-none focus:border-primary-500/50 resize-none"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowIssueModal(false)}
                disabled={isUpdating}
                className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300"
              >
                {lang(t.cancel)}
              </button>
              <button
                type="button"
                onClick={handleReportDeliveryIssue}
                disabled={isUpdating}
                className="flex-1 px-4 py-3 rounded-xl text-sm font-semibold bg-error-600 text-white hover:bg-error-700 disabled:opacity-50"
              >
                {lang(t.submit)}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderDetailsPage;