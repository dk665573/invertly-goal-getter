// Build verification telemetry
// Update this timestamp on each build to track TestFlight versions
export const BUILD_INFO = {
  BUILD_TIMESTAMP: '2025-10-27T00:15:00Z',
  BUILD_ID: 'v2.1.1-logging-bulletproof',
  CODE_VERSION: '2.1.1',
  COMMIT_HASH: 'bulletproof-logging-timeout',
  FEATURES: [
    'revenuecat-capacitor',
    'ultra-defensive-logging',
    'timeout-protection',
    'detailed-console-tracing'
  ]
} as const;
