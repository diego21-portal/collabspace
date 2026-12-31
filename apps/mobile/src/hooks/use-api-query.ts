import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ApiError } from '@/services/api/api-error';
type QueryState<T> = { status: 'loading' } | { status: 'success'; data: T } | { status: 'error'; message: string };
export function useApiQuery<T>(loader: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<QueryState<T>>({ status: 'loading' });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => { setState({ status: 'loading' }); setRevision(value => value + 1); }, []);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    void Promise.resolve().then(async () => {
      if (controller.signal.aborted) return;
      setState({ status: 'loading' });
      const data = await loader(controller.signal);
      if (!controller.signal.aborted) setState({ status: 'success', data });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setState({ status: 'error', message: error instanceof ApiError ? error.message : 'Unable to load data.' });
    });
    return () => controller.abort();
  }, [loader, revision]));
  return { state, refresh };
}
