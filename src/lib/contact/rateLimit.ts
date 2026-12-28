/**
 * Límite de solicitudes en memoria (ventana deslizante), por dirección IP y global.
 * Compatible con un solo proceso Node. En un despliegue con varias instancias,
 * sustitúyalo por un almacén compartido (Redis, por ejemplo).
 */

export interface RateLimitResult {
  allowed: boolean;
  /** Segundos hasta que la ventana permita un nuevo intento. */
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly global: number[] = [];
  private lastSweep: number;

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly globalLimit = limit * 20,
  ) {
    this.lastSweep = Date.now();
  }

  check(key: string, now: number = Date.now()): RateLimitResult {
    this.sweep(now);
    const since = now - this.windowMs;

    const prune = (timestamps: number[]): number[] => timestamps.filter((t) => t > since);

    const own = prune(this.hits.get(key) ?? []);
    const all = prune(this.global);

    if (own.length >= this.limit || all.length >= this.globalLimit) {
      const oldest = Math.min(own[0] ?? now, all[0] ?? now);
      this.hits.set(key, own);
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000)) };
    }

    own.push(now);
    all.push(now);
    this.hits.set(key, own);
    this.global.splice(0, this.global.length, ...all);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  /** Elimina claves sin actividad reciente para que el mapa no crezca sin límite. */
  private sweep(now: number): void {
    if (now - this.lastSweep < this.windowMs) return;
    this.lastSweep = now;
    const since = now - this.windowMs;
    for (const [key, timestamps] of this.hits) {
      if (!timestamps.some((t) => t > since)) this.hits.delete(key);
    }
  }
}
