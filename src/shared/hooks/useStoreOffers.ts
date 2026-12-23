import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { storeApi } from "@/config/store.api";
import type {
  AddOfferProductRequest,
  CreateGroupDealItemDto,
  CreateOfferDto,
  OfferDto,
  ProductDto,
  ProductOptionDto,
  UpdateOfferDto,
} from "@shared/types";

export type GroupDealDto = OfferDto & { type: "GroupDeal" };

export type CreateGroupDealDto = Omit<CreateOfferDto, "type">;

export type UpdateGroupDealDto = Omit<UpdateOfferDto, "type">;

// ═════════════════════════════════════════════════════════════════════
// Query keys
// ═════════════════════════════════════════════════════════════════════

export const GROUP_DEALS_KEY = "storeGroupDeals";

export const groupDealKeys = {
  all: [GROUP_DEALS_KEY] as const,
  list: () => [GROUP_DEALS_KEY, "list"] as const,
  detail: (id: string) => [GROUP_DEALS_KEY, "detail", id] as const,
  productOptions: (productId: string) =>
    [GROUP_DEALS_KEY, "productOptions", productId] as const,
};

// ═════════════════════════════════════════════════════════════════════
// Helpers — Option validation & normalization
// ═════════════════════════════════════════════════════════════════════

function assertGroupDeal(offer: OfferDto): GroupDealDto {
  if (offer.type !== "GroupDeal") {
    throw new Error(
      `Expected a GroupDeal offer, got "${offer.type ?? "Unknown"}".`,
    );
  }
  return offer as GroupDealDto;
}

function deriveProductIds(
  items: { productId: string }[] | undefined,
): string[] {
  if (!items || items.length === 0) return [];
  return Array.from(new Set(items.map((i) => i.productId).filter(Boolean)));
}

function normalizeDealItems(
  items: CreateGroupDealItemDto[] | undefined,
): CreateGroupDealItemDto[] | undefined {
  if (!items || items.length === 0) return undefined;
  return items.map((item) => {
    const cleanIds = item.productOptionValueIds
      ? Array.from(new Set(item.productOptionValueIds.filter(Boolean)))
      : [];
    return {
      productId: item.productId,
      quantity: item.quantity,
      productOptionValueIds: cleanIds.length > 0 ? cleanIds : undefined,
    };
  });
}

/**
 * Validates selected `productOptionValueIds` against a product's option groups
 * (`isRequired` and single-vs-multiple `isMultiple` rules).
 */
export function validateProductOptionsSelection(
  product: Pick<ProductDto, "options">,
  selectedValueIds: string[] = [],
): { valid: boolean; missingRequiredOptions: ProductOptionDto[] } {
  const options = product.options ?? [];
  const selectedSet = new Set(selectedValueIds);
  const missingRequiredOptions: ProductOptionDto[] = [];

  for (const opt of options) {
    if (!opt.isRequired) continue;
    const hasMatch = (opt.values ?? []).some((v) => selectedSet.has(v.id));
    if (!hasMatch) {
      missingRequiredOptions.push(opt);
    }
  }

  return {
    valid: missingRequiredOptions.length === 0,
    missingRequiredOptions,
  };
}

// ═════════════════════════════════════════════════════════════════════
// Queries
// ═════════════════════════════════════════════════════════════════════

export function useGroupDeals() {
  return useQuery<GroupDealDto[]>({
    queryKey: groupDealKeys.list(),
    queryFn: async () => {
      const offers = await storeApi.offers.list();
      return offers.filter((o) => o.type === "GroupDeal") as GroupDealDto[];
    },
    staleTime: 60_000,
  });
}

export function useGroupDeal(dealId: string | undefined) {
  return useQuery<GroupDealDto>({
    queryKey: groupDealKeys.detail(dealId ?? ""),
    queryFn: async () => {
      const offer = await storeApi.offers.get(dealId!);
      return assertGroupDeal(offer);
    },
    enabled: Boolean(dealId),
    staleTime: 60_000,
  });
}

/**
 * Fetches full ProductDto (including `options` & option `values`) when
 * selecting a product for a Group Deal so required/optional choices can be picked.
 */
export function useProductOptionsForDeal(productId: string | undefined) {
  return useQuery<ProductDto>({
    queryKey: groupDealKeys.productOptions(productId ?? ""),
    queryFn: () => storeApi.products.get(productId!),
    enabled: Boolean(productId),
    staleTime: 60_000,
  });
}

