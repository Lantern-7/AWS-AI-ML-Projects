import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, MessageSquare, Trash2, BookOpen, Download } from 'lucide-react';
import { useChatStore } from '../store/useChatStore';

const QUICK_TOPICS = [
  { label: 'Academic Standing & CGPA', prompt: 'What is the minimum CGPA required to remain in good academic standing?' },
  { label: 'Dismissal & Appeals', prompt: 'How many days do I have to submit an academic dismissal appeal?' },
  { label: 'Library Hours & Entry', prompt: 'What are the university library opening hours and entry requirements?' },
  { label: 'Campus Sports & Gym', prompt: 'Who can use the university gymnasium and sports fields?' },
];

export default function Sidebar({ onQuickAsk }) {
  const {
    sidebarOpen,
    setSidebarOpen,
    conversations,
    activeConversationId,
    createConversation,
    selectConversation,
    deleteConversation,
  } = useChatStore();

  return (
    <AnimatePresence>
      {sidebarOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="sidebar-backdrop"
          />

          <motion.aside
            initial={{ x: -288 }}
            animate={{ x: 0 }}
            exit={{ x: -288 }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="sidebar-panel"
          >
            <div className="sidebar-header">
              <span className="sidebar-title">Topics & History</span>
              <button onClick={() => setSidebarOpen(false)} className="icon-btn">
                <X className="btn-icon" />
              </button>
            </div>

            <div className="sidebar-cta">
              <button
                onClick={() => {
                  createConversation();
                  setSidebarOpen(false);
                }}
                className="primary-btn"
              >
                <Plus className="gold-icon" />
                New Search
              </button>
            </div>

            <div className="sidebar-body">
              <div>
                <p className="section-label">
                  <BookOpen className="label-icon" /> Quick Topics
                </p>
                <div className="topic-list">
                  {QUICK_TOPICS.map((topic) => (
                    <button
                      key={topic.label}
                      onClick={() => {
                        onQuickAsk(topic.prompt);
                        setSidebarOpen(false);
                      }}
                      className="topic-btn"
                    >
                      {topic.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="section-label">Recent on This Device</p>
                <div className="history-list">
                  {conversations.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    return (
                      <div
                        key={conv.id}
                        className={isActive ? 'history-item active' : 'history-item'}
                      >
                        <button
                          onClick={() => {
                            selectConversation(conv.id);
                            setSidebarOpen(false);
                          }}
                          className="history-link"
                        >
                          <MessageSquare className="chat-icon" />
                          <span className="history-title">{conv.title}</span>
                        </button>
                        <button
                          onClick={() => deleteConversation(conv.id)}
                          aria-label="Delete conversation"
                          className="delete-btn"
                        >
                          <Trash2 className="btn-icon" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="sidebar-footer">
              <a
                href="/api/handbook"
                download="AASTU_Student_Academic_Handbook.pdf"
                className="handbook-btn"
              >
                <Download className="btn-icon" />
                <span>Download Handbook (PDF)</span>
              </a>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}