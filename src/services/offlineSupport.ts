/**
 * Offline support for IAP functionality
 * Caches subscription status locally for offline access
 */

const CACHE_KEY = 'iap_subscription_cache';
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

interface CachedSubscription {
  isActive: boolean;
  expirationDate: string | null;
  productId: string | null;
  cachedAt: number;
}

export const offlineSupport = {
  /**
   * Cache subscription status for offline access
   */
  cacheSubscriptionStatus(isActive: boolean, expirationDate: string | null, productId: string | null) {
    try {
      const cache: CachedSubscription = {
        isActive,
        expirationDate,
        productId,
        cachedAt: Date.now()
      };
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
      console.log('[Offline] Subscription status cached');
    } catch (error) {
      console.error('[Offline] Failed to cache subscription:', error);
    }
  },

  /**
   * Get cached subscription status (only if online check fails)
   */
  getCachedSubscriptionStatus(): CachedSubscription | null {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (!cached) return null;

      const data: CachedSubscription = JSON.parse(cached);
      const age = Date.now() - data.cachedAt;

      // Check if cache is still valid
      if (age > CACHE_DURATION) {
        console.log('[Offline] Cache expired');
        this.clearCache();
        return null;
      }

      console.log('[Offline] Using cached subscription status', { age: `${Math.round(age / 1000 / 60)} minutes` });
      return data;
    } catch (error) {
      console.error('[Offline] Failed to read cache:', error);
      return null;
    }
  },

  /**
   * Clear cached subscription status
   */
  clearCache() {
    try {
      localStorage.removeItem(CACHE_KEY);
      console.log('[Offline] Cache cleared');
    } catch (error) {
      console.error('[Offline] Failed to clear cache:', error);
    }
  },

  /**
   * Check if device is online
   */
  isOnline(): boolean {
    return navigator.onLine;
  }
};
