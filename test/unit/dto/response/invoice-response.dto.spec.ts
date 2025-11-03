import { plainToInstance } from 'class-transformer';
import { InvoiceResponseDto } from '@/invoice/v2/dto/response/invoice-response.dto';

describe('InvoiceResponseDto', () => {
    const validInvoiceData = {
        id: 'inv_123',
        number: 'F001-00000123',
        supplierRuc: '20123456789',
        clientRuc: '10987654321',
        clientName: 'John Doe SAC',
        issuedAt: '2025-01-15T10:00:00.000Z',
        subtotal: 100.00,
        tax: 18.00,
        total: 118.00,
        currency: 'PEN',
        status: 'PENDING',
    };

    describe('Transformación de datos', () => {
        it('debe transformar correctamente datos completos', () => {
            // Arrange & Act
            const dto = plainToInstance(InvoiceResponseDto, validInvoiceData);

            // Assert
            expect(dto.id).toBe('inv_123');
            expect(dto.number).toBe('F001-00000123');
            expect(dto.supplierRuc).toBe('20123456789');
            expect(dto.clientRuc).toBe('10987654321');
            expect(dto.clientName).toBe('John Doe SAC');
            expect(dto.issuedAt).toBe('2025-01-15T10:00:00.000Z');
            expect(dto.subtotal).toBe(100.00);
            expect(dto.tax).toBe(18.00);
            expect(dto.total).toBe(118.00);
            expect(dto.currency).toBe('PEN');
            expect(dto.status).toBe('PENDING');
        });

        it('debe transformar datos con campos opcionales', () => {
            // Arrange
            const dataWithOptional = {
                ...validInvoiceData,
                dueDate: '2025-02-15T00:00:00.000Z',
                reference: 'PO-2025-001',
                detraction: 11.80,
                description: 'Servicios de consultoría',
            };

            // Act
            const dto = plainToInstance(InvoiceResponseDto, dataWithOptional);

            // Assert
            expect(dto.dueDate).toBe('2025-02-15T00:00:00.000Z');
            expect(dto.reference).toBe('PO-2025-001');
            expect(dto.detraction).toBe(11.80);
            expect(dto.description).toBe('Servicios de consultoría');
        });

        it('debe manejar campos opcionales undefined', () => {
            // Arrange & Act
            const dto = plainToInstance(InvoiceResponseDto, validInvoiceData);

            // Assert
            expect(dto.dueDate).toBeUndefined();
            expect(dto.reference).toBeUndefined();
            expect(dto.detraction).toBeUndefined();
            expect(dto.description).toBeUndefined();
        });
    });

    describe('Formato de montos', () => {
        it('debe mantener 2 decimales en montos', () => {
            // Arrange
            const data = {
                ...validInvoiceData,
                subtotal: 100.5,
                tax: 18.5,
                total: 119,
            };

            // Act
            const dto = plainToInstance(InvoiceResponseDto, data);

            // Assert
            expect(dto.subtotal).toBe(100.5);
            expect(dto.tax).toBe(18.5);
            expect(dto.total).toBe(119);
        });

        it('debe manejar montos con decimales exactos', () => {
            // Arrange
            const data = {
                ...validInvoiceData,
                subtotal: 99.99,
                tax: 17.99,
                total: 117.98,
            };

            // Act
            const dto = plainToInstance(InvoiceResponseDto, data);

            // Assert
            expect(dto.subtotal).toBe(99.99);
            expect(dto.tax).toBe(17.99);
            expect(dto.total).toBe(117.98);
        });
    });

    describe('Serialización JSON', () => {
        it('debe serializar correctamente a JSON', () => {
            // Arrange
            const dto = plainToInstance(InvoiceResponseDto, validInvoiceData);

            // Act
            const json = JSON.parse(JSON.stringify(dto));

            // Assert
            expect(json).toMatchObject(validInvoiceData);
        });

        it('debe excluir campos undefined en JSON', () => {
            // Arrange
            const dto = plainToInstance(InvoiceResponseDto, validInvoiceData);

            // Act
            const json = JSON.parse(JSON.stringify(dto));

            // Assert
            expect(json).not.toHaveProperty('dueDate');
            expect(json).not.toHaveProperty('reference');
        });
    });

    describe('Estados de factura', () => {
        it('debe aceptar estado PENDING', () => {
            // Arrange
            const data = { ...validInvoiceData, status: 'PENDING' };

            // Act
            const dto = plainToInstance(InvoiceResponseDto, data);

            // Assert
            expect(dto.status).toBe('PENDING');
        });

        it('debe aceptar estado VERIFIED', () => {
            // Arrange
            const data = { ...validInvoiceData, status: 'VERIFIED' };

            // Act
            const dto = plainToInstance(InvoiceResponseDto, data);

            // Assert
            expect(dto.status).toBe('VERIFIED');
        });

        it('debe aceptar estado ERROR', () => {
            // Arrange
            const data = { ...validInvoiceData, status: 'ERROR' };

            // Act
            const dto = plainToInstance(InvoiceResponseDto, data);

            // Assert
            expect(dto.status).toBe('ERROR');
        });
    });

    describe('Exclusión de campos sensibles', () => {
        it('no debe exponer campos internos', () => {
            // Arrange
            const dataWithInternals = {
                ...validInvoiceData,
                _internalId: 'internal_123',
                password: 'secret',
            };

            // Act
            const dto = plainToInstance(InvoiceResponseDto, dataWithInternals, {
                excludeExtraneousValues: true,
            });

            // Assert
            expect((dto as any)._internalId).toBeUndefined();
            expect((dto as any).password).toBeUndefined();
        });
    });
});