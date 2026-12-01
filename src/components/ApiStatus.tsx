'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { HealthResponse } from '@/types/api';
import { Badge } from './ui';

const REFRESH_MS = 60_000;

function Dot({ className }: { className: string }) {
  return <span className={`size-1.5 rounded-full ${className}`} aria-hidden />;
}

/** Liveness badge for the FastAPI service (GET /api/v1/health). */
export function ApiStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['health'],
    queryFn: () => apiGet<HealthResponse>('/v1/health'),
    refetchInterval: REFRESH_MS,
  });

  return (
    <span role="status" aria-live="polite">
      {isPending ? (
        <Badge tone="gray">
          <Dot className="bg-caption" /> Checking API…
        </Badge>
      ) : isError ? (
        <Badge tone="red" title="GET /api/v1/health failed">
          <Dot className="bg-red-500" /> API offline
        </Badge>
      ) : (
        <Badge tone="green">
          <Dot className="bg-emerald-500" /> API connected v{data.version}
        </Badge>
      )}
    </span>
  );
}
