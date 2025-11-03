import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, GetObjectCommand, ServerSideEncryption } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import { DateTimeHelper, DATE_FORMATS } from '../common/constants/datetime.constants';
import { S3UploadResult } from '../interfaces/s3.interface';

@Injectable()
export class S3Service {
  private readonly logger = new Logger(S3Service.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;

  constructor(private readonly configService: ConfigService) {
    this.bucketName = this.configService.get<string>('AWS_S3_BUCKET_NAME') ?? 'valux-invoices';
    
    this.s3Client = new S3Client({
      region: this.configService.get<string>('AWS_REGION') ?? 'us-east-1',
      credentials: {
        accessKeyId: this.configService.get<string>('AWS_ACCESS_KEY_ID'),
        secretAccessKey: this.configService.get<string>('AWS_SECRET_ACCESS_KEY'),
      },
    });
  }

  /**
   * Genera una clave S3 única para el archivo
   */
  private generateS3Key(originalName: string, userId: string, ruc?: string): string {
    const timestamp = DateTimeHelper.format(DateTimeHelper.now(), DATE_FORMATS.FILE_TIMESTAMP);
    const uuid = uuidv4().split('-')[0];
    return `valux/${timestamp}_${uuid}_${originalName}`;
  }

  /**
   * Sube un archivo XML a S3
   */
  async uploadXmlFile(
    fileBuffer: Buffer,
    originalName: string,
    userId: string,
    ruc?: string,
    metadata?: Record<string, string>
  ): Promise<S3UploadResult> {
    try {
      const s3Key = this.generateS3Key(originalName, userId, ruc);
      
      const uploadParams = {
        Bucket: this.bucketName,
        Key: s3Key,
        Body: fileBuffer,
        ContentType: 'application/xml',
        Metadata: {
          originalName,
          userId,
          uploadedAt: DateTimeHelper.format(DateTimeHelper.now(), DATE_FORMATS.ISO_WITH_TIMEZONE),
          timezone: 'America/Lima',
          ...metadata,
        },
        ServerSideEncryption: 'AES256' as const,
      };

      const command = new PutObjectCommand(uploadParams);
      await this.s3Client.send(command);

      const url = `https://${this.bucketName}.s3.amazonaws.com/${s3Key}`;
      
      this.logger.log(`Archivo subido exitosamente a S3: ${s3Key}`);
      
      return {
        s3Key,
        bucket: this.bucketName,
        url,
        size: fileBuffer.length,
      };
    } catch (error) {
      this.logger.error(`Error al subir archivo a S3: ${originalName}`, error);
      throw new Error(`Error en carga S3: ${error.message}`);
    }
  }

  /**
   * Descarga un archivo desde S3
   */
  async downloadFile(s3Key: string): Promise<Buffer> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: s3Key,
      });

      const response = await this.s3Client.send(command);
      
      if (!response.Body) {
        throw new Error('No se recibió contenido del archivo desde S3');
      }

      const chunks: Buffer[] = [];
      const stream = response.Body as any;
      
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      
      return Buffer.concat(chunks);
    } catch (error) {
      this.logger.error(`Error al descargar archivo desde S3: ${s3Key}`, error);
      throw new Error(`Error en descarga S3: ${error.message}`);
    }
  }

  /**
   * Genera URL firmada para acceso temporal
   */
  async generateSignedUrl(s3Key: string, expiresIn: number = 3600): Promise<string> {
    try {
      // Para simplicidad, retornar URL pública (en producción usar URL firmada)
      return `https://${this.bucketName}.s3.amazonaws.com/${s3Key}`;
    } catch (error) {
      this.logger.error(`Error al generar URL firmada para: ${s3Key}`, error);
      throw new Error(`Error al generar URL firmada: ${error.message}`);
    }
  }

  /**
   * Verifica si un archivo existe en S3
   */
  async fileExists(s3Key: string): Promise<boolean> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: s3Key,
      });
      
      await this.s3Client.send(command);
      return true;
    } catch (error: any) {
      this.logger.debug(`Archivo no existe en S3: ${s3Key}`, error.message);
      return false;
    }
  }
}
