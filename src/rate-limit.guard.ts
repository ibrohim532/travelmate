import { CanActivate, ExecutionContext, HttpException, Injectable, mixin, type Type } from '@nestjs/common';

/**
 * Bir IP'dan bir daqiqada `limit` tagacha so'rov (har bir route alohida).
 * @nestjs/throttler o'rniga: u CommonJS bo'lib, Vercel'da ishga tushmaydi.
 */
export function RateLimit(limit: number, windowMs = 60_000): Type<CanActivate> {
  @Injectable()
  class RateLimitGuard implements CanActivate {
    private readonly hits = new Map<string, { count: number; resetAt: number }>();

    canActivate(context: ExecutionContext) {
      const { ip } = context.switchToHttp().getRequest<{ ip?: string }>();
      const key = `${context.getClass().name}.${context.getHandler().name}:${ip}`;
      const now = Date.now();
      let entry = this.hits.get(key);
      if (!entry || entry.resetAt <= now) {
        // Xotira cheksiz o'smasin.
        if (this.hits.size > 10_000) this.hits.clear();
        this.hits.set(key, (entry = { count: 0, resetAt: now + windowMs }));
      }
      if (++entry.count > limit) throw new HttpException('Juda ko‘p urinish', 429);
      return true;
    }
  }
  return mixin(RateLimitGuard);
}
