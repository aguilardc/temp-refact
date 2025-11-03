import { ApiDocsConfig } from '../decorators/api-docs.decorator';

export const CAVALI_API_DOCS = {
  LOGIN: {
    summary: 'Login to Cavali API',
    description: 'Authenticate with Cavali API using preconfigured credentials from environment variables. Requires JWT token and X-API-Key header.',
    successResponse: {
      status: 200,
      description: 'Login successful',
      schema: {
        example: {
          success: true,
          data: { access_token: 'token_here', token_type: 'Bearer' },
          status: 200,
          message: 'Login successful with preconfigured credentials'
        }
      }
    },
    errorResponses: [
      { status: 400, description: 'Bad Request - Missing credentials' },
      { status: 401, description: 'Unauthorized - Invalid credentials or signature' }
    ]
  } as ApiDocsConfig,

  ADD_INVOICE_INFORMATION: {
    summary: 'Add invoice information to Cavali',
    description: 'Send additional invoice information to Cavali API. Requires JWT token, API Key, and Cavali access token.',
    successResponse: {
      status: 200,
      description: 'Información de factura agregada exitosamente',
      schema: {
        example: {
          success: true,
          data: {
            addInvoiceInformationResponse: {
              processId: 12345,
              resultCode: "0",
              message: "Proceso exitoso"
            }
          },
          status: 200,
          message: 'Información de factura agregada exitosamente'
        }
      }
    },
    errorResponses: [
      { status: 400, description: 'Solicitud incorrecta - Formato de datos inválido o campos requeridos faltantes' },
      { status: 401, description: 'No autorizado - Token JWT, API Key o token de acceso de Cavali inválido' },
      { status: 500, description: 'Error interno del servidor - Error al procesar la solicitud' }
    ]
  } as ApiDocsConfig,

  ADD_INVOICE_XML: {
    summary: 'Add invoice XML files to Cavali',
    description: 'Send XML invoice files to Cavali API for processing. Login to Cavali is automatic. Requires JWT token and API Key.',
    successResponse: {
      status: 200,
      description: 'Facturas XML enviadas exitosamente',
      schema: {
        example: {
          success: true,
          data: {
            status: 200,
            response: {
              idProceso: 4374840,
              resultCode: 0,
              message: "El proceso se inicio correctamente"
            }
          },
          status: 200,
          message: 'Facturas XML enviadas exitosamente'
        }
      }
    },
    errorResponses: [
      { status: 400, description: 'Solicitud incorrecta - Formato de datos inválido' },
      { status: 401, description: 'No autorizado - Token JWT o API Key inválido' },
      { status: 500, description: 'Error interno del servidor - Error al procesar la solicitud' }
    ]
  } as ApiDocsConfig,

  PROCESS_INVOICE_FILES: {
    summary: 'Process invoice XML files and send to Cavali',
    description: `
      Upload and process multiple XML invoice files, then send them to Cavali API.
      
      Features:
      - Accepts multiple XML files (max 50 files, 10MB each)
      - Validates XML structure and required fields
      - Extracts data using configurable mappers
      - Applies business rules validation
      - Converts files to base64 and sends to Cavali API
      - Returns detailed error reporting
      - Requires JWT authentication + API Key
      
      Security:
      - JWT token required for authentication
      - API Key required for authorization
      - File type validation (XML only)
      - File size limits enforced (5MB max per file, 50MB total)
      - MIME type validation for XML files
    `,
    successResponse: {
      status: 200,
      description: 'Files processed successfully and sent to Cavali',
      schema: {
        example: {
          success: true,
          status: 200,
          message: 'Processed 2 files. 1 successful, 1 failed. Sent to Cavali successfully.',
          data: {
            totalFiles: 2,
            successfulFiles: 1,
            failedFiles: 1,
            cavaliResponse: {
              idProceso: 4374840,
              resultCode: 0,
              message: "El proceso se inicio correctamente"
            },
            cavaliSuccess: true,
            cavaliError: null,
            results: [
              {
                success: true,
                fileName: '20100055661-01-QC04-2021121.xml',
                data: {
                  invoiceId: 'QC04-2021121',
                  issueDate: '2020-10-29T00:00:00.000Z',
                  supplierName: 'EMPRESA AGROINDUSTRIAL CAYALTI S.A.A.',
                  customerName: 'CASA GRANDE S.A.A.',
                  totalAmount: 1174.02,
                  currency: 'PEN'
                },
                errors: []
              }
            ],
            summary: {
              validFiles: ['20100055661-01-QC04-2021121.xml'],
              invalidFiles: ['invalid_invoice.xml'],
              totalErrors: 1
            }
          }
        }
      }
    },
    errorResponses: [
      { status: 400, description: 'Bad Request - Invalid files or format' },
      { status: 401, description: 'Unauthorized - Invalid JWT or API Key' },
      { status: 413, description: 'Payload Too Large - File size exceeds limit (5MB per file, 50MB total)' }
    ]
  } as ApiDocsConfig,

  PROXY_GET: {
    summary: 'Proxy GET request to Cavali',
    description: 'Make a GET request to any Cavali endpoint through our proxy',
    successResponse: { status: 200, description: 'Request successful' },
    errorResponses: []
  } as ApiDocsConfig,

  PROXY_POST: {
    summary: 'Proxy POST request to Cavali',
    description: 'Make a POST request to any Cavali endpoint through our proxy. Requires JWT token and API Key.',
    successResponse: { status: 200, description: 'Request successful' },
    errorResponses: [
      { status: 401, description: 'Unauthorized - Invalid JWT or API Key' }
    ]
  } as ApiDocsConfig
} as const; 