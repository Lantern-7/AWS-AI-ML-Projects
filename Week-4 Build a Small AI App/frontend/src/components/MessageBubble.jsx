import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { useChatStore } from '../store/useChatStore';

export default function MessageBubble({ message, onRetry }) {
  const [copied, setCopied] = useState(false);
  const { setMessageFeedback } = useChatStore();

  if (message.role === 'user') {
    return (
      <div className="user-row">
        <div className="user-bubble">{message.text}</div>
      </div>
    );
  }

  if (message.role === 'error') {
    return (
      <div className="error-card">
        <div className="error-content">
          <AlertTriangle className="error-icon" />
          <p>{message.text}</p>
        </div>
        {onRetry && (
          <button onClick={onRetry} className="retry-btn">
            <RotateCcw className="btn-icon" /> Retry
          </button>
        )}
      </div>
    );
  }

  const confidencePct = Math.round((message.confidence_score || 0) * 100);
  const citations = message.citations || [];
  const uniquePages = [...new Set(citations.map((c) => c.page_number))];

  const handleCopy = () => {
    const refs = citations.map((c) => `${c.source} (Page ${c.page_number})`).join(', ');
    const fullText = refs ? `${message.answer}\n\nSources: ${refs}` : message.answer;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const confidenceTier =
    confidencePct >= 75 ? 'high' : confidencePct >= 45 ? 'medium' : 'low';

  return (
    <div className="assistant-card">
      <div className="card-header">
        {message.isStreaming ? (
          <span className="stream-badge">Generating answer...</span>
        ) : (
          <span className={message.is_grounded ? 'ground-badge grounded' : 'ground-badge unverified'}>
            {message.is_grounded ? (
              <>
                <ShieldCheck className="badge-icon" /> Grounded in Handbook
              </>
            ) : (
              <>
                <AlertCircle className="badge-icon" /> Limited Evidence
              </>
            )}
          </span>
        )}

        {!message.isStreaming && (
          <div className="confidence-group">
            <span>Confidence</span>
            <div className="confidence-track">
              <div
                className={`confidence-fill ${confidenceTier}`}
                style={{ width: `${confidencePct}%` }}
              />
            </div>
            <span className="confidence-value">{confidencePct}%</span>
          </div>
        )}
      </div>

      {message.rewritten_query && (
        <p className="rewritten-note">
          Understood as: <span>{message.rewritten_query}</span>
        </p>
      )}

      <div className="markdown-body">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.answer}</ReactMarkdown>
        {message.isStreaming && <span className="stream-cursor" />}
      </div>

      {!message.isStreaming && (
        <div className="card-footer">
        <div className="citation-group">
          {uniquePages.map((page) => (
            <span key={page} className="citation-pill">
              <FileText className="pill-icon" />
              Page {page}
            </span>
          ))}
        </div>

        <div className="action-group">
          <button
            onClick={handleCopy}
            title="Copy answer with citations"
            className="copy-btn"
          >
            {copied ? <Check className="check-icon" /> : <Copy className="btn-icon" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            onClick={() => setMessageFeedback(message.id, 'up')}
            aria-label="Helpful"
            className={message.feedback === 'up' ? 'feedback-btn up' : 'feedback-btn'}
          >
            <ThumbsUp className="btn-icon" />
          </button>
          <button
            onClick={() => setMessageFeedback(message.id, 'down')}
            aria-label="Not helpful"
            className={message.feedback === 'down' ? 'feedback-btn down' : 'feedback-btn'}
          >
            <ThumbsDown className="btn-icon" />
          </button>
        </div>
        </div>
      )}
    </div>
  );
}