import { supabase } from '@/integrations/supabase/client';
import { Capacitor } from '@capacitor/core';
import { deviceIdService } from './deviceIdService';

const SESSION_ID_KEY = 'inverso_session_id';
const SESSION_START_KEY = 'inverso_session_start';

interface SessionData {
  sessionId: string;
  deviceId: string;
  startedAt: string;
  lastScreen: string;
  platform: string;
  userId?: string;
}

class SessionTrackingService {
  private currentSession: SessionData | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private isEnding = false;

  async startSession(initialScreen: string = 'unknown'): Promise<void> {
    const deviceId = await deviceIdService.getOrCreateDeviceId();
    const sessionId = crypto.randomUUID();
    const platform = Capacitor.getPlatform();
    const startedAt = new Date().toISOString();

    this.currentSession = {
      sessionId,
      deviceId,
      startedAt,
      lastScreen: initialScreen,
      platform,
    };

    // Store in sessionStorage for persistence across page reloads
    sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    sessionStorage.setItem(SESSION_START_KEY, startedAt);

    console.log('[SessionTracking] Starting session:', sessionId);

    // Send session_start event to edge function
    try {
      await supabase.functions.invoke('user-analytics', {
        body: {
          event_type: 'session_start',
          event_data: {
            session_id: sessionId,
            device_id: deviceId,
            platform,
            screen: initialScreen,
          },
        },
      });
    } catch (error) {
      console.warn('[SessionTracking] Failed to send session_start:', error);
    }

    // Start heartbeat (every 30 seconds)
    this.startHeartbeat();

    // Set up visibility change listener
    this.setupVisibilityListener();
    
    // Set up beforeunload listener for web
    this.setupBeforeUnloadListener();
  }

  updateScreen(screen: string): void {
    if (this.currentSession) {
      this.currentSession.lastScreen = screen;
      console.log('[SessionTracking] Screen updated:', screen);
    }
  }

  setUserId(userId: string): void {
    if (this.currentSession) {
      this.currentSession.userId = userId;
      console.log('[SessionTracking] User ID set:', userId);
    }
  }

  private startHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    this.heartbeatInterval = setInterval(async () => {
      if (this.currentSession && !this.isEnding) {
        try {
          await supabase.functions.invoke('user-analytics', {
            body: {
              event_type: 'session_heartbeat',
              event_data: {
                session_id: this.currentSession.sessionId,
                device_id: this.currentSession.deviceId,
                screen: this.currentSession.lastScreen,
                user_id: this.currentSession.userId,
              },
            },
          });
        } catch (error) {
          console.warn('[SessionTracking] Failed to send heartbeat:', error);
        }
      }
    }, 30000); // 30 seconds
  }

  private setupVisibilityListener(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.endSession('visibility_hidden');
      } else if (document.visibilityState === 'visible') {
        // Resume or start new session when coming back
        if (!this.currentSession) {
          this.startSession(sessionStorage.getItem('inverso_last_screen') || 'unknown');
        }
      }
    });
  }

  private setupBeforeUnloadListener(): void {
    window.addEventListener('beforeunload', () => {
      this.endSession('beforeunload');
    });

    // For iOS/Android app close
    window.addEventListener('pagehide', () => {
      this.endSession('pagehide');
    });
  }

  async endSession(trigger: string = 'manual'): Promise<void> {
    if (!this.currentSession || this.isEnding) {
      return;
    }

    this.isEnding = true;

    // Stop heartbeat
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    const endedAt = new Date().toISOString();
    const startedAt = new Date(this.currentSession.startedAt);
    const durationSeconds = Math.round((new Date(endedAt).getTime() - startedAt.getTime()) / 1000);

    console.log('[SessionTracking] Ending session:', {
      sessionId: this.currentSession.sessionId,
      duration: durationSeconds,
      lastScreen: this.currentSession.lastScreen,
      trigger,
    });

    // Store last screen for potential session resume
    sessionStorage.setItem('inverso_last_screen', this.currentSession.lastScreen);

    // Use sendBeacon for reliability on page close
    const payload = JSON.stringify({
      event_type: 'session_end',
      event_data: {
        session_id: this.currentSession.sessionId,
        device_id: this.currentSession.deviceId,
        platform: this.currentSession.platform,
        screen: this.currentSession.lastScreen,
        user_id: this.currentSession.userId,
        duration_seconds: durationSeconds,
        trigger,
      },
    });

    // Try sendBeacon first (more reliable for page close)
    const url = `https://phfbcfrkdfjkaeneebya.supabase.co/functions/v1/user-analytics`;
    const sent = navigator.sendBeacon(url, new Blob([payload], { type: 'application/json' }));

    if (!sent) {
      // Fallback to regular fetch
      try {
        await supabase.functions.invoke('user-analytics', {
          body: JSON.parse(payload),
        });
      } catch (error) {
        console.warn('[SessionTracking] Failed to send session_end:', error);
      }
    }

    // Clear session data
    sessionStorage.removeItem(SESSION_ID_KEY);
    sessionStorage.removeItem(SESSION_START_KEY);
    this.currentSession = null;
    this.isEnding = false;
  }

  getCurrentSession(): SessionData | null {
    return this.currentSession;
  }
}

export const sessionTrackingService = new SessionTrackingService();
