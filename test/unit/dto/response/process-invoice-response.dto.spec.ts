import { plainToInstance } from 'class-transformer';
import {
    ProcessInvoiceResponseDto,
    InvoiceResultDto
} from '@/invoice/v2/dto/response/process-invoice-response.dto';

describe('ProcessInvoiceResponseDto', () => {
    describe('Respuesta exitosa simple', () => {
        it('debe crear respuesta con una factura exitosa', () => {
            // Arrange
            const data = {
                success: true,
                message: 'Facturas procesadas exitosamente',
                processedCount: 1,
                failedCount: 0,
                results: [
                    {
                        cid: 'cid_123',
                        invoiceNumber: 'F001-00000123',
                        status: 'success',
                        invoice: {
                            id: 'inv_123',
                            number: 'F001-00000123',
                            total: 118.00,
                        },
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceResponseDto, data);

            // Assert
            expect(dto.success).toBe(true);
            expect(dto.message).toBe('Facturas procesadas exitosamente');
            expect(dto.processedCount).toBe(1);
            expect(dto.failedCount).toBe(0);
            expect(dto.results).toHaveLength(1);
            expect(dto.results[0].status).toBe('success');
        });

        it('debe calcular correctamente processedCount y failedCount', () => {
            // Arrange
            const data = {
                success: true,
                message: 'Procesamiento completado con errores',
                processedCount: 2,
                failedCount: 1,
                results: [
                    { cid: 'cid_1', status: 'success' },
                    { cid: 'cid_2', status: 'success' },
                    { cid: 'cid_3', status: 'error', error: 'Error en validación' },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceResponseDto, data);

            // Assert
            expect(dto.processedCount).toBe(2);
            expect(dto.failedCount).toBe(1);
            expect(dto.results).toHaveLength(3);
        });
    });

    describe('Respuesta con errores', () => {
        it('debe incluir errores en resultados fallidos', () => {
            // Arrange
            const data = {
                success: false,
                message: 'Algunas facturas fallaron',
                processedCount: 0,
                failedCount: 1,
                results: [
                    {
                        cid: 'cid_123',
                        invoiceNumber: 'F001-00000123',
                        status: 'error',
                        error: 'RUC inválido',
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceResponseDto, data);

            // Assert
            expect(dto.success).toBe(false);
            expect(dto.results[0].status).toBe('error');
            expect(dto.results[0].error).toBe('RUC inválido');
        });

        it('debe manejar múltiples errores', () => {
            // Arrange
            const data = {
                success: false,
                message: 'Todas las facturas fallaron',
                processedCount: 0,
                failedCount: 2,
                results: [
                    {
                        cid: 'cid_1',
                        status: 'error',
                        error: 'XML mal formado',
                    },
                    {
                        cid: 'cid_2',
                        status: 'error',
                        error: 'Monto total no coincide',
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceResponseDto, data);

            // Assert
            expect(dto.failedCount).toBe(2);
            expect(dto.results).toHaveLength(2);
            expect(dto.results.every(r => r.status === 'error')).toBe(true);
        });
    });

    describe('Respuesta mixta (éxitos y errores)', () => {
        it('debe manejar mix de éxitos y errores', () => {
            // Arrange
            const data = {
                success: true,
                message: 'Procesamiento parcialmente exitoso',
                processedCount: 2,
                failedCount: 1,
                results: [
                    {
                        cid: 'cid_1',
                        invoiceNumber: 'F001-00000001',
                        status: 'success',
                        invoice: { id: 'inv_1', total: 100 },
                    },
                    {
                        cid: 'cid_2',
                        invoiceNumber: 'F001-00000002',
                        status: 'success',
                        invoice: { id: 'inv_2', total: 200 },
                    },
                    {
                        cid: 'cid_3',
                        status: 'error',
                        error: 'Formato inválido',
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceResponseDto, data);

            // Assert
            expect(dto.processedCount).toBe(2);
            expect(dto.failedCount).toBe(1);

            const successResults = dto.results.filter(r => r.status === 'success');
            const errorResults = dto.results.filter(r => r.status === 'error');

            expect(successResults).toHaveLength(2);
            expect(errorResults).toHaveLength(1);
        });
    });

    describe('Metadata opcional', () => {
        it('debe incluir metadata cuando está presente', () => {
            // Arrange
            const data = {
                success: true,
                message: 'OK',
                processedCount: 1,
                failedCount: 0,
                results: [],
                metadata: {
                    processingTimeMs: 1234,
                    cavaliSent: true,
                },
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceResponseDto, data);

            // Assert
            expect(dto.metadata).toEqual({
                processingTimeMs: 1234,
                cavaliSent: true,
            });
        });

        it('debe manejar metadata undefined', () => {
            // Arrange
            const data = {
                success: true,
                message: 'OK',
                processedCount: 0,
                failedCount: 0,
                results: [],
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceResponseDto, data);

            // Assert
            expect(dto.metadata).toBeUndefined();
        });
    });

    describe('InvoiceResultDto', () => {
        it('debe transformar resultado exitoso con factura completa', () => {
            // Arrange
            const data = {
                cid: 'cid_123',
                invoiceNumber: 'F001-00000123',
                status: 'success',
                invoice: {
                    id: 'inv_123',
                    number: 'F001-00000123',
                    supplierRuc: '20123456789',
                    total: 118.00,
                    currency: 'PEN',
                },
            };

            // Act
            const dto = plainToInstance(InvoiceResultDto, data);

            // Assert
            expect(dto.cid).toBe('cid_123');
            expect(dto.invoiceNumber).toBe('F001-00000123');
            expect(dto.status).toBe('success');
            expect(dto.invoice).toBeDefined();
            expect(dto.error).toBeUndefined();
        });

        it('debe transformar resultado con error', () => {
            // Arrange
            const data = {
                cid: 'cid_123',
                invoiceNumber: 'F001-00000123',
                status: 'error',
                error: 'Validación fallida: RUC inválido',
            };

            // Act
            const dto = plainToInstance(InvoiceResultDto, data);

            // Assert
            expect(dto.status).toBe('error');
            expect(dto.error).toBe('Validación fallida: RUC inválido');
            expect(dto.invoice).toBeUndefined();
        });
    });

    describe('Serialización JSON', () => {
        it('debe serializar correctamente respuesta completa', () => {
            // Arrange
            const data = {
                success: true,
                message: 'OK',
                processedCount: 1,
                failedCount: 0,
                results: [
                    {
                        cid: 'cid_123',
                        status: 'success',
                    },
                ],
            };
            const dto = plainToInstance(ProcessInvoiceResponseDto, data);

            // Act
            const json = JSON.parse(JSON.stringify(dto));

            // Assert
            expect(json.success).toBe(true);
            expect(json.results).toHaveLength(1);
        });
    });
});