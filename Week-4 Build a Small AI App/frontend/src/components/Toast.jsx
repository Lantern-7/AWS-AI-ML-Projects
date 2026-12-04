import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { useChatStore } from '../store/useChatStore';

export default function Toast() {
  const toast = useChatStore((s) => s.toast);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          className="toast-banner"
        >
          <CheckCircle2 className="check-icon" />
          <span>{toast}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
