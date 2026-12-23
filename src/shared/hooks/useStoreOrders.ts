import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { storeApi } from "@/config/store.api";
import type {
  DeliveryMode,
  RejectStoreOrderDto,
  ReportPreparationDelayDto,
  ReportStoreDeliveryIssueDto,
  StartStoreDeliveryDto,
  StoreOrderDto,
  StoreOrderStatsDto,
  StoreOrderStatus,
  SubmitAlternativeItemDto,
} from "@shared/types";

// ═════════════════════════════════════════════════════════════════════
// Query keys
// ═════════════════════════════════════════════════════════════════════

export const orderKeys = {
  all: ["storeOrders"] as const,
  lists: () => [...orderKeys.all, "list"] as const,
  list: (filters?: { status?: string; page?: number; pageSize?: number }) =>
    [...orderKeys.lists(), filters ?? null] as const,
  details: () => [...orderKeys.all, "detail"] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
  stats: () => [...orderKeys.all, "stats"] as const,
};

// ═════════════════════════════════════════════════════════════════════
// Frontend status union
// ═════════════════════════════════════════════════════════════════════

export type FrontendOrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready"
  | "picked_up"
  | "delivered"
  | "cancelled";

export type OrderActionKind =
  | "accept"
  | "start_preparation"
  | "mark_ready"
  | "confirm_pickup"
  | "complete_pickup"
  | "start_store_delivery"
  | "complete_store_delivery";

export interface NormalizedOrder extends Omit<StoreOrderDto, "status"> {
  status: FrontendOrderStatus;
  rawStatus: StoreOrderStatus | string;
}

const API_STORE_ORDER_STATUSES: readonly StoreOrderStatus[] = [
  "PendingAcceptance",
  "AcceptanceTimeout",
  "Rejected",
  "AwaitingCustomerAlternativeDecision",
  "AwaitingStoreAlternativeConfirmation",
  "Accepted",
  "PreparationScheduled",
  "Preparing",
  "ReadyForPickup",
  "AssignedToTrip",
  "PickedUp",
  "InTransit",
  "StoreDeliveryPending",
  "StorePreparingDispatch",
  "StoreOutForDelivery",
  "Delivered",
  "DeliveryFailed",
  "Cancelled",
];

const FRONTEND_TO_API: Record<FrontendOrderStatus, StoreOrderStatus> = {
  pending: "PendingAcceptance",
  accepted: "Accepted",
  preparing: "Preparing",
  ready: "ReadyForPickup",
  picked_up: "PickedUp",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const toApiStatus = (s: string): StoreOrderStatus => {
  if ((API_STORE_ORDER_STATUSES as readonly string[]).includes(s)) {
    return s as StoreOrderStatus;
  }
  if (s in FRONTEND_TO_API) {
    return FRONTEND_TO_API[s as FrontendOrderStatus];
  }
  if (s === "ReadyForDriver") return "ReadyForPickup";
  if (s === "Pending") return "PendingAcceptance";
  return "PendingAcceptance";
};

const apiToFrontendStatus = (apiStatus: string): FrontendOrderStatus => {
  const map: Record<string, FrontendOrderStatus> = {
    PendingAcceptance: "pending",
    AwaitingCustomerAlternativeDecision: "pending",
    AwaitingStoreAlternativeConfirmation: "pending",
    Accepted: "accepted",
    PreparationScheduled: "accepted",
    StoreDeliveryPending: "accepted",
    Preparing: "preparing",
    StorePreparingDispatch: "preparing",
    ReadyForPickup: "ready",
    AssignedToTrip: "ready",
    PickedUp: "picked_up",
    InTransit: "picked_up",
    StoreOutForDelivery: "picked_up",
    Delivered: "delivered",
    AcceptanceTimeout: "cancelled",
    Rejected: "cancelled",
    DeliveryFailed: "cancelled",
    Cancelled: "cancelled",
    Pending: "pending",
    ReadyForDriver: "ready",
    DriverAssigned: "ready",
    OutForDelivery: "picked_up",
    Failed: "cancelled",
    Placed: "pending",
  };
  return map[apiStatus] ?? "pending";
};

function normalizeOrder(raw: StoreOrderDto): NormalizedOrder {
  const rawStatus = raw.status ?? "PendingAcceptance";
  return {
    ...raw,
    hasDelayBeenReported: raw.hasDelayBeenReported === true,
    additionalDelayMinutes:
      typeof raw.additionalDelayMinutes === "number"
        ? raw.additionalDelayMinutes
        : null,

    status: apiToFrontendStatus(rawStatus),
    rawStatus,
  };
}

// ═════════════════════════════════════════════════════════════════════
// Queries
// ═════════════════════════════════════════════════════════════════════

export function useStoreOrders(filters?: {
  status?: FrontendOrderStatus | StoreOrderStatus | string;
  page?: number;
  pageSize?: number;
}) {
  return useQuery<NormalizedOrder[]>({
    queryKey: orderKeys.list(filters),
    queryFn: async () => {
      const apiStatus = filters?.status
        ? toApiStatus(filters.status)
        : undefined;

      const orders = await storeApi.orders.list(apiStatus);
      return orders.map(normalizeOrder);
    },
    staleTime: 30_000,
  });
}

export function useStoreOrder(orderId: string | undefined) {
  return useQuery<NormalizedOrder>({
    queryKey: orderKeys.detail(orderId ?? ""),
    queryFn: async () => {
      const order = await storeApi.orders.get(orderId!);
      return normalizeOrder(order);
    },
    enabled: Boolean(orderId),
    staleTime: 30_000,
  });
}

export function useStoreOrderStats() {
  return useQuery<StoreOrderStatsDto>({
    queryKey: orderKeys.stats(),
    queryFn: () => storeApi.orders.stats(),
    staleTime: 30_000,
  });
}

// ═════════════════════════════════════════════════════════════════════
// Cache invalidation
// ═════════════════════════════════════════════════════════════════════

function useInvalidateOrderQueries() {
  const qc = useQueryClient();
  return (orderId?: string) => {
    qc.invalidateQueries({ queryKey: orderKeys.lists() });
    qc.invalidateQueries({ queryKey: orderKeys.stats() });
    if (orderId) {
      qc.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
    }
  };
}

// ═════════════════════════════════════════════════════════════════════
// Mutations
// ═════════════════════════════════════════════════════════════════════

export function useAcceptOrder() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: (orderId: string) => storeApi.orders.accept(orderId),
    onSuccess: (_d, orderId) => invalidate(orderId),
  });
}

export function useRejectOrder() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: ({
      orderId,
      reason,
      dto,
    }: {
      orderId: string;
      reason?: string;
      dto?: RejectStoreOrderDto;
    }) => storeApi.orders.reject(orderId, dto ?? reason ?? ""),
    onSuccess: (_d, v) => invalidate(v.orderId),
  });
}

export function useSubmitOrderAlternatives() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: ({
      orderId,
      alternatives,
    }: {
      orderId: string;
      alternatives: SubmitAlternativeItemDto[];
    }) => storeApi.orders.submitAlternatives(orderId, alternatives),
    onSuccess: (_d, v) => invalidate(v.orderId),
  });
}

export function useCancelOrder() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason?: string }) =>
      storeApi.orders.cancel(orderId, reason),
    onSuccess: (_d, v) => invalidate(v.orderId),
  });
}

export function useStartPreparation() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: (orderId: string) => storeApi.orders.startPreparation(orderId),
    onSuccess: (_d, orderId) => invalidate(orderId),
  });
}

export function useReportPreparationDelay() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: ({
      orderId,
      dto,
    }: {
      orderId: string;
      dto: ReportPreparationDelayDto;
    }) => storeApi.orders.reportPreparationDelay(orderId, dto),
    onSuccess: (_d, v) => invalidate(v.orderId),
  });
}

export function useReadyForDriver() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: (orderId: string) => storeApi.orders.markReady(orderId),
    onSuccess: (_d, orderId) => invalidate(orderId),
  });
}

export function usePickedUpOrder() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: (orderId: string) => storeApi.orders.confirmPickup(orderId),
    onSuccess: (_d, orderId) => invalidate(orderId),
  });
}

export function useCompletePickup() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: (orderId: string) => storeApi.orders.completePickup(orderId),
    onSuccess: (_d, orderId) => invalidate(orderId),
  });
}

export function useStartStoreDelivery() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: ({
      orderId,
      dto,
    }: {
      orderId: string;
      dto: StartStoreDeliveryDto;
    }) => storeApi.orders.startDelivery(orderId, dto),
    onSuccess: (_d, v) => invalidate(v.orderId),
  });
}

export function useCompleteStoreDelivery() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: (orderId: string) => storeApi.orders.completeDelivery(orderId),
    onSuccess: (_d, orderId) => invalidate(orderId),
  });
}

export function useReportStoreDeliveryIssue() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: ({
      orderId,
      dto,
    }: {
      orderId: string;
      dto: ReportStoreDeliveryIssueDto;
    }) => storeApi.orders.reportDeliveryIssue(orderId, dto),
    onSuccess: (_d, v) => invalidate(v.orderId),
  });
}

export function useUpdateOrderStatus() {
  const invalidate = useInvalidateOrderQueries();
  return useMutation({
    mutationFn: async ({
      orderId,
      status,
      rejectionReason,
      deliveryMode,
    }: {
      orderId: string;
      status: FrontendOrderStatus | StoreOrderStatus | string;
      rejectionReason?: string;
      deliveryMode?: DeliveryMode;
    }) => {
      const target = toApiStatus(status);
      switch (target) {
        case "Accepted":
          return storeApi.orders.accept(orderId);
        case "Preparing":
          return storeApi.orders.startPreparation(orderId);
        case "ReadyForPickup":
          return storeApi.orders.markReady(orderId);
        case "PickedUp":
          return storeApi.orders.confirmPickup(orderId);
        case "StoreOutForDelivery":
          return storeApi.orders.startDelivery(orderId, {
            outForDeliveryImmediately: true,
          });
        case "Delivered":
          return deliveryMode === "PickupFromStore"
            ? storeApi.orders.completePickup(orderId)
            : storeApi.orders.completeDelivery(orderId);
        case "Rejected":
          return storeApi.orders.reject(orderId, rejectionReason ?? "");
        case "Cancelled":
          return storeApi.orders.cancel(orderId, rejectionReason);
        default:
          throw new Error(`Unsupported status transition: ${target}`);
      }
    },
    onSuccess: (_d, v) => invalidate(v.orderId),
  });
}
