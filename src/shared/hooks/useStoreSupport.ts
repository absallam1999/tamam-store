import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { storeApi } from "@/config/store.api";
import type {
  AttachmentUploadResultDto,
  ChatUnreadCountDto,
  ConversationCreatedDto,
  ConversationDto,
  ConversationListItemDto,
  CreateConversationDto,
  MessageDto,
  MessageType,
  SendMessageDto,
} from "@shared/types";

// ============================================================
// Query Keys
// ============================================================

export interface SupportTicketsFilter {
  search?: string;
  onlyUnread?: boolean;
  status?: string;
  pageIndex?: number;
  pageSize?: number;
}

export const SUPPORT_KEYS = {
  all: ["supportTickets"] as const,
  tickets: (filter?: SupportTicketsFilter) =>
    filter
      ? ([...SUPPORT_KEYS.all, "tickets", filter] as const)
      : ([...SUPPORT_KEYS.all, "tickets"] as const),
  ticket: (id: string) => [...SUPPORT_KEYS.all, "ticket", id] as const,
  messages: (ticketId: string) =>
    [...SUPPORT_KEYS.all, "messages", ticketId] as const,
  unreadCount: () => [...SUPPORT_KEYS.all, "unreadCount"] as const,
};

// ============================================================
// Input types
// ============================================================

export interface CreateTicketInput {
  subject: string;
  message: string;
  customerOrderId?: string;
  storeOrderId?: string;
  /** @deprecated Mapped to `storeOrderId` if provided. */
  orderId?: string;
}

export interface SendTicketMessageInput {
  ticketId: string;
  content: string;
  attachmentUrl?: string;
  messageType?: MessageType;
}

export interface SendTicketAttachmentInput {
  ticketId: string;
  file: File;
  messageType?: MessageType;
}

export interface CloseTicketInput {
  ticketId: string;
  reason?: string;
}

export type ChatUnreadCount = ChatUnreadCountDto;

// ============================================================
// Queries
// ============================================================

export const useSupportTickets = (filter?: SupportTicketsFilter) =>
  useQuery<ConversationListItemDto[]>({
    queryKey: SUPPORT_KEYS.tickets(filter),
    queryFn: async () => {
      const res = await storeApi.chat.listConversations({
        PageSize: filter?.pageSize ?? 100,
        ...(filter?.pageIndex !== undefined
          ? { PageIndex: filter.pageIndex }
          : {}),
        ...(filter?.search?.trim() ? { Search: filter.search.trim() } : {}),
        ...(filter?.onlyUnread !== undefined
          ? { OnlyUnread: filter.onlyUnread }
          : {}),
        ...(filter?.status ? { Status: filter.status } : {}),
      });
      return res.items ?? [];
    },
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    refetchInterval: 15_000,
    refetchOnMount: true,
    retry: 2,
  });

export const useTicketMessages = (ticketId: string) =>
  useQuery<MessageDto[]>({
    queryKey: SUPPORT_KEYS.messages(ticketId),
    queryFn: async () => {
      const res = await storeApi.chat.listMessages(ticketId, {
        PageSize: 200,
        Order: "asc",
      });
      return res.items ?? [];
    },
    enabled: !!ticketId,
    staleTime: 10_000,
    refetchInterval: 5_000,
    retry: 2,
  });

export const useConversation = (ticketId: string) =>
  useQuery<ConversationDto>({
    queryKey: SUPPORT_KEYS.ticket(ticketId),
    queryFn: () => storeApi.chat.getConversation(ticketId),
    enabled: !!ticketId,
    staleTime: 30_000,
  });

export const useChatUnreadCount = () =>
  useQuery<ChatUnreadCountDto>({
    queryKey: SUPPORT_KEYS.unreadCount(),
    queryFn: () => storeApi.chat.unreadCount(),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

// ============================================================
// Mutations
// ============================================================

export const useCreateTicket = () => {
  const qc = useQueryClient();
  return useMutation<ConversationCreatedDto, Error, CreateTicketInput>({
    mutationFn: async (input) => {
      const payload: CreateConversationDto = {
        subject: input.subject,
        firstMessage: input.message,
        customerOrderId: input.customerOrderId,
        storeOrderId: input.storeOrderId ?? input.orderId,
      };
      return storeApi.chat.createConversation(payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.tickets() });
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.unreadCount() });
    },
  });
};

export const useSendMessage = () => {
  const qc = useQueryClient();
  return useMutation<MessageDto, Error, SendTicketMessageInput>({
    mutationFn: async (input) => {
      const payload: SendMessageDto = {
        content: input.content,
        attachmentUrl: input.attachmentUrl,
        messageType: input.messageType ?? "Text",
      };
      return storeApi.chat.sendMessage(input.ticketId, payload);
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({
        queryKey: SUPPORT_KEYS.messages(vars.ticketId),
      });
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.tickets() });
    },
  });
};

export const useSendTicketAttachment = () => {
  const qc = useQueryClient();
  return useMutation<MessageDto, Error, SendTicketAttachmentInput>({
    mutationFn: ({ ticketId, file, messageType = "Image" }) =>
      storeApi.chat.sendAttachment(ticketId, file, messageType),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({
        queryKey: SUPPORT_KEYS.messages(vars.ticketId),
      });
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.tickets() });
    },
  });
};

export const useUploadChatAttachmentOnly = () =>
  useMutation<AttachmentUploadResultDto, Error, SendTicketAttachmentInput>({
    mutationFn: ({ ticketId, file, messageType = "Image" }) =>
      storeApi.chat.uploadOnly(ticketId, file, messageType),
  });

export const useMarkTicketRead = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (ticketId) =>
      storeApi.chat.markRead(ticketId).then(() => undefined),
    onSuccess: (_, ticketId) => {
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.tickets() });
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.unreadCount() });
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.messages(ticketId) });
    },
  });
};

export const useCloseTicket = () => {
  const qc = useQueryClient();
  return useMutation<ConversationDto, Error, CloseTicketInput>({
    mutationFn: ({ ticketId, reason }) =>
      storeApi.chat.close(ticketId, reason),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.tickets() });
      qc.invalidateQueries({
        queryKey: SUPPORT_KEYS.messages(vars.ticketId),
      });
      qc.invalidateQueries({ queryKey: SUPPORT_KEYS.unreadCount() });
    },
  });
};