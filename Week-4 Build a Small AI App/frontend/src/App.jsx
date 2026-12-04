import { useEffect, useRef, useState } from 'react';
import { useAskAdvisor, useHealthStatus } from './hooks/useAdvisor';
import { useChatStore } from './store/useChatStore';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import WelcomeHero from './components/WelcomeHero';
import MessageBubble from './components/MessageBubble';
import RagLoadingSkeleton from './components/RagLoadingSkeleton';
import ChatComposer from './components/ChatComposer';

export default function App() {
  const { data: health, isLoading: healthLoading } = useHealthStatus();
  const { ask, isPending, cancel } = useAskAdvisor();
  const [lastQuestion, setLastQuestion] = useState('');
  const bottomRef = useRef(null);

  const {
    conversations,
    activeConversationId,
    createConversation,
    addUserMessage,
    addAssistantMessage,
    addErrorMessage,
  } = useChatStore();

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || conversations[0];
  const messages = activeConversation?.messages || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isPending]);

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
    try {
      const response = await ask({ question, history });
      addAssistantMessage(response);
    } catch (err) {
      if (err.name === 'AbortError') {
        addErrorMessage('Request cancelled.');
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
              <WelcomeHero onSelectPrompt={handleSend} />
            ) : (
              <div className="chat-thread">
                {messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    onRetry={
                      msg.role === 'error' && lastQuestion
                        ? () => handleSend(lastQuestion)
                        : undefined
                    }
                  />
                ))}
                {isPending && <RagLoadingSkeleton />}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          <ChatComposer
            onSend={handleSend}
            isPending={isPending}
            onCancel={cancel}
          />
        </main>
      </div>
    </div>
  );
}