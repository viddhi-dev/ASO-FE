// Response shapes of the FastAPI service (/api/v1).

/** GET /api/v1/health (liveness). */
export interface HealthResponse {
  status: 'ok';
  version: string;
}

export type ReadinessCheck = 'database' | 'redis' | 'storage';

/** GET /api/v1/health/ready: 200 when all checks pass, 503 "degraded" otherwise. */
export interface ReadinessResponse {
  status: 'ok' | 'degraded';
  checks: Record<ReadinessCheck, string>;
}
