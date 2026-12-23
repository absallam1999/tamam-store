import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/shared/hooks/useLanguage";
import { useToast } from "@shared/components/Toaster";
import { cn } from "@shared/utils/cn";
import { formatCurrency } from "@shared/utils/formatters";
import {
  useStoreOrder,
  useAcceptOrder,
  useRejectOrder,
  type NormalizedOrder,
} from "@shared/hooks/useStoreOrders";
import { useStoreProducts } from "@shared/hooks/useStoreProducts";
import type {
  PaymentMethod,
  RejectStoreOrderDto,
  StoreOrderItemDto,
  StoreOrderItemOptionDto,
  StoreRejectionReason,
  SubmitAlternativeItemDto,
} from "@shared/types";

type RawOption = string | StoreOrderItemOptionDto;
type OrderItemWithNote = StoreOrderItemDto & {
  specialInstructions?: string | null;
};

const STORE_ACTIONABLE_RAW_STATUSES = new Set([
  "PendingAcceptance",
  "AwaitingStoreAlternativeConfirmation",
  "Pending",
  "Placed",
]);

// ============================================================
// Translations
// ============================================================

const t = {
  newOrder: { ar: "طلب جديد!", en: "New Order!" },
  newOrders: { ar: "طلبات جديدة!", en: "New Orders!" },
  items: { ar: "المنتجات", en: "Items" },
  total: { ar: "الإجمالي", en: "Total" },
  accept: { ar: "قبول", en: "Accept" },
  confirmAltAccept: { ar: "تأكيد وقبول", en: "Confirm & Accept" },
  reject: { ar: "رفض", en: "Reject" },
  confirmReject: { ar: "تأكيد الرفض", en: "Confirm Reject" },
  accepting: { ar: "جاري القبول...", en: "Accepting..." },
  rejecting: { ar: "جاري الرفض...", en: "Rejecting..." },
  orderAccepted: { ar: "تم قبول الطلب", en: "Order accepted" },
  orderRejected: { ar: "تم رفض الطلب", en: "Order rejected" },
  rejectReasonType: { ar: "سبب الرفض", en: "Rejection Reason" },
  rejectReason: {
    ar: "تفاصيل إضافية (اختياري)",
    en: "Additional details (optional)",
  },
  suggestAlternatives: {
    ar: "السماح باقتراح منتجات بديلة للعميل",
    en: "Suggest alternative items to customer",
  },
  suggestAlternativesHint: {
    ar: "سيتم إرسال البدائل للعميل ويظهر الطلب مجدداً عند اختياره",
    en: "Customer will choose a replacement and the order will reappear for confirmation",
  },
  originalItem: { ar: "المنتج الأصلي", en: "Original" },
  selectProduct: { ar: "اختر منتجاً بديلاً", en: "Select alternative product" },
  awaitingStoreAltTitle: {
    ar: "العميل اختار بديلاً — بانتظار تأكيدك",
    en: "Customer Chose an Alternative — Confirm Order",
  },
  awaitingStoreAltDesc: {
    ar: "راجع المنتجات المحدّثة ثم اضغط تأكيد وقبول أو رفض.",
    en: "Review the updated items, then confirm & accept or reject.",
  },
  replacedBadge: { ar: "مُستبدل", en: "Replaced" },
  replacementBadge: { ar: "بديل مقبول", en: "Replacement" },
  of: { ar: "من", en: "of" },
  free: { ar: "مجاناً", en: "Free" },
  scheduledOrder: { ar: "طلب مجدول", en: "Scheduled" },
  scheduledDelivery: { ar: "موعد التوصيل المجدول", en: "Scheduled Delivery" },
  scheduledOrderHint: {
    ar: "هذا الطلب مجدول لموعد لاحق — يُرجى التحضير حسب الوقت المحدد.",
    en: "This order is scheduled for later — please prepare it for the requested time.",
  },
  moreItems: { ar: "منتجات إضافية", en: "more items" },
  pending: { ar: "قيد الانتظار", en: "Pending" },
  tamamDelivery: { ar: "توصيل تمام", en: "Tamam Delivery" },
  storeDelivery: { ar: "توصيل المتجر", en: "Store Delivery" },
  pickupFromStore: { ar: "استلام من المتجر", en: "Pickup from Store" },
  respondBefore: { ar: "الرد قبل", en: "Respond before" },
  standard: { ar: "عادي", en: "Standard" },
  cancel: { ar: "تراجع", en: "Back" },
};

const REJECTION_REASONS: Array<{
  value: StoreRejectionReason;
  ar: string;
  en: string;
}> = [
  {
    value: "ProductUnavailable",
    ar: "المنتج غير متوفر",
    en: "Product Unavailable",
  },
  {
    value: "RequestedQuantityUnavailable",
    ar: "الكمية المطلوبة غير متوفرة",
    en: "Requested Quantity Unavailable",
  },
  {
    value: "StoreTemporarilyBusy",
    ar: "المتجر مشغول حالياً",
    en: "Store Temporarily Busy",
  },
  {
    value: "CannotPrepareInTime",
    ar: "لا يمكن التحضير في الوقت المطلوب",
    en: "Cannot Prepare in Time",
  },
  {
    value: "StoreClosingSoon",
    ar: "المتجر سيغلق قريباً",
    en: "Store Closing Soon",
  },
  {
    value: "StoreTemporarilyUnavailable",
    ar: "المتجر غير متاح مؤقتاً",
    en: "Store Temporarily Unavailable",
  },
  { value: "TechnicalIssue", ar: "مشكلة تقنية", en: "Technical Issue" },
  { value: "Other", ar: "سبب آخر", en: "Other" },
];

