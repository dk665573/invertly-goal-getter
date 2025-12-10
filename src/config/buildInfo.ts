// Build verification telemetry
// Update this timestamp on each build to track TestFlight versions
export const BUILD_INFO = {
  BUILD_TIMESTAMP: '2025-12-10T00:00:00Z',
  BUILD_ID: 'v1.1',
  CODE_VERSION: '1.1',
  COMMIT_HASH: 'bulletproof-logging-timeout',
  FEATURES: [
    'revenuecat-capacitor',
    'ultra-defensive-logging',
    'timeout-protection',
    'detailed-console-tracing'
  ]
} as const;
