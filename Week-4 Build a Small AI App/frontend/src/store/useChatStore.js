import { create } from 'zustand';
import { persist } from 'zustand/middleware';

function createEmptyConversation() {
  return {
    id: crypto.randomUUID(),
    title: 'New Conversation',
    createdAt: Date.now(),
    messages: [],
  };
}

const initialConv = createEmptyConversation();

export const useChatStore = create(
  persist(
    (set, get) => ({
      conversations: [initialConv],
      activeConversationId: initialConv.id,
      theme: 'dark',
      sidebarOpen: false,
      toast: null,

      showToast: (message) => {
        set({ toast: message });
        setTimeout(() => {
          if (useChatStore.getState().toast === message) {
            set({ toast: null });
          }
        }, 2400);
      },

      toggleTheme: () => {
        const next = get().theme === 'light' ? 'dark' : 'light';
        document.documentElement.classList.toggle('dark', next === 'dark');
        set({ theme: next });
      },

      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      createConversation: () =>
        set((s) => {
          const existingEmpty = s.conversations.find((c) => c.messages.length === 0);
          if (existingEmpty) {
            return { activeConversationId: existingEmpty.id };
          }
          const conv = createEmptyConversation();
          return {
            conversations: [conv, ...s.conversations],
            activeConversationId: conv.id,
          };
        }),

      selectConversation: (id) =>
        set({
          activeConversationId: id,
        }),

      deleteConversation: (id) =>
        set((s) => {
          const remaining = s.conversations.filter((c) => c.id !== id);
          if (remaining.length === 0) {
            const fresh = createEmptyConversation();
            return { conversations: [fresh], activeConversationId: fresh.id };
          }
          const nextActive =
            s.activeConversationId === id ? remaining[0].id : s.activeConversationId;
          return { conversations: remaining, activeConversationId: nextActive };
        }),

      addUserMessage: (text) =>
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            const isFirst = conv.messages.length === 0;
            const title = isFirst
              ? text.length > 42
                ? `${text.slice(0, 42)}...`
                : text
              : conv.title;
            return {
              ...conv,
              title,
              messages: [
                ...conv.messages,
                { id: crypto.randomUUID(), role: 'user', text, createdAt: Date.now() },
              ],
            };
          }),
        })),

      addAssistantMessage: (ragResponse) =>
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            return {
              ...conv,
              messages: [
                ...conv.messages,
                {
                  id: crypto.randomUUID(),
                  role: 'assistant',
                  ...ragResponse,
                  feedback: null,
                  createdAt: Date.now(),
                },
              ],
            };
          }),
        })),

      startAssistantStream: () => {
        const msgId = crypto.randomUUID();
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            return {
              ...conv,
              messages: [
                ...conv.messages,
                {
                  id: msgId,
                  role: 'assistant',
                  answer: '',
                  citations: [],
                  confidence_score: 0,
                  is_grounded: true,
                  isStreaming: true,
                  feedback: null,
                  createdAt: Date.now(),
                },
              ],
            };
          }),
        }));
        return msgId;
      },

      appendStreamToken: (messageId, text) =>
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === messageId ? { ...m, answer: `${m.answer}${text}` } : m
              ),
            };
          }),
        })),

      setStreamMeta: (messageId, meta) =>
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === messageId ? { ...m, ...meta } : m
              ),
            };
          }),
        })),

      finishAssistantStream: (messageId, finalData) =>
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === messageId ? { ...m, ...finalData, isStreaming: false } : m
              ),
            };
          }),
        })),

      removeMessage: (messageId) =>
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.filter((m) => m.id !== messageId),
            };
          }),
        })),

      addErrorMessage: (errorText) =>
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            return {
              ...conv,
              messages: [
                ...conv.messages,
                {
                  id: crypto.randomUUID(),
                  role: 'error',
                  text: errorText,
                  createdAt: Date.now(),
                },
              ],
            };
          }),
        })),

      setMessageFeedback: (messageId, feedback) =>
        set((s) => ({
          conversations: s.conversations.map((conv) => {
            if (conv.id !== s.activeConversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === messageId
                  ? { ...m, feedback: m.feedback === feedback ? null : feedback }
                  : m
              ),
            };
          }),
        })),
    }),
    {
      name: 'aastu-advisor-storage',
      // Only persist conversations, active thread, and theme (not transient UI drawers)
      partialize: (state) => ({
        conversations: state.conversations,
        activeConversationId: state.activeConversationId,
        theme: state.theme,
      }),
      onRehydrateStorage: () => (state) => {
        const activeTheme = state?.theme ?? 'dark';
        document.documentElement.classList.toggle('dark', activeTheme === 'dark');
      },
    }
  )
);