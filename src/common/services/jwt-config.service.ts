import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class JwtConfigService {
  private readonly logger = new Logger(JwtConfigService.name);
  private _privateKey: string;
  private _publicKey: string;

  constructor(private readonly configService: ConfigService) {
    this.loadKeys();
  }

  private loadKeys(): void {
    try {
      const privateKeyEnv = this.configService.get<string>('JWT_PRIVATE_KEY');
      const publicKeyEnv = this.configService.get<string>('JWT_PUBLIC_KEY');

      if (!privateKeyEnv || !publicKeyEnv) {
        throw new Error('JWT_PRIVATE_KEY and JWT_PUBLIC_KEY environment variables are required');
      }

      this._privateKey = this.formatKey(privateKeyEnv);
      this._publicKey = this.formatKey(publicKeyEnv);
      this.logger.log('JWT keys loaded from environment variables');
      
    } catch (error) {
      this.logger.error('Error loading JWT keys from environment variables:', error);
      throw new Error('Failed to load JWT keys from environment variables');
    }
  }

  private formatKey(key: string): string {
    return key.replace(/\\n/g, '\n').trim();
  }

  get privateKey(): string {
    return this._privateKey;
  }

  get publicKey(): string {
    return this._publicKey;
  }

  get issuer(): string {
    return this.configService.get<string>('JWT_ISSUER') || 'cavali-integration-mediator';
  }

  get audience(): string {
    return this.configService.get<string>('JWT_AUDIENCE') || 'cavali-api-users';
  }

  get expiresIn(): string {
    const expiresIn = this.configService.get<string>('JWT_EXPIRES_IN');
    
    if (!expiresIn) {
      return '100y';
    }

    const validFormats = /^(\d+)(y|years|d|days|h|hours|m|minutes|s|seconds)$/i;
    if (!validFormats.test(expiresIn)) {
      this.logger.warn(`Invalid JWT_EXPIRES_IN format: ${expiresIn}. Using default: 100y`);
      return '100y';
    }

    const match = expiresIn.match(/^(\d+)(y|years)$/i);
    if (match && parseInt(match[1]) > 100) {
      this.logger.warn(`JWT_EXPIRES_IN too large: ${expiresIn}. Using maximum: 100y`);
      return '100y';
    }

    return expiresIn;
  }

  get algorithm(): 'RS256' {
    return 'RS256';
  }

  getSignOptions(): any {
    return {
      algorithm: this.algorithm,
      issuer: this.issuer,
      audience: this.audience,
      expiresIn: this.expiresIn,
    };
  }

  getVerifyOptions(): any {
    return {
      algorithms: [this.algorithm],
      issuer: this.issuer,
      audience: this.audience,
      ignoreExpiration: false,
    };
  }

  validateConfiguration(): void {
    if (!this._privateKey || !this._publicKey) {
      throw new Error('JWT keys are not properly configured');
    }

    if (!this._privateKey.includes('-----BEGIN PRIVATE KEY-----') || 
        !this._publicKey.includes('-----BEGIN PUBLIC KEY-----')) {
      throw new Error('JWT keys are not in the correct PEM format');
    }

    this.logger.log('JWT configuration validated successfully');
  }

  logConfiguration(): void {
    this.logger.log('JWT Configuration:');
    this.logger.log(`- Algorithm: ${this.algorithm}`);
    this.logger.log(`- Issuer: ${this.issuer}`);
    this.logger.log(`- Audience: ${this.audience}`);
    this.logger.log(`- Expires In: ${this.expiresIn}`);
    this.logger.log(`- Private Key: ${this._privateKey ? 'Loaded' : 'Not loaded'}`);
    this.logger.log(`- Public Key: ${this._publicKey ? 'Loaded' : 'Not loaded'}`);
  }
} 