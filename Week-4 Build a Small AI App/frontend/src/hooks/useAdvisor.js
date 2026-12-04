import { useRef, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { fetchHealth, queryAdvisor, streamAdvisor } from '../api/advisorApi';

export function useHealthStatus() {
  return useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useAskAdvisor() {
  const abortControllerRef = useRef(null);

  const mutation = useMutation({
    mutationFn: async ({ question, history = [] }) => {
      // Cancel any previous in-flight request before starting a new one
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        return await queryAdvisor({ question, history, signal: controller.signal });
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
  });

  const cancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  return {
    ask: mutation.mutateAsync,
    isPending: mutation.isPending,
    cancel,
  };
}

export function useStreamAdvisor() {
  const abortControllerRef = useRef(null);
  const [isPending, setIsPending] = useState(false);

  const stream = async ({ question, history = [], onEvent }) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsPending(true);

    let buffer = '';
    let doneEvent = null;
    let streamEnded = false;
    let rafId = null;
    let lastTick = 0;

    const drainLoop = () =>
      new Promise((resolve) => {
        const step = (now) => {
          if (controller.signal.aborted) {
            resolve();
            return;
          }
          if (buffer.length > 0 && now - lastTick >= 28) {
            lastTick = now;
            // Relaxed reading pace: ~2 chars per 28ms, gently catching up on very long answers
            const sliceLen =
              buffer.length > 250
                ? Math.ceil(buffer.length / 25)
                : Math.min(2, buffer.length);
            const nextSlice = buffer.slice(0, sliceLen);
            buffer = buffer.slice(sliceLen);
            onEvent({ type: 'token', text: nextSlice });
          }

          if (streamEnded && buffer.length === 0) {
            if (doneEvent) onEvent(doneEvent);
            resolve();
            return;
          }
          rafId = requestAnimationFrame(step);
        };
        rafId = requestAnimationFrame(step);
      });

    const drainPromise = drainLoop();

    try {
      await streamAdvisor({
        question,
        history,
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === 'token') {
            buffer += event.text;
          } else if (event.type === 'done') {
            doneEvent = event;
          } else {
            onEvent(event);
          }
        },
      });
      streamEnded = true;
      await drainPromise;
    } finally {
      if (rafId) cancelAnimationFrame(rafId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsPending(false);
    }
  };

  const cancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  return { stream, isPending, cancel };
}