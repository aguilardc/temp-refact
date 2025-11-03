import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

export interface ApiDocsConfig {
  summary: string;
  description: string;
  successResponse: {
    status: number;
    description: string;
    schema?: any;
  };
  errorResponses: Array<{
    status: number;
    description: string;
  }>;
}

export function ApiDocs(config: ApiDocsConfig) {
  const decorators = [
    ApiOperation({
      summary: config.summary,
      description: config.description,
    }),
    ApiResponse(config.successResponse),
  ];

  // Agregar respuestas de error
  config.errorResponses.forEach(error => {
    decorators.push(ApiResponse(error));
  });

  return applyDecorators(...decorators);
} 