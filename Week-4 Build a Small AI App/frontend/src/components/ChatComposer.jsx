import { useEffect, useRef, useState } from 'react';
import { Send, Square } from 'lucide-react';

export default function ChatComposer({ onSend, isPending, onCancel, variant = 'docked' }) {
  const [input, setInput] = useState('');
  const textareaRef = useRef(null);

  useEffect(() => {
    const handleShortcut = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const handleSubmit = (e) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isPending) return;
    onSend(trimmed);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleInput = (e) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
  };

  return (
    <div className={variant === 'hero' ? 'composer-hero' : 'composer-bar'}>
      <form onSubmit={handleSubmit} className="composer-form">
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder="Ask here..."
          className="composer-input"
        />
        {isPending ? (
          <button
            type="button"
            onClick={onCancel}
            title="Stop response generation"
            aria-label="Stop response generation"
            className="stop-btn"
          >
            <Square className="stop-icon" /> Stop
            <span className="stop-tooltip">Stop response generation</span>
          </button>
        ) : (
          <button type="submit" disabled={!input.trim()} className="send-btn">
            <Send className="btn-icon" /> Ask
          </button>
        )}
      </form>
    </div>
  );
}