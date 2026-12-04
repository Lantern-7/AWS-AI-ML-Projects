import { useEffect, useRef, useState } from 'react';
import { useStreamAdvisor, useHealthStatus } from './hooks/useAdvisor';
import { useChatStore } from './store/useChatStore';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import WelcomeHero from './components/WelcomeHero';
import MessageBubble from './components/MessageBubble';
import RagLoadingSkeleton from './components/RagLoadingSkeleton';
import ChatComposer from './components/ChatComposer';
import Footer from './components/Footer';
import Toast from './components/Toast';

export default function App() {
  const { data: health, isLoading: healthLoading } = useHealthStatus();
  const { stream, isPending, cancel } = useStreamAdvisor();
  const [lastQuestion, setLastQuestion] = useState('');
  const bottomRef = useRef(null);

  const {
    conversations,
    activeConversationId,
    createConversation,
    addUserMessage,
    startAssistantStream,
    appendStreamToken,
    setStreamMeta,
    finishAssistantStream,
    removeMessage,
    addErrorMessage,
    showToast,
  } = useChatStore();

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || conversations[0];
  const messages = activeConversation?.messages || [];
  const lastMessage = messages[messages.length - 1];
  const showSkeleton =
    isPending && !(lastMessage?.role === 'assistant' && lastMessage?.answer);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, lastMessage?.answer, isPending]);

  const handleSend = async (question) => {
    const history = messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-6)
      .map((m) => ({
        role: m.role,
        text: m.role === 'user' ? m.text : m.answer,
      }));

    setLastQuestion(question);
    addUserMessage(question);
    const streamMsgId = startAssistantStream();

    try {
      await stream({
        question,
        history,
        onEvent: (event) => {
          if (event.type === 'meta') {
            setStreamMeta(streamMsgId, { rewritten_query: event.rewritten_query });
          } else if (event.type === 'token') {
            appendStreamToken(streamMsgId, event.text);
          } else if (event.type === 'done') {
            finishAssistantStream(streamMsgId, {
              citations: event.citations || [],
              confidence_score: event.confidence_score ?? 0,
              is_grounded: event.is_grounded ?? true,
              retrieved_chunks: event.retrieved_chunks || [],
              rewritten_query: event.rewritten_query || null,
              followups: event.followups || [],
            });
          }
        },
      });
    } catch (err) {
      const currentMsg = useChatStore
        .getState()
        .conversations.find((c) => c.id === activeConversationId)
        ?.messages.find((m) => m.id === streamMsgId);

      if (!currentMsg?.answer) {
        removeMessage(streamMsgId);
      } else {
        finishAssistantStream(streamMsgId, {});
      }

      if (err.name === 'AbortError') {
        addErrorMessage('Request cancelled.');
        showToast('Generation stopped');
      } else {
        addErrorMessage(err.message || 'Unable to reach the advisor server.');
      }
    }
  };

  return (
    <div className="app-shell">
      <Header
        health={health}
        healthLoading={healthLoading}
        onNewSearch={createConversation}
      />

      <div className="app-body">
        <Sidebar onQuickAsk={handleSend} />

        <main className="chat-main">
          <div className="chat-scroll">
            {messages.length === 0 ? (
              <WelcomeHero
                onSelectPrompt={handleSend}
                isPending={isPending}
                onCancel={cancel}
              />
            ) : (
              <div className="chat-thread">
                {messages.map((msg) => {
                  if (msg.isStreaming && !msg.answer) return null;
                  return (
                    <MessageBubble
                      key={msg.id}
                      message={msg}
                      onFollowUp={!isPending ? handleSend : undefined}
                      onRetry={
                        msg.role === 'error' && lastQuestion
                          ? () => handleSend(lastQuestion)
                          : undefined
                      }
                    />
                  );
                })}
                {showSkeleton && <RagLoadingSkeleton />}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {messages.length === 0 ? (
            <Footer />
          ) : (
            <ChatComposer
              onSend={handleSend}
              isPending={isPending}
              onCancel={cancel}
            />
          )}
        </main>
      </div>
      <Toast />
    </div>
  );
}