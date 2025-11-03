import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { ValidationError } from './errors';
import { HmacSignatureData, HmacSignatureResult } from '../interfaces/auth.interface';

@Injectable()
export class HmacService {
  private readonly logger = new Logger(HmacService.name);
  private readonly publicKey: string;
  private readonly privateKey: string;
  private readonly algorithm: string;

  constructor(private readonly configService: ConfigService) {
    this.publicKey = this.configService.get<string>('HMAC_PUBLIC_KEY');
    this.privateKey = this.configService.get<string>('HMAC_PRIVATE_KEY');
    this.algorithm = this.configService.get<string>('HMAC_ALGORITHM') ?? 'sha256';

    if (!this.publicKey || !this.privateKey) {
      throw new Error('HMAC keys are not configured properly');
    }
  }

  /**
   * Generate HMAC signature for outgoing requests
   */
  generateSignature(method: string, path: string, body: any = {}): HmacSignatureResult {
    const timestamp = Date.now();
    const nonce = crypto.randomBytes(16).toString('hex');
    const bodyString = typeof body === 'string' ? body : JSON.stringify(body);

    const signatureData: HmacSignatureData = {
      timestamp,
      nonce,
      method: method.toUpperCase(),
      path,
      body: bodyString,
    };

    const dataToSign = this.createSignatureString(signatureData);
    const signature = this.createHmacSignature(dataToSign, this.privateKey);

    this.logger.debug(`Generated signature for ${method} ${path}`);

    return {
      signature,
      timestamp,
      nonce,
    };
  }

  /**
   * Verify HMAC signature for incoming requests
   */
  verifySignature(
    signature: string,
    timestamp: number,
    nonce: string,
    method: string,
    path: string,
    body: any = {}
  ): boolean {
    try {
      // Check timestamp (prevent replay attacks - 5 minutes window)
      const now = Date.now();
      const fiveMinutes = 5 * 60 * 1000;
      if (Math.abs(now - timestamp) > fiveMinutes) {
        this.logger.warn(`Signature timestamp too old or too far in future: ${timestamp}`);
        return false;
      }

      const bodyString = typeof body === 'string' ? body : JSON.stringify(body);

      const signatureData: HmacSignatureData = {
        timestamp,
        nonce,
        method: method.toUpperCase(),
        path,
        body: bodyString,
      };

      const dataToSign = this.createSignatureString(signatureData);
      const expectedSignature = this.createHmacSignature(dataToSign, this.publicKey);

      const isValid = crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expectedSignature, 'hex')
      );

      if (isValid) {
        this.logger.debug(`Signature verified successfully for ${method} ${path}`);
      } else {
        this.logger.warn(`Signature verification failed for ${method} ${path}`);
      }

      return isValid;
    } catch (error) {
      this.logger.error('Error verifying signature:', error);
      return false;
    }
  }

  /**
   * Create the string to be signed
   */
  private createSignatureString(data: HmacSignatureData): string {
    return `${data.method}\n${data.path}\n${data.timestamp}\n${data.nonce}\n${data.body}`;
  }

  /**
   * Create HMAC signature
   */
  private createHmacSignature(data: string, key: string): string {
    return crypto
      .createHmac(this.algorithm, key)
      .update(data, 'utf8')
      .digest('hex');
  }

  /**
   * Get headers for HMAC authentication
   */
  getSignatureHeaders(method: string, path: string, body: any = {}): Record<string, string> {
    const signatureResult = this.generateSignature(method, path, body);

    return {
      'X-Signature': signatureResult.signature,
      'X-Timestamp': signatureResult.timestamp.toString(),
      'X-Nonce': signatureResult.nonce,
      'X-Algorithm': this.algorithm,
    };
  }

  /**
   * Validate signature from headers
   */
  validateSignatureFromHeaders(
    headers: Record<string, any>,
    method: string,
    path: string,
    body: any = {}
  ): boolean {
    const signature = headers['x-signature'] ?? headers['X-Signature'];
    const timestamp = headers['x-timestamp'] ?? headers['X-Timestamp'];
    const nonce = headers['x-nonce'] || headers['X-Nonce'];

    if (!signature || !timestamp || !nonce) {
      throw new ValidationError('Missing required signature headers: X-Signature, X-Timestamp, X-Nonce');
    }

    return this.verifySignature(
      signature,
      parseInt(timestamp, 10),
      nonce,
      method,
      path,
      body
    );
  }
}