// ═════════════════════════════════════════════════════════════════════
// Mutations
// ═════════════════════════════════════════════════════════════════════

export function useCreateGroupDeal() {
  const queryClient = useQueryClient();

  return useMutation<GroupDealDto, Error, CreateGroupDealDto>({
    mutationFn: async (dto) => {
      const items = normalizeDealItems(dto.items);
      const productIds = deriveProductIds(items);

      const created = await storeApi.offers.create({
        ...dto,
        type: "GroupDeal",
        items,
        productIds: productIds.length > 0 ? productIds : dto.productIds,
      });
      return assertGroupDeal(created);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GROUP_DEALS_KEY] });
      queryClient.invalidateQueries({ queryKey: ["storeOffers"] });
    },
  });
}

export function useUpdateGroupDeal() {
  const queryClient = useQueryClient();

  return useMutation<
    GroupDealDto,
    Error,
    { dealId: string; dto: UpdateGroupDealDto }
  >({
    mutationFn: async ({ dealId, dto }) => {
      const cleanOptionIds = dto.productOptionValueIds
        ? Array.from(new Set(dto.productOptionValueIds.filter(Boolean)))
        : undefined;

      const updated = await storeApi.offers.update(dealId, {
        ...dto,
        type: "GroupDeal",
        productOptionValueIds: cleanOptionIds,
      });
      return assertGroupDeal(updated);
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(groupDealKeys.detail(variables.dealId), updated);
      queryClient.invalidateQueries({ queryKey: groupDealKeys.list() });
      queryClient.invalidateQueries({ queryKey: ["storeOffers"] });
    },
  });
}

/**
 * POST /api/store/offers/{offerId}/products — supports `productOptionValueIds`
 */
export function useAddGroupDealProduct() {
  const queryClient = useQueryClient();

  return useMutation<
    GroupDealDto,
    Error,
    { dealId: string; body: AddOfferProductRequest }
  >({
    mutationFn: async ({ dealId, body }) => {
      const cleanOptionIds = body.productOptionValueIds
        ? Array.from(new Set(body.productOptionValueIds.filter(Boolean)))
        : undefined;

      const updated = await storeApi.offers.addProduct(dealId, {
        productId: body.productId,
        quantity: body.quantity,
        productOptionValueIds:
          cleanOptionIds && cleanOptionIds.length > 0
            ? cleanOptionIds
            : undefined,
      });
      return assertGroupDeal(updated);
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(groupDealKeys.detail(variables.dealId), updated);
      queryClient.invalidateQueries({ queryKey: groupDealKeys.list() });
      queryClient.invalidateQueries({ queryKey: ["storeOffers"] });
    },
  });
}

/**
 * DELETE /api/store/offers/{offerId}/products/{productId}
 */
export function useRemoveGroupDealProduct() {
  const queryClient = useQueryClient();

  return useMutation<
    GroupDealDto,
    Error,
    { dealId: string; productId: string }
  >({
    mutationFn: async ({ dealId, productId }) => {
      const updated = await storeApi.offers.removeProduct(dealId, productId);
      return assertGroupDeal(updated);
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(groupDealKeys.detail(variables.dealId), updated);
      queryClient.invalidateQueries({ queryKey: groupDealKeys.list() });
      queryClient.invalidateQueries({ queryKey: ["storeOffers"] });
    },
  });
}

export function useDeleteGroupDeal() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: async (dealId) => {
      await storeApi.offers.remove(dealId);
    },
    onSuccess: (_data, dealId) => {
      queryClient.removeQueries({ queryKey: groupDealKeys.detail(dealId) });
      queryClient.invalidateQueries({ queryKey: groupDealKeys.list() });
      queryClient.invalidateQueries({ queryKey: ["storeOffers"] });
    },
  });
}

export function useToggleGroupDeal() {
  const queryClient = useQueryClient();

  return useMutation<GroupDealDto, Error, string>({
    mutationFn: async (dealId) => {
      const updated = await storeApi.offers.toggle(dealId);
      return assertGroupDeal(updated);
    },
    onSuccess: (updated, dealId) => {
      queryClient.setQueryData(groupDealKeys.detail(dealId), updated);
      queryClient.setQueryData<GroupDealDto[]>(
        groupDealKeys.list(),
        (prev) => prev?.map((g) => (g.id === dealId ? updated : g)) ?? [],
      );
      queryClient.invalidateQueries({ queryKey: ["storeOffers"] });
    },
  });
}