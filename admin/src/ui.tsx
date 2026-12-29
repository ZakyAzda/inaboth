import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ApiFailure, call, type Page } from "./api";
import { useT } from "./i18n";

export function ErrorNote({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const t = useT();
  if (!error) return null;
  const failure =
    error instanceof ApiFailure ? error : new ApiFailure("default", 0);
  return (
    <div role="alert" className="error">
      <p>{t(`error.${failure.code}`)}</p>
      {failure.problems.length > 0 && (
        <ul>
          {failure.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      {failure.requestId && (
        <p className="muted">Request {failure.requestId}</p>
      )}
      {onRetry && (
        <button type="button" onClick={onRetry}>
          {t("retry")}
        </button>
      )}
    </div>
  );
}

/** Loads a resource with loading, error and retry states. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>();
  const [loading, setLoading] = useState(!!path);
  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    setError(undefined);
    try {
      setData(await call<T>("GET", path));
    } catch (failure) {
      setError(failure);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload };
}

export function Loader({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  children: ReactNode;
}) {
  const t = useT();
  if (error) return <ErrorNote error={error} onRetry={onRetry} />;
  if (loading)
    return (
      <p role="status" aria-live="polite">
        {t("loading")}
      </p>
    );
  return <>{children}</>;
}

/** Offset-paginated list with "load more". */
export function usePaged<T>(path: string, limit = 25) {
  const [items, setItems] = useState<T[]>([]);
  const [next, setNext] = useState<number | null>(0);
  const [error, setError] = useState<unknown>();
  const [loading, setLoading] = useState(false);
  const load = useCallback(
    async (offset: number, replace = false) => {
      setLoading(true);
      setError(undefined);
      try {
        const separator = path.includes("?") ? "&" : "?";
        const page = await call<Page<T>>(
          "GET",
          `${path}${separator}offset=${offset}&limit=${limit}`,
        );
        setItems((current) =>
          replace ? page.items : [...current, ...page.items],
        );
        setNext(page.nextOffset);
      } catch (failure) {
        setError(failure);
      } finally {
        setLoading(false);
      }
    },
    [path, limit],
  );
  useEffect(() => {
    void load(0, true);
  }, [load]);
  return {
    items,
    error,
    loading,
    more: next === null ? undefined : () => load(next),
    reload: () => load(0, true),
  };
}

export function MoreButton({
  more,
  loading,
}: {
  more?: () => void;
  loading: boolean;
}) {
  const t = useT();
  if (!more) return null;
  return (
    <button type="button" onClick={more} disabled={loading}>
      {loading ? t("loading") : t("more")}
    </button>
  );
}

export function Empty({ show }: { show: boolean }) {
  const t = useT();
  return show ? <p className="muted">{t("empty")}</p> : null;
}

export const when = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString() : "—";
