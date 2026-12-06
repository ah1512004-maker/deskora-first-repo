import { useEffect, useRef, useState } from 'react';
import { onDbChange } from '../data/store.js';

/**
 * Runs an async API call, and runs it again whenever the data changes
 * (in this tab or another) or one of `deps` changes.
 */
export function useQuery(fn, deps = []) {
  const [state, setState] = useState({ data: undefined, loading: true, error: null });
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let active = true;
    let seq = 0;
    const run = () => {
      const mine = ++seq;
      Promise.resolve()
        .then(() => fnRef.current())
        .then(
          (data) => { if (active && mine === seq) setState({ data, loading: false, error: null }); },
          (error) => { if (active && mine === seq) setState({ data: undefined, loading: false, error }); },
        );
    };
    run();
    const unsubscribe = onDbChange(run);
    return () => { active = false; unsubscribe(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}

/** Wraps an async action with busy and error state for forms and buttons. */
export function useAction(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (...args) => {
    setBusy(true);
    setError('');
    try {
      return await fn(...args);
    } catch (e) {
      setError(e.message || 'Something went wrong.');
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, error, setError };
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Deskora` : 'Deskora · The help desk built for focus';
  }, [title]);
}
