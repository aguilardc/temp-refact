export interface FileProcessingConfig {
  maxFileSize: number;
  maxFiles: number;
  maxTotalSize: number;
  allowedMimeTypes: string[];
  allowedExtensions: string[];
}

export interface FileProcessingError {
  code: string;
  message: string;
  field?: string;
  line?: number;
  details?: any;
}

export interface FileProcessingResult<T = any> {
  success: boolean;
  fileName: string;
  data?: T;
  validatedData?: any;
  errors: FileProcessingError[];
  s3Key?: string;
  s3Url?: string;
  metadata?: Record<string, any>;
}

export interface S3FileInfo {
  originalName: string;
  s3Key: string;
  s3Url: string;
  size: number;
  uploadedAt: Date;
  validationStatus: 'valid' | 'invalid';
  validationErrors?: string[];
}

export interface FileProcessingResponse<T = any> {
  success: boolean;
  status: number;
  message: string;
  data: {
    totalFiles: number;
    successfulFiles: number;
    failedFiles: number;
    results: FileProcessingResult<T>[];
    s3Files?: S3FileInfo[];
    processingMetadata?: Record<string, any>;
  };
} 