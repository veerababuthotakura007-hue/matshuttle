/**
 * Lightweight sliding-window rate limiter per socket connection
 * to protect the server from spam / flooding.
 */
export class SocketRateLimiter {
  private buckets = new Map<string, number[]>();

  public allow(socketId: string, eventKey: string, maxEvents: number, windowMs: number): boolean {
    const key = `${socketId}:${eventKey}`;
    const now = Date.now();
    const history = this.buckets.get(key) ?? [];
    const cutoff = now - windowMs;
    const pruned = history.filter((t) => t > cutoff);
    if (pruned.length >= maxEvents) {
      this.buckets.set(key, pruned);
      return false;
    }
    pruned.push(now);
    this.buckets.set(key, pruned);
    return true;
  }

  public clearSocket(socketId: string): void {
    const prefix = `${socketId}:`;
    for (const key of this.buckets.keys()) {
      if (key.startsWith(prefix)) {
        this.buckets.delete(key);
      }
    }
  }
}
