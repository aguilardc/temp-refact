export interface SecurityConfig {
  rateLimitUnauthenticated: number;
  rateLimitAuthenticated: number;
  rateLimitWindowMs: number;
  suspiciousActivityLimit: number;
  ipBlockDurationMs: number;
  enablePatternDetection: boolean;
  patternDetectionMultiplier: number;
}

export class SecurityConfigService {
  private static readonly config: SecurityConfig = {
    rateLimitUnauthenticated: parseInt(process.env.RATE_LIMIT_UNAUTHENTICATED || '5'),
    rateLimitAuthenticated: parseInt(process.env.RATE_LIMIT_AUTHENTICATED || '100'),
    rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000'),
    suspiciousActivityLimit: parseInt(process.env.SUSPICIOUS_ACTIVITY_LIMIT || '3'),
    ipBlockDurationMs: parseInt(process.env.IP_BLOCK_DURATION_MS || '900000'),
    enablePatternDetection: process.env.ENABLE_PATTERN_DETECTION !== 'false',
    patternDetectionMultiplier: parseInt(process.env.PATTERN_DETECTION_MULTIPLIER || '2'),
  };

  static getConfig(): SecurityConfig {
    return this.config;
  }

  static logConfiguration(): void {
    console.log('=== SECURITY CONFIGURATION ===');
    console.log(`Rate Limit (Unauthenticated): ${this.config.rateLimitUnauthenticated} req/${this.config.rateLimitWindowMs/1000}s`);
    console.log(`Rate Limit (Authenticated): ${this.config.rateLimitAuthenticated} req/${this.config.rateLimitWindowMs/1000}s`);
    console.log(`Suspicious Activity Limit: ${this.config.suspiciousActivityLimit} attempts`);
    console.log(`IP Block Duration: ${this.config.ipBlockDurationMs/1000}s (${this.config.ipBlockDurationMs/60000} min)`);
    console.log(`Pattern Detection: ${this.config.enablePatternDetection ? 'Enabled' : 'Disabled'}`);
    console.log(`Pattern Detection Multiplier: ${this.config.patternDetectionMultiplier}x`);
    console.log('==============================');
  }

  static isDevelopment(): boolean {
    return process.env.NODE_ENV === 'development';
  }
}
