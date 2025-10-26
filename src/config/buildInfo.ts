// Build verification telemetry
// Update this timestamp on each build to track TestFlight versions
export const BUILD_INFO = {
  BUILD_TIMESTAMP: '2025-10-26T23:30:00Z',
  BUILD_ID: 'v2.1.0-diagnostic-logging',
  CODE_VERSION: '2.1.0',
  COMMIT_HASH: 'diagnostic-logging-system',
  FEATURES: [
    'revenuecat-capacitor',
    'comprehensive-logging',
    'error-classification',
    'diagnostics-dashboard'
  ]
} as const;
