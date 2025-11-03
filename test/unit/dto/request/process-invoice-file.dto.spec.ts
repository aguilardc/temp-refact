import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ProcessInvoiceFileDto } from '@/invoice/v2/dto/request/process-invoice-file.dto';

describe('ProcessInvoiceFileDto', () => {
    describe('Validación de campos requeridos', () => {
        it('debe validar correctamente con datos mínimos válidos', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'cid_abc123',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
            expect(dto.userId).toBe('user_123');
            expect(dto.cid).toBe('cid_abc123');
        });

        it('debe fallar si userId está vacío', async () => {
            // Arrange
            const plainData = {
                userId: '',
                cid: 'cid_123',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].property).toBe('userId');
            expect(errors[0].constraints).toHaveProperty('isNotEmpty');
        });

        it('debe fallar si userId no es string', async () => {
            // Arrange
            const plainData = {
                userId: 12345,
                cid: 'cid_123',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].property).toBe('userId');
        });

        it('debe fallar si cid está vacío', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: '',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            const cidError = errors.find(e => e.property === 'cid');
            expect(cidError).toBeDefined();
        });

        it('debe fallar si faltan campos requeridos', async () => {
            // Arrange
            const plainData = {};

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            const properties = errors.map(e => e.property);
            expect(properties).toContain('userId');
            expect(properties).toContain('cid');
        });
    });

    describe('Validación de campos opcionales', () => {
        it('debe aceptar metadata opcional', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'cid_123',
                metadata: {
                    source: 'api',
                    version: '2.0',
                },
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
            expect(dto.metadata).toEqual({
                source: 'api',
                version: '2.0',
            });
        });

        it('debe aceptar skipCavaliSend como booleano', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'cid_123',
                skipCavaliSend: true,
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
            expect(dto.skipCavaliSend).toBe(true);
        });

        it('debe usar false como default para skipCavaliSend', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'cid_123',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);

            // Assert
            expect(dto.skipCavaliSend).toBe(false);
        });
    });

    describe('Validación de formato de campos', () => {
        it('debe validar que userId tenga formato válido', async () => {
            // Arrange
            const plainData = {
                userId: 'user@123',
                cid: 'cid_123',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0); // Acepta cualquier string no vacío
        });

        it('debe validar que cid tenga longitud mínima', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'ab',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            const cidError = errors.find(e => e.property === 'cid');
            expect(cidError?.constraints).toHaveProperty('minLength');
        });

        it('debe validar que cid no exceda longitud máxima', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'a'.repeat(101),
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            const cidError = errors.find(e => e.property === 'cid');
            expect(cidError?.constraints).toHaveProperty('maxLength');
        });
    });

    describe('Transformaciones', () => {
        it('debe trimear userId', async () => {
            // Arrange
            const plainData = {
                userId: '  user_123  ',
                cid: 'cid_123',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
            expect(dto.userId).toBe('user_123');
        });

        it('debe trimear cid', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: '  cid_123  ',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
            expect(dto.cid).toBe('cid_123');
        });

        it('debe convertir skipCavaliSend a booleano si viene como string', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'cid_123',
                skipCavaliSend: 'true' as any,
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData);

            // Assert
            expect(typeof dto.skipCavaliSend).toBe('boolean');
            expect(dto.skipCavaliSend).toBe(true);
        });
    });

    describe('Sanitización', () => {
        it('debe eliminar propiedades no definidas en el DTO', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'cid_123',
                maliciousField: '<script>alert("xss")</script>',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData, {
                excludeExtraneousValues: true,
            });

            // Assert
            expect((dto as any).maliciousField).toBeUndefined();
        });

        it('debe mantener solo campos permitidos', async () => {
            // Arrange
            const plainData = {
                userId: 'user_123',
                cid: 'cid_123',
                extraField1: 'value1',
                extraField2: 'value2',
            };

            // Act
            const dto = plainToInstance(ProcessInvoiceFileDto, plainData, {
                excludeExtraneousValues: true,
            });

            // Assert
            expect((dto as any).extraField1).toBeUndefined();
            expect((dto as any).extraField2).toBeUndefined();
            expect(dto.userId).toBe('user_123');
            expect(dto.cid).toBe('cid_123');
        });
    });
});