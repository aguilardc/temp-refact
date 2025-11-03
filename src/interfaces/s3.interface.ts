export interface S3UploadResult {
  s3Key: string;
  bucket: string;
  url: string;
  size: number;
} 