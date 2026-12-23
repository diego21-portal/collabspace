import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import { useFocusEffect } from 'expo-router';

import { ApiError } from '@/services/api/api-error';

type QueryState<T> =
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; message: string };

export function useApiQuery<T>(
  loader: (signal: AbortSignal) => Promise<T>,
) {
  const [state, setState] =
    useState<QueryState<T>>({
      status: 'loading',
    });

  const [revision, setRevision] = useState(0);

  const refresh = useCallback(() => {
    setState({ status: 'loading' });
    setRevision((value) => value + 1);
  }, []);

  const [focusRevision, setFocusRevision] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      void Promise.resolve().then(() => {
        if (active) {
          setFocusRevision((value) => value + 1);
        }
      });

      return () => {
        active = false;
      };
    }, []),
  );

  useEffect(() => {
    if (focusRevision === 0) return;

    const controller = new AbortController();

    void Promise.resolve()
      .then(() => {
        if (controller.signal.aborted) return;

        setState({ status: 'loading' });

        return loader(controller.signal)
          .then((data) => {
            if (!controller.signal.aborted) {
              setState({
                status: 'success',
                data,
              });
            }
          });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;

        setState({
          status: 'error',
          message:
            error instanceof ApiError
              ? error.message
              : 'Unable to load data.',
        });
      });

    return () => controller.abort();
  }, [loader, revision, focusRevision]);

  return { state, refresh };
}