// ============================================================
// Localization helpers
// ============================================================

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

const getOptionDisplay = (raw: RawOption[], isAr: boolean): string => {
  if (!raw || raw.length === 0) return "";

  return raw
    .map((o) => {
      if (typeof o === "string") return o.trim();

      const optionName = pickName(
        o.optionNameAr,
        o.optionNameEn,
        o.optionName,
        isAr,
      );
      const valueName = pickName(
        o.valueNameAr,
        o.valueNameEn,
        o.valueName,
        isAr,
      );

      if (optionName && valueName) return `${optionName}: ${valueName}`;
      return valueName || optionName;
    })
    .filter(Boolean)
    .join(" | ");
};

const getVariationKey = (raw: RawOption[], note?: string): string => {
  const optionsKey =
    !raw || raw.length === 0
      ? "__no_options__"
      : raw
          .map((o) => {
            if (typeof o === "string") return `s:${o.trim()}`;
            if (o.productOptionValueId) return `id:${o.productOptionValueId}`;

            const enKey =
              (o.optionNameEn ?? o.optionName ?? "").trim() +
              "|" +
              (o.valueNameEn ?? o.valueName ?? "").trim();
            const arKey =
              (o.optionNameAr ?? "").trim() +
              "|" +
              (o.valueNameAr ?? "").trim();

            const chosen = enKey === "|" ? arKey : enKey;
            return `n:${chosen}`;
          })
          .sort()
          .join("§");

  const normalizedNote = note?.trim() ?? "";
  return `${optionsKey}@@${normalizedNote}`;
};

const safeFormatScheduled = (
  dateStr: string | undefined | null,
  isAr: boolean,
): { time: string; date: string } | null => {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    const locale = isAr ? "ar-EG" : "en-US";
    return {
      time: d.toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
      }),
      date: d.toLocaleDateString(locale, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    };
  } catch {
    return null;
  }
};

const getPaymentMethodLabel = (
  paymentMethod: PaymentMethod | string | undefined,
  isAr: boolean,
): string => {
  switch (paymentMethod) {
    case "Cash":
      return isAr ? "نقداً" : "Cash";
    case "Wallet":
      return isAr ? "المحفظة" : "Wallet";
    default:
      return isAr ? "غير محدد" : "N/A";
  }
};

// ============================================================
// Notification Audio Hook
// ============================================================

const useNotificationAudio = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loopIntervalRef = useRef<number | null>(null);
  const isMutedRef = useRef(false);
  const pendingUnlockRef = useRef<(() => void) | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  const clearPendingUnlock = useCallback(() => {
    if (pendingUnlockRef.current) {
      window.removeEventListener("click", pendingUnlockRef.current);
      window.removeEventListener("touchstart", pendingUnlockRef.current);
      window.removeEventListener("keydown", pendingUnlockRef.current);
      pendingUnlockRef.current = null;
    }
  }, []);

  const stopLoop = useCallback(() => {
    if (loopIntervalRef.current !== null) {
      window.clearInterval(loopIntervalRef.current);
      loopIntervalRef.current = null;
    }

    const audio = audioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        /* ignore */
      }
    }

    clearPendingUnlock();
  }, [clearPendingUnlock]);

  useEffect(() => {
    const audio = new Audio("/audio/notification.mp3");
    audio.preload = "auto";
    audio.loop = true;
    audio.volume = 0.7;
    audioRef.current = audio;

    const muted = localStorage.getItem("notification-muted") === "true";
    isMutedRef.current = muted;
    setIsMuted(muted);

    return () => {
      stopLoop();
      audio.pause();
      audio.src = "";
      audioRef.current = null;
    };
  }, [stopLoop]);

  useEffect(() => clearPendingUnlock, [clearPendingUnlock]);

  const startLoop = useCallback(() => {
    if (isMutedRef.current) return;
    const audio = audioRef.current;
    if (!audio) return;

    const tryPlay = () => {
      audio.play().catch((err: unknown) => {
        const name =
          err && typeof err === "object" && "name" in err
            ? (err as { name?: string }).name
            : undefined;

        if (name === "NotAllowedError" || name === "AbortError") {
          clearPendingUnlock();
          const onGesture = () => {
            try {
              audio.play().catch(() => {});
            } catch {
              /* ignore */
            }
            clearPendingUnlock();
          };
          pendingUnlockRef.current = onGesture;
          window.addEventListener("click", onGesture, { once: true });
          window.addEventListener("touchstart", onGesture, { once: true });
          window.addEventListener("keydown", onGesture, { once: true });
        }
      });
    };

    try {
      audio.currentTime = 0;
      audio.volume = 0.7;
      audio.loop = true;
      tryPlay();

      if (loopIntervalRef.current !== null) {
        window.clearInterval(loopIntervalRef.current);
      }
      loopIntervalRef.current = window.setInterval(() => {
        if (isMutedRef.current) return;
        if (audio.paused) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
      }, 1500);
    } catch {
      /* ignore */
    }
  }, [clearPendingUnlock]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      localStorage.setItem("notification-muted", String(next));

      if (next) {
        stopLoop();
      } else {
        startLoop();
      }
      return next;
    });
  }, [startLoop, stopLoop]);

  return { startLoop, stopLoop, toggleMute, isMuted };
};

// ============================================================
// Grouping
// ============================================================

interface GroupedOrderItem {
  productId: string;
  productNameAr?: string;
  productNameEn?: string;
  productName: string;
  totalPrice: number;
  totalQuantity: number;
  isReplaced: boolean;
  isReplacement: boolean;
  variations: {
    quantity: number;
    subtotal: number;
    optionsRaw: RawOption[];
    specialInstructions?: string;
  }[];
}

const groupOrderItems = (items: OrderItemWithNote[]): GroupedOrderItem[] => {
  const grouped: Record<string, GroupedOrderItem> = {};

  items.forEach((item) => {
    const isReplaced = item.status === "Replaced";
    const isReplacement = !isReplaced && Boolean(item.replacedFromItemId);
    const nameAr = item.productNameAr;
    const nameEn = item.productNameEn;
    const baseName = item.productName || "";
    const stateTag = isReplaced ? "__replaced" : "__active";
    const key = `${item.productId || baseName || item.id}${stateTag}`;

    if (!grouped[key]) {
      grouped[key] = {
        productId: item.productId,
        productNameAr: nameAr,
        productNameEn: nameEn,
        productName: baseName,
        totalPrice: 0,
        totalQuantity: 0,
        isReplaced,
        isReplacement,
        variations: [],
      };
    }

    const rawOptions = (item.options ?? []).filter(
      (o): o is RawOption => o !== null && o !== undefined && o !== "",
    );
    const note = item.specialInstructions?.trim() || undefined;
    const quantity = Number(item.quantity) || 1;
    const lineSubtotal =
      typeof item.subtotal === "number" && item.subtotal > 0
        ? item.subtotal
        : (Number(item.unitPrice) || 0) * quantity;

    grouped[key].totalQuantity += quantity;
    grouped[key].totalPrice += lineSubtotal;

    const vKey = getVariationKey(rawOptions, note);
    const existing = grouped[key].variations.find(
      (v) => getVariationKey(v.optionsRaw, v.specialInstructions) === vKey,
    );

    if (existing) {
      existing.quantity += quantity;
      existing.subtotal += lineSubtotal;
    } else {
      grouped[key].variations.push({
        quantity,
        subtotal: lineSubtotal,
        optionsRaw: rawOptions,
        specialInstructions: note,
      });
    }
  });

  return Object.values(grouped);
};

// ============================================================
// Product Special Instructions Pill
// ============================================================

const ItemNoteBadge: React.FC<{ note: string }> = ({ note }) => (
  <div className="mt-1 flex items-start gap-1.5 px-2 py-1 rounded-md bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 text-[11px] text-amber-800 dark:text-amber-300">
    <svg
      className="w-3.5 h-3.5 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.8}
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 0 1 .865-.501 48.172 48.172 0 0 0 3.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z"
      />
    </svg>
    <span dir="auto" className="min-w-0 flex-1 break-words leading-snug">
      {note}
    </span>
  </div>
);

// ============================================================
// Main Component
// ============================================================

interface NewOrderModalProps {
  orders: NormalizedOrder[];
  onClose: () => void;
  onOrderProcessed?: (orderId: string) => void;
}

export const NewOrderModal: React.FC<NewOrderModalProps> = ({
  orders,
  onClose,
  onOrderProcessed,
}) => {
  const { currentLanguage } = useLanguage();
  const toast = useToast();
  const isAr = currentLanguage === "ar";
  const lang = (obj: { ar: string; en: string }) => (isAr ? obj.ar : obj.en);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectReasonType, setRejectReasonType] =
    useState<StoreRejectionReason>("ProductUnavailable");
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [suggestAlternatives, setSuggestAlternatives] = useState(false);
  const [altMap, setAltMap] = useState<Record<string, string>>({});
  const [altQtyMap, setAltQtyMap] = useState<Record<string, number>>({});

  // Track processed by `${orderId}:${rawStatus}` so an order reappears if
  // the customer later selects an alternative (`AwaitingStoreAlternativeConfirmation`).
  const [processedKeys, setProcessedKeys] = useState<Set<string>>(new Set());

  const acceptOrder = useAcceptOrder();
  const rejectOrder = useRejectOrder();
  const { startLoop, stopLoop, toggleMute, isMuted } = useNotificationAudio();

  const { data: productsPage } = useStoreProducts({
    isAvailable: true,
    pageIndex: 1,
    pageSize: 100,
    enabled: showRejectInput && suggestAlternatives,
  });
  const availableProducts = productsPage?.items ?? [];

  const sortedOrders = useMemo(() => {
    return [...orders].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }, [orders]);

  // Only show orders currently requiring store action (never AwaitingCustomerAlternativeDecision)
  const activeOrders = useMemo(
    () =>
      sortedOrders.filter((o) => {
        const raw = o.rawStatus || "PendingAcceptance";
        if (!STORE_ACTIONABLE_RAW_STATUSES.has(raw)) return false;
        return !processedKeys.has(`${o.id}:${raw}`);
      }),
    [sortedOrders, processedKeys],
  );

  const safeIndex = Math.min(
    currentIndex,
    Math.max(0, activeOrders.length - 1),
  );
  const currentOrder = activeOrders[safeIndex];
  const currentOrderId = currentOrder?.id || "";
  const hasMultiple = activeOrders.length > 1;
  const isLastOrder = safeIndex >= activeOrders.length - 1;

  // Only fetch detail if the list item didn't already carry items
  const needsDetailFetch =
    Boolean(currentOrderId) &&
    (!currentOrder?.items || currentOrder.items.length === 0);
  const { data: fullOrderDetails } = useStoreOrder(
    needsDetailFetch ? currentOrderId : undefined,
  );
  const displayOrder = (fullOrderDetails || currentOrder) as
    | NormalizedOrder
    | undefined;

  const isAwaitingStoreConfirm =
    displayOrder?.rawStatus === "AwaitingStoreAlternativeConfirmation";

  const groupedItems = useMemo(() => {
    if (!displayOrder?.items) return [];
    return groupOrderItems(displayOrder.items as OrderItemWithNote[]);
  }, [displayOrder]);

  const resetRejectDraft = useCallback(() => {
    setShowRejectInput(false);
    setRejectReason("");
    setSuggestAlternatives(false);
    setAltMap({});
    setAltQtyMap({});
  }, []);

  // Manage audio & body scroll strictly from activeOrders.length
  useEffect(() => {
    if (activeOrders.length > 0) {
      document.body.style.overflow = "hidden";
      startLoop();
    } else {
      stopLoop();
      document.body.style.overflow = "";
    }

    return () => {
      stopLoop();
      document.body.style.overflow = "";
    };
  }, [activeOrders.length, startLoop, stopLoop]);

  // If orders prop only contained non-actionable orders (e.g. AwaitingCustomerAlternativeDecision), close immediately
  useEffect(() => {
    if (orders.length > 0 && activeOrders.length === 0) {
      onClose();
    }
  }, [orders.length, activeOrders.length, onClose]);

  const handleNextClick = useCallback(() => {
    resetRejectDraft();
    if (safeIndex < activeOrders.length - 1) {
      setCurrentIndex(safeIndex + 1);
    }
  }, [safeIndex, activeOrders.length, resetRejectDraft]);

  const markCurrentProcessed = useCallback(
    (order: NormalizedOrder) => {
      const key = `${order.id}:${order.rawStatus || "PendingAcceptance"}`;
      resetRejectDraft();
      setProcessedKeys((prev) => new Set(prev).add(key));
      onOrderProcessed?.(order.id);

      if (activeOrders.length <= 1) {
        stopLoop();
        document.body.style.overflow = "";
        onClose();
      } else if (safeIndex >= activeOrders.length - 1) {
        setCurrentIndex(Math.max(0, activeOrders.length - 2));
      }
    },
    [
      activeOrders.length,
      safeIndex,
      onClose,
      onOrderProcessed,
      resetRejectDraft,
      stopLoop,
    ],
  );

  const buildSelectedAlternatives =
    useCallback((): SubmitAlternativeItemDto[] => {
      const items = (displayOrder?.items ?? []).filter(
        (i) => i.status !== "Replaced",
      );
      const list: SubmitAlternativeItemDto[] = [];
      for (const item of items) {
        const suggestedProductId = altMap[item.id];
        if (suggestedProductId) {
          list.push({
            originalStoreOrderItemId: item.id,
            suggestedProductId,
            suggestedQuantity: Math.max(
              1,
              Number(altQtyMap[item.id]) || item.quantity,
            ),
            notes: rejectReason.trim() || null,
          });
        }
      }
      return list;
    }, [displayOrder?.items, altMap, altQtyMap, rejectReason]);

  const handleAccept = async () => {
    if (isAccepting || !currentOrder) return;
    setIsAccepting(true);
    stopLoop();
    try {
      await acceptOrder.mutateAsync(currentOrder.id);
      toast.success(lang(t.orderAccepted));
      markCurrentProcessed(currentOrder);
    } catch {
      toast.error(isAr ? "فشل قبول الطلب" : "Failed to accept order");
      if (activeOrders.length > 0) startLoop();
    } finally {
      setIsAccepting(false);
    }
  };

  const handleReject = async () => {
    if (isRejecting || !currentOrder) return;
    setIsRejecting(true);
    stopLoop();
    try {
      const alternatives = suggestAlternatives
        ? buildSelectedAlternatives()
        : [];
      const dto: RejectStoreOrderDto = {
        reason: rejectReasonType,
        reasonDetails: rejectReason.trim() || null,
        canSuggestAlternatives: suggestAlternatives,
        alternatives: alternatives.length > 0 ? alternatives : null,
      };
      await rejectOrder.mutateAsync({ orderId: currentOrder.id, dto });
      toast.success(lang(t.orderRejected));
      markCurrentProcessed(currentOrder);
    } catch {
      toast.error(isAr ? "فشل رفض الطلب" : "Failed to reject order");
      if (activeOrders.length > 0) startLoop();
    } finally {
      setIsRejecting(false);
    }
  };

  const handlePrev = () => {
    resetRejectDraft();
    if (safeIndex > 0) setCurrentIndex(safeIndex - 1);
  };

  const isScheduled =
    displayOrder?.orderType === "Scheduled" ||
    Boolean(displayOrder?.scheduledDeliveryTime);
  const scheduledDisplay = safeFormatScheduled(
    displayOrder?.scheduledDeliveryTime,
    isAr,
  );

  if (!currentOrder) return null;

  const isProcessing = isAccepting || isRejecting;
  const orderItemsForAlt = (displayOrder?.items ?? []).filter(
    (i) => i.status !== "Replaced",
  );

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-[9999] flex items-center justify-center p-4",
        "bg-black/60 backdrop-blur-sm animate-fade-in",
      )}
      dir={isAr ? "rtl" : "ltr"}
    >
      <div
        className={cn(
          "w-full max-w-lg rounded-2xl overflow-hidden",
          "bg-white dark:bg-surface-900",
          "border border-surface-200/50 dark:border-surface-800/50",
          "shadow-2xl shadow-black/30 dark:shadow-black/50",
          "animate-scale-in max-h-[90vh] flex flex-col",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div
          className={cn(
            "relative overflow-hidden px-6 py-5",
            isAr
              ? "bg-gradient-to-l from-primary-600 to-primary-700 dark:from-primary-700 dark:to-primary-800"
              : "bg-gradient-to-r from-primary-600 to-primary-700 dark:from-primary-700 dark:to-primary-800",
          )}
        >
          <div
            className={cn(
              "absolute -top-20 w-40 h-40 bg-white/10 rounded-full blur-3xl",
              isAr ? "-left-20" : "-right-20",
            )}
          />
          <div
            className={cn(
              "absolute -bottom-20 w-40 h-40 bg-primary-400/10 rounded-full blur-3xl",
              isAr ? "-right-20" : "-left-20",
            )}
          />

          <div className="relative">
            <div className="flex items-center justify-between">
              <div
                className={cn(
                  "flex items-center gap-3 min-w-0",
                  isAr ? "flex-row-reverse" : "flex-row",
                )}
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center flex-shrink-0 animate-pulse",
                    isAr ? "order-2" : "order-1",
                  )}
                >
                  <svg
                    className="w-5 h-5 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2.5}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0"
                    />
                  </svg>
                </div>

                <div
                  className={cn(
                    "flex-1 min-w-0",
                    isAr ? "text-right order-1" : "text-left order-2",
                  )}
                >
                  <h2 className="text-xl font-bold text-white leading-tight">
                    {hasMultiple ? lang(t.newOrders) : lang(t.newOrder)}
                  </h2>
                  {hasMultiple && (
                    <p className="text-sm text-white/80 mt-0.5">
                      {safeIndex + 1} {lang(t.of)} {activeOrders.length}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  className={cn(
                    "p-2 rounded-lg transition-all duration-200 relative",
                    isMuted
                      ? "bg-white/10 hover:bg-white/20"
                      : "bg-white/15 hover:bg-white/25",
                  )}
                  title={
                    isMuted
                      ? isAr
                        ? "تفعيل الصوت"
                        : "Unmute"
                      : isAr
                        ? "كتم الصوت"
                        : "Mute"
                  }
                  aria-label={
                    isMuted
                      ? isAr
                        ? "تفعيل الصوت"
                        : "Unmute"
                      : isAr
                        ? "كتم الصوت"
                        : "Mute"
                  }
                >
                  {isMuted ? (
                    <svg
                      className="w-4 h-4 text-white/70"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6.75 8.25l4.5-4.5v16.5l-4.5-4.5H3.75a.75.75 0 0 1-.75-.75V9a.75.75 0 0 1 .75-.75h3Z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="m15 9 6 6m0-6-6 6"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-4 h-4 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6.75 8.25l4.5-4.5v16.5l-4.5-4.5H3.75a.75.75 0 0 1-.75-.75V9a.75.75 0 0 1 .75-.75h3Z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424"
                      />
                    </svg>
                  )}

                  {isMuted && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border-2 border-white/50" />
                  )}
                </button>

                <span className="px-3 py-1.5 rounded-xl bg-white/15 backdrop-blur-sm text-white text-xs font-mono font-bold border border-white/15">
                  #{currentOrder.orderNumber}
                </span>
              </div>
            </div>

            {hasMultiple && (
              <div className="flex items-center justify-center gap-2 mt-4">
                {activeOrders.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      resetRejectDraft();
                      setCurrentIndex(idx);
                    }}
                    disabled={isProcessing}
                    className="group relative transition-all duration-300 focus:outline-none"
                  >
                    <div
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        idx === safeIndex
                          ? "w-8 bg-white shadow-lg shadow-white/30"
                          : "w-2.5 bg-white/40 group-hover:bg-white/60",
                        isProcessing && "cursor-not-allowed opacity-50",
                      )}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-surface-50/50 dark:bg-surface-900/50">
          {/* Customer Info */}
          <div className="p-4 rounded-xl bg-white dark:bg-surface-800 border border-surface-200/50 dark:border-surface-700/50 shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-500/20 flex items-center justify-center flex-shrink-0">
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
                  d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
                />
              </svg>
            </div>

            <div className="min-w-0 flex-1 text-start">
              <p className="text-sm font-semibold text-surface-900 dark:text-white truncate">
                {displayOrder?.customerName || "—"}
              </p>

              <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                {displayOrder?.customerPhone && (
                  <p
                    className="text-xs text-surface-500 dark:text-surface-400 font-mono"
                    dir="ltr"
                  >
                    {displayOrder.customerPhone}
                  </p>
                )}
                {displayOrder?.customerPhone && (
                  <span className="text-xs text-surface-300 dark:text-surface-600 select-none">
                    •
                  </span>
                )}
                <p className="text-xs text-surface-500 dark:text-surface-400">
                  {new Date(currentOrder.createdAt).toLocaleTimeString(
                    isAr ? "ar-EG" : "en-US",
                    { hour: "2-digit", minute: "2-digit" },
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 flex-shrink-0">
              <span className="px-2.5 py-1 rounded-full text-[10px] font-medium bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400 whitespace-nowrap">
                {lang(t.pending)}
              </span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-md text-[10px] font-medium",
                  displayOrder?.deliveryMode === "StoreDelivery"
                    ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                    : displayOrder?.deliveryMode === "PickupFromStore"
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                      : "bg-surface-100 dark:bg-surface-700 text-surface-600 dark:text-surface-300",
                )}
              >
                {displayOrder?.deliveryMode === "StoreDelivery"
                  ? lang(t.storeDelivery)
                  : displayOrder?.deliveryMode === "PickupFromStore"
                    ? lang(t.pickupFromStore)
                    : lang(t.tamamDelivery)}
              </span>
              {isScheduled && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-info-50 text-info-700 border border-info-200 dark:bg-info-500/15 dark:text-info-400 dark:border-info-500/30 whitespace-nowrap">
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
                      d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
                    />
                  </svg>
                  {lang(t.scheduledOrder)}
                </span>
              )}
            </div>
          </div>

          {/* Customer Chose Alternative Banner (AwaitingStoreAlternativeConfirmation) */}
          {isAwaitingStoreConfirm && (
            <div className="p-3.5 rounded-xl bg-info-50/90 dark:bg-info-500/10 border border-info-200 dark:border-info-500/25">
              <p className="text-xs font-bold text-info-800 dark:text-info-300">
                {lang(t.awaitingStoreAltTitle)}
              </p>
              <p className="text-[11px] text-info-700/85 dark:text-info-300/80 mt-0.5">
                {lang(t.awaitingStoreAltDesc)}
              </p>
            </div>
          )}

          {isScheduled && (
            <div className="p-3.5 rounded-xl bg-info-50/90 dark:bg-info-500/10 border border-info-200 dark:border-info-500/25 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-info-100 dark:bg-info-500/20 flex items-center justify-center flex-shrink-0">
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
              <div className="min-w-0 flex-1 text-start">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs font-bold text-info-800 dark:text-info-300">
                    {lang(t.scheduledDelivery)}
                  </p>
                  {scheduledDisplay && (
                    <span className="text-xs font-bold text-info-700 dark:text-info-300 tabular-nums">
                      {scheduledDisplay.date} · {scheduledDisplay.time}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-info-700/85 dark:text-info-300/80 mt-0.5">
                  {lang(t.scheduledOrderHint)}
                </p>
              </div>
            </div>
          )}

          {/* Product name + options + replaced strikethrough + notes */}
          <div className="rounded-xl p-4 bg-white dark:bg-surface-800 border border-surface-200/50 dark:border-surface-700/50 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider">
                {lang(t.items)}
              </p>
              <span className="text-xs font-medium text-surface-400 dark:text-surface-500 bg-surface-100 dark:bg-surface-700 px-2 py-0.5 rounded-lg">
                {groupedItems.filter((i) => !i.isReplaced).length}
              </span>
            </div>

            <div className="space-y-2">
              {groupedItems.slice(0, 6).map((item, idx) => {
                const localizedName = getProductDisplayName(item, isAr);

                return (
                  <div
                    key={`${item.productId || idx}-${item.isReplaced ? "r" : "a"}`}
                    className={cn(
                      "p-2.5 rounded-lg",
                      item.isReplaced
                        ? "bg-error-50/60 dark:bg-error-500/10 opacity-80"
                        : "bg-surface-50 dark:bg-surface-800/50",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 flex items-start gap-2.5">
                        <span
                          className={cn(
                            "text-xs font-medium tabular-nums w-7 text-center flex-shrink-0 mt-0.5",
                            item.isReplaced
                              ? "line-through text-error-500"
                              : "text-surface-400 dark:text-surface-500",
                          )}
                        >
                          {item.totalQuantity}×
                        </span>
                        <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
                          <span
                            dir="auto"
                            className={cn(
                              "text-start break-words",
                              item.isReplaced
                                ? "line-through decoration-error-500 text-error-600 dark:text-error-400"
                                : "text-surface-700 dark:text-surface-300",
                            )}
                          >
                            {localizedName}
                          </span>
                          {item.isReplaced && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400">
                              {lang(t.replacedBadge)}
                            </span>
                          )}
                          {item.isReplacement && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400">
                              {lang(t.replacementBadge)}
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "text-xs font-medium tabular-nums flex-shrink-0 text-end",
                          item.isReplaced
                            ? "line-through decoration-error-500 text-error-600 dark:text-error-400"
                            : "text-surface-600 dark:text-surface-400",
                        )}
                      >
                        {formatCurrency(item.totalPrice)}
                      </span>
                    </div>

                    {item.variations.length > 1 && (
                      <div className="mt-2 ps-9 space-y-1.5">
                        {item.variations.map((variation, vIdx) => {
                          const display = getOptionDisplay(
                            variation.optionsRaw,
                            isAr,
                          );
                          return (
                            <div key={vIdx} className="space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0 flex-1">
                                  <span className="text-[10px] text-surface-400 tabular-nums w-5 text-center flex-shrink-0 mt-0.5">
                                    {variation.quantity}×
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    {display ? (
                                      <span
                                        dir="auto"
                                        className="text-[11px] text-surface-500 dark:text-surface-400 break-words block"
                                      >
                                        {display}
                                      </span>
                                    ) : !variation.specialInstructions ? (
                                      <span className="text-[11px] text-surface-400 dark:text-surface-500 block">
                                        {lang(t.standard)}
                                      </span>
                                    ) : null}
                                    {variation.specialInstructions && (
                                      <ItemNoteBadge
                                        note={variation.specialInstructions}
                                      />
                                    )}
                                  </div>
                                </div>
                                <span className="text-[11px] text-surface-400 tabular-nums flex-shrink-0">
                                  {formatCurrency(variation.subtotal)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {item.variations.length === 1 &&
                      (() => {
                        const variation = item.variations[0];
                        const display = getOptionDisplay(
                          variation.optionsRaw,
                          isAr,
                        );
                        if (!display && !variation.specialInstructions) {
                          return null;
                        }
                        return (
                          <div className="mt-1.5 ps-9 space-y-1">
                            {display && (
                              <span
                                dir="auto"
                                className="text-[11px] text-surface-500 dark:text-surface-400 break-words block"
                              >
                                {display}
                              </span>
                            )}
                            {variation.specialInstructions && (
                              <ItemNoteBadge
                                note={variation.specialInstructions}
                              />
                            )}
                          </div>
                        );
                      })()}
                  </div>
                );
              })}

              {groupedItems.length > 6 && (
                <p className="text-xs text-surface-400 dark:text-surface-500 text-center pt-2 border-t border-surface-200 dark:border-surface-700">
                  +{groupedItems.length - 6} {lang(t.moreItems)}
                </p>
              )}
            </div>
          </div>

          {/* Payment + Delivery + Acceptance Deadline */}
          <div className="w-full p-3 rounded-xl bg-white dark:bg-surface-800 border border-surface-200/50 dark:border-surface-700/50 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-surface-500 dark:text-surface-400 flex items-center gap-1.5">
              <svg
                className="w-3.5 h-3.5 text-surface-400 flex-shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z"
                />
              </svg>
              <span>
                {getPaymentMethodLabel(displayOrder?.paymentMethod, isAr)}
              </span>
            </span>

            <span className="text-xs text-surface-500 dark:text-surface-400 flex items-center gap-1.5">
              <svg
                className="w-3.5 h-3.5 text-surface-400 flex-shrink-0"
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
              <span>
                {displayOrder?.deliveryFee === 0
                  ? lang(t.free)
                  : formatCurrency(displayOrder?.deliveryFee ?? 0)}
              </span>
            </span>

            {displayOrder?.acceptanceDeadlineAt && (
              <span className="text-xs text-warning-600 dark:text-warning-400 font-medium flex items-center">
                {lang(t.respondBefore)}:{" "}
                {new Date(displayOrder.acceptanceDeadlineAt).toLocaleTimeString(
                  isAr ? "ar-EG" : "en-US",
                  { hour: "2-digit", minute: "2-digit" },
                )}
              </span>
            )}
          </div>

          {displayOrder?.specialInstructions && (
            <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
              {displayOrder.specialInstructions}
            </div>
          )}

          {/* Total */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-primary-50 to-primary-100/50 dark:from-primary-500/10 dark:to-primary-600/5 border border-primary-200/50 dark:border-primary-500/20 flex items-center justify-between">
            <span className="text-sm font-semibold text-surface-900 dark:text-white">
              {lang(t.total)}
            </span>
            <span className="text-xl font-bold text-primary-700 dark:text-primary-400 tabular-nums">
              {formatCurrency(displayOrder?.totalAmount ?? 0)}
            </span>
          </div>

          {/* Rejection Reason + Optional Alternative Suggestions */}
          {showRejectInput && (
            <div className="space-y-3 animate-fade-in">
              <div>
                <label className="text-xs font-medium text-surface-600 dark:text-surface-400 block text-start mb-1">
                  {lang(t.rejectReasonType)}
                </label>
                <select
                  value={rejectReasonType}
                  onChange={(e) =>
                    setRejectReasonType(e.target.value as StoreRejectionReason)
                  }
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm bg-white dark:bg-surface-800 text-surface-900 dark:text-white border border-surface-200 dark:border-surface-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {isAr ? r.ar : r.en}
                    </option>
                  ))}
                </select>
              </div>

              {orderItemsForAlt.length > 0 && (
                <div className="space-y-2.5 p-3 rounded-xl bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                  <label className="flex items-start gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={suggestAlternatives}
                      onChange={(e) => setSuggestAlternatives(e.target.checked)}
                      className="mt-0.5 rounded border-surface-300 text-primary-600 focus:ring-primary-500"
                    />
                    <div>
                      <span className="text-xs font-semibold text-surface-700 dark:text-surface-300 block">
                        {lang(t.suggestAlternatives)}
                      </span>
                      <span className="text-[11px] text-surface-400">
                        {lang(t.suggestAlternativesHint)}
                      </span>
                    </div>
                  </label>

                  {suggestAlternatives && (
                    <div className="space-y-2 pt-2 border-t border-surface-200 dark:border-surface-700 max-h-40 overflow-y-auto">
                      {orderItemsForAlt.map((item) => (
                        <div key={item.id} className="space-y-1">
                          <p className="text-[11px] font-medium text-surface-600 dark:text-surface-400">
                            {lang(t.originalItem)}:{" "}
                            {getProductDisplayName(item, isAr)} ({item.quantity}
                            x)
                          </p>
                          <div className="flex gap-2">
                            <select
                              value={altMap[item.id] || ""}
                              onChange={(e) =>
                                setAltMap((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="flex-1 rounded-lg py-1.5 px-2.5 bg-surface-50 dark:bg-surface-900 text-surface-900 dark:text-white border border-surface-200 dark:border-surface-700 text-xs"
                            >
                              <option value="">{lang(t.selectProduct)}</option>
                              {availableProducts
                                .filter((p) => p.id !== item.productId)
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {isAr
                                      ? p.nameAr || p.nameEn
                                      : p.nameEn || p.nameAr}{" "}
                                    (
                                    {formatCurrency(
                                      p.effectivePrice ?? p.price,
                                    )}
                                    )
                                  </option>
                                ))}
                            </select>
                            <input
                              type="number"
                              min={1}
                              value={altQtyMap[item.id] ?? item.quantity}
                              onChange={(e) =>
                                setAltQtyMap((prev) => ({
                                  ...prev,
                                  [item.id]: Math.max(
                                    1,
                                    Number(e.target.value) || 1,
                                  ),
                                }))
                              }
                              className="w-14 rounded-lg py-1.5 px-2 bg-surface-50 dark:bg-surface-900 text-surface-900 dark:text-white border border-surface-200 dark:border-surface-700 text-xs text-center"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-surface-600 dark:text-surface-400 block text-start mb-1">
                  {lang(t.rejectReason)}
                </label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder={lang(t.rejectReason)}
                  rows={2}
                  className="w-full rounded-xl px-4 py-2.5 text-sm bg-white dark:bg-surface-800 text-surface-900 dark:text-white placeholder:text-surface-400 dark:placeholder:text-surface-500 border border-surface-200 dark:border-surface-700 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-transparent transition-all resize-none text-start"
                  autoFocus
                />
              </div>
            </div>
          )}
        </div>

        {/* NAVIGATION */}
        {hasMultiple && (
          <div
            className={cn(
              "flex items-center justify-between px-4 py-2.5",
              "bg-white/60 dark:bg-surface-900/60 backdrop-blur-sm",
              "border-t border-surface-200/50 dark:border-surface-800/50",
            )}
          >
            <button
              type="button"
              onClick={handlePrev}
              disabled={safeIndex === 0 || isProcessing}
              className={cn(
                "p-2 rounded-xl transition-all duration-200 focus:outline-none",
                safeIndex === 0 || isProcessing
                  ? "text-surface-300 cursor-not-allowed opacity-50"
                  : "text-surface-500 hover:text-surface-700 dark:hover:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800/30 focus-visible:ring-2 focus-visible:ring-primary-500/40",
                isAr ? "order-3" : "order-1",
              )}
              aria-label={isAr ? "الطلب السابق" : "Previous order"}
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
                  d="M15.75 19.5 8.25 12l7.5-7.5"
                />
              </svg>
            </button>

            <span className="text-xs font-medium text-surface-400 dark:text-surface-500 bg-white/30 dark:bg-surface-800/30 px-3 py-1 rounded-lg tabular-nums order-2">
              {safeIndex + 1} / {activeOrders.length}
            </span>

            <button
              type="button"
              onClick={handleNextClick}
              disabled={isProcessing || isLastOrder}
              className={cn(
                "p-2 rounded-xl transition-all duration-200 focus:outline-none",
                isProcessing || isLastOrder
                  ? "text-surface-300 cursor-not-allowed opacity-50"
                  : "text-surface-500 hover:text-surface-700 dark:hover:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800/30 focus-visible:ring-2 focus-visible:ring-primary-500/40",
                isAr ? "order-1" : "order-3",
              )}
              aria-label={isAr ? "الطلب التالي" : "Next order"}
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
                  d="m8.25 4.5 7.5 7.5-7.5 7.5"
                />
              </svg>
            </button>
          </div>
        )}

        {/* FOOTER */}
        <div
          className={cn(
            "p-4 bg-white dark:bg-surface-900 border-t border-surface-200/50 dark:border-surface-800/50 flex gap-3",
            isAr ? "flex-row-reverse" : "flex-row",
          )}
        >
          {showRejectInput ? (
            <button
              type="button"
              onClick={resetRejectDraft}
              disabled={isProcessing}
              className="px-4 py-3 rounded-xl text-sm font-semibold bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-200 dark:hover:bg-surface-700 disabled:opacity-50"
            >
              {lang(t.cancel)}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowRejectInput(true)}
              disabled={isProcessing}
              className={cn(
                "flex-1 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200",
                "bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300",
                "hover:bg-surface-200 dark:hover:bg-surface-700 active:scale-[0.98]",
                "disabled:opacity-50 disabled:cursor-not-allowed",
              )}
            >
              {lang(t.reject)}
            </button>
          )}

          {showRejectInput ? (
            <button
              type="button"
              onClick={handleReject}
              disabled={isProcessing}
              className={cn(
                "flex-1 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200",
                "bg-error-600 hover:bg-error-700 text-white active:scale-[0.98] shadow-md",
                "disabled:opacity-50 disabled:cursor-not-allowed",
                "flex items-center justify-center gap-2",
              )}
            >
              {isRejecting ? (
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
                  <span>{lang(t.rejecting)}</span>
                </>
              ) : (
                <span>{lang(t.confirmReject)}</span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAccept}
              disabled={isProcessing}
              className={cn(
                "flex-1 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200",
                "bg-primary-600 hover:bg-primary-700 dark:bg-primary-500 dark:hover:bg-primary-600",
                "text-white active:scale-[0.98] shadow-md shadow-primary-500/20",
                "disabled:opacity-50 disabled:cursor-not-allowed",
                "flex items-center justify-center gap-2",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400/50",
                isAr ? "flex-row-reverse" : "flex-row",
              )}
            >
              {isAccepting ? (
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
                  <span>{lang(t.accepting)}</span>
                </>
              ) : (
                <span>
                  {isAwaitingStoreConfirm
                    ? lang(t.confirmAltAccept)
                    : lang(t.accept)}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default NewOrderModal;
