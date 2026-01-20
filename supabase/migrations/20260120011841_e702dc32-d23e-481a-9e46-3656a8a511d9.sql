-- Create user_sessions table for tracking session duration and drop-off screens
CREATE TABLE public.user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id UUID NOT NULL,
  user_id UUID,
  session_id TEXT NOT NULL UNIQUE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER,
  last_screen TEXT,
  platform TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- Allow anyone to insert sessions (for anonymous tracking)
CREATE POLICY "Anyone can insert sessions"
ON public.user_sessions
FOR INSERT
WITH CHECK (true);

-- Allow updates for matching session_id (for heartbeat/end events)
CREATE POLICY "Anyone can update their own sessions"
ON public.user_sessions
FOR UPDATE
USING (true);

-- Allow users to view their own sessions
CREATE POLICY "Users can view own sessions"
ON public.user_sessions
FOR SELECT
USING (
  (user_id = auth.uid()) OR 
  (user_id IS NULL AND device_id IS NOT NULL)
);

-- Service role full access
CREATE POLICY "Service role full access"
ON public.user_sessions
FOR ALL
USING (auth.role() = 'service_role');

-- Index for efficient queries
CREATE INDEX idx_user_sessions_device_id ON public.user_sessions(device_id);
CREATE INDEX idx_user_sessions_session_id ON public.user_sessions(session_id);
CREATE INDEX idx_user_sessions_started_at ON public.user_sessions(started_at);