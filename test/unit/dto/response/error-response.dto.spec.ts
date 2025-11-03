import { plainToInstance } from 'class-transformer';
import { ErrorResponseDto } from '@/invoice/v2/dto/response/error-response.dto';

describe('ErrorResponseDto', () => {
    describe('Errores básicos', () => {
        it('debe crear respuesta de error simple', () => {
            // Arrange
            const data = {
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Los datos proporcionados no son válidos',
                },
            };

            // Act
            const dto = plainToInstance(ErrorResponseDto, data);

            // Assert
            expect(dto.success).toBe(false);
            expect(dto.error.code).toBe('VALIDATION_ERROR');
            expect(dto.error.message).toBe('Los datos proporcionados no son válidos');
        });

        it('debe incluir timestamp', () => {
            // Arrange
            const now = new Date().toISOString();
            const data = {
                success: false,
                error: {
                    code: 'SERVER_ERROR',
                    message: 'Error interno',
                },
                timestamp: now,
            };

            // Act
            const dto = plainToInstance(ErrorResponseDto, data);

            // Assert
            expect(dto.timestamp).toBe(now);
        });
    });

    describe('Errores con detalles', () => {
        it('debe incluir detalles de validación', () => {
            // Arrange
            const data = {
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Errores de validación',
                    details: [
                        { field: 'userId', message: 'userId es requerido' },
                        { field: 'cid', message: 'cid debe tener al menos 3 caracteres' },
                    ],
                },
            };

            // Act
            const dto = plainToInstance(ErrorResponseDto, data);

            // Assert
            expect(dto.error.details).toHaveLength(2);
            expect(dto.error.details[0].field).toBe('userId');
            expect(dto.error.details[1].field).toBe('cid');
        });

        it('debe manejar detalles undefined', () => {
            // Arrange
            const data = {
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'Recurso no encontrado',
                },
            };

            // Act
            const dto = plainToInstance(ErrorResponseDto, data);

            // Assert
            expect(dto.error.details).toBeUndefined();
        });
    });

    describe('Códigos de error', () => {
        const errorCodes = [
            'VALIDATION_ERROR',
            'XML_PARSE_ERROR',
            'BUSINESS_RULE_ERROR',
            'CAVALI_ERROR',
            'NOT_FOUND',
            'UNAUTHORIZED',
            'SERVER_ERROR',
        ];

        errorCodes.forEach(code => {
            it(`debe aceptar código de error ${code}`, () => {
                // Arrange
                const data = {
                    success: false,
                    error: {
                        code,
                        message: `Error de tipo ${code}`,
                    },
                };

                // Act
                const dto = plainToInstance(ErrorResponseDto, data);

                // Assert
                expect(dto.error.code).toBe(code);
            });
        });
    });

    describe('Path y requestId', () => {
        it('debe incluir path de la petición', () => {
            // Arrange
            const data = {
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'Endpoint no encontrado',
                },
                path: '/api/v2/invoices/process',
            };

            // Act
            const dto = plainToInstance(ErrorResponseDto, data);

            // Assert
            expect(dto.path).toBe('/api/v2/invoices/process');
        });

        it('debe incluir requestId para trazabilidad', () => {
            // Arrange
            const data = {
                success: false,
                error: {
                    code: 'SERVER_ERROR',
                    message: 'Error inesperado',
                },
                requestId: 'req_abc123',
            };

            // Act
            const dto = plainToInstance(ErrorResponseDto, data);

            // Assert
            expect(dto.requestId).toBe('req_abc123');
        });
    });

    describe('Serialización JSON', () => {
        it('debe serializar correctamente a JSON', () => {
            // Arrange
            const data = {
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Error',
                    details: [{ field: 'test', message: 'Test error' }],
                },
                timestamp: '2025-01-15T10:00:00.000Z',
            };
            const dto = plainToInstance(ErrorResponseDto, data);

            // Act
            const json = JSON.parse(JSON.stringify(dto));

            // Assert
            expect(json.success).toBe(false);
            expect(json.error.code).toBe('VALIDATION_ERROR');
            expect(json.error.details).toHaveLength(1);
        });
    });
});