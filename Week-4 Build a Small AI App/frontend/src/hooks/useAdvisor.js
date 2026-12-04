import { useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { fetchHealth, queryAdvisor } from '../api/advisorApi';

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