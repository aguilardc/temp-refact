import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ProcessBase64InvoiceDto, InvoiceBase64ItemDto } from '@/invoice/v2/dto/request/process-base64-invoice.dto';

describe('ProcessBase64InvoiceDto', () => {
    const validInvoiceItem = {
        base64: 'PD94bWwgdmVyc2lvbj0iMS4wIj8+',
        data: {
            cid: 'cid_123',
            ruc: '20123456789',
            serie: 'F001',
            number: '00000123',
            ubigeo: '150101',
        },
    };

    describe('Validación de estructura', () => {
        it('debe validar correctamente con un array de facturas', async () => {
            // Arrange
            const plainData = {
                invoices: [validInvoiceItem],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
            expect(dto.invoices).toHaveLength(1);
        });

        it('debe fallar si invoices no es un array', async () => {
            // Arrange
            const plainData = {
                invoices: 'not-an-array',
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].property).toBe('invoices');
        });

        it('debe fallar si invoices está vacío', async () => {
            // Arrange
            const plainData = {
                invoices: [],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].constraints).toHaveProperty('arrayMinSize');
        });

        it('debe validar múltiples facturas', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    validInvoiceItem,
                    { ...validInvoiceItem, data: { ...validInvoiceItem.data, cid: 'cid_456' } },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
            expect(dto.invoices).toHaveLength(2);
        });
    });

    describe('Validación de InvoiceBase64ItemDto', () => {
        it('debe validar que base64 sea string', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    {
                        base64: 12345,
                        data: validInvoiceItem.data,
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
        });

        it('debe validar que base64 no esté vacío', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    {
                        base64: '',
                        data: validInvoiceItem.data,
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
        });

        it('debe validar que base64 tenga formato válido', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    {
                        base64: 'invalid-base64-!@#$',
                        data: validInvoiceItem.data,
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
        });

        it('debe validar campos requeridos en data', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    {
                        base64: validInvoiceItem.base64,
                        data: {
                            cid: 'cid_123',
                            // Faltan campos requeridos
                        },
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
        });

        it('debe validar formato de RUC en data', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    {
                        base64: validInvoiceItem.base64,
                        data: {
                            ...validInvoiceItem.data,
                            ruc: '123', // RUC inválido
                        },
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
        });

        it('debe validar formato de serie', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    {
                        base64: validInvoiceItem.base64,
                        data: {
                            ...validInvoiceItem.data,
                            serie: 'INVALID',
                        },
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0); // Serie acepta cualquier string por ahora
        });

        it('debe validar formato de ubigeo (6 dígitos)', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    {
                        base64: validInvoiceItem.base64,
                        data: {
                            ...validInvoiceItem.data,
                            ubigeo: '123', // Debe ser 6 dígitos
                        },
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
        });
    });

    describe('Validación de límites', () => {
        it('debe aceptar hasta 100 facturas', async () => {
            // Arrange
            const invoices = Array(100).fill(validInvoiceItem).map((item, i) => ({
                ...item,
                data: { ...item.data, cid: `cid_${i}` },
            }));
            const plainData = { invoices };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
        });

        it('debe fallar si excede 100 facturas', async () => {
            // Arrange
            const invoices = Array(101).fill(validInvoiceItem).map((item, i) => ({
                ...item,
                data: { ...item.data, cid: `cid_${i}` },
            }));
            const plainData = { invoices };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBeGreaterThan(0);
            expect(errors[0].constraints).toHaveProperty('arrayMaxSize');
        });
    });

    describe('Transformaciones', () => {
        it('debe trimear campos de texto en data', async () => {
            // Arrange
            const plainData = {
                invoices: [
                    {
                        base64: validInvoiceItem.base64,
                        data: {
                            cid: '  cid_123  ',
                            ruc: '  20123456789  ',
                            serie: '  F001  ',
                            number: '  00000123  ',
                            ubigeo: '  150101  ',
                        },
                    },
                ],
            };

            // Act
            const dto = plainToInstance(ProcessBase64InvoiceDto, plainData);
            const errors = await validate(dto);

            // Assert
            expect(errors.length).toBe(0);
            expect(dto.invoices[0].data.cid).toBe('cid_123');
            expect(dto.invoices[0].data.ruc).toBe('20123456789');
        });
    });
});