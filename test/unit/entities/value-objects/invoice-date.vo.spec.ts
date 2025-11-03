import { InvoiceDate } from '@/invoice/v2/entities/value-objects/invoice-date.vo';

describe('InvoiceDate Value Object', () => {
    describe('Creación de instancia', () => {
        it('debe crear una fecha válida desde un Date', () => {
            // Arrange
            const date = new Date('2025-01-15');

            // Act
            const invoiceDate = InvoiceDate.create(date);

            // Assert
            expect(invoiceDate).toBeDefined();
            expect(invoiceDate.toDate()).toEqual(date);
        });

        it('debe crear una fecha válida desde un string ISO', () => {
            // Arrange
            const isoString = '2025-01-15T10:30:00.000Z';

            // Act
            const invoiceDate = InvoiceDate.fromISOString(isoString);

            // Assert
            expect(invoiceDate).toBeDefined();
            expect(invoiceDate.toISOString()).toBe(isoString);
        });

        it('debe lanzar error si la fecha es inválida', () => {
            // Arrange
            const invalidDate = new Date('invalid');

            // Act & Assert
            expect(() => InvoiceDate.create(invalidDate)).toThrow('Invalid date provided');
        });

        it('debe lanzar error si la fecha es null', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceDate.create(null as any)).toThrow('Date cannot be null or undefined');
        });

        it('debe lanzar error si la fecha es undefined', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceDate.create(undefined as any)).toThrow('Date cannot be null or undefined');
        });
    });

    describe('Creación desde string ISO', () => {
        it('debe crear fecha desde string ISO válido', () => {
            // Arrange
            const isoString = '2025-10-28T00:00:00.000Z';

            // Act
            const invoiceDate = InvoiceDate.fromISOString(isoString);

            // Assert
            expect(invoiceDate.toISOString()).toBe(isoString);
        });

        it('debe lanzar error con string ISO inválido', () => {
            // Arrange
            const invalidISO = 'not-a-date';

            // Act & Assert
            expect(() => InvoiceDate.fromISOString(invalidISO)).toThrow('Invalid ISO string provided');
        });
    });

    describe('Comparaciones de fechas', () => {
        it('debe identificar si una fecha es antes que otra (isBefore)', () => {
            // Arrange
            const date1 = InvoiceDate.create(new Date('2025-01-15'));
            const date2 = InvoiceDate.create(new Date('2025-01-20'));

            // Act
            const result = date1.isBefore(date2);

            // Assert
            expect(result).toBe(true);
        });

        it('debe retornar false si la fecha no es antes (isBefore)', () => {
            // Arrange
            const date1 = InvoiceDate.create(new Date('2025-01-20'));
            const date2 = InvoiceDate.create(new Date('2025-01-15'));

            // Act
            const result = date1.isBefore(date2);

            // Assert
            expect(result).toBe(false);
        });

        it('debe identificar si una fecha es después que otra (isAfter)', () => {
            // Arrange
            const date1 = InvoiceDate.create(new Date('2025-01-20'));
            const date2 = InvoiceDate.create(new Date('2025-01-15'));

            // Act
            const result = date1.isAfter(date2);

            // Assert
            expect(result).toBe(true);
        });

        it('debe retornar false si la fecha no es después (isAfter)', () => {
            // Arrange
            const date1 = InvoiceDate.create(new Date('2025-01-15'));
            const date2 = InvoiceDate.create(new Date('2025-01-20'));

            // Act
            const result = date1.isAfter(date2);

            // Assert
            expect(result).toBe(false);
        });

        it('debe identificar fechas iguales con equals()', () => {
            // Arrange
            const date1 = InvoiceDate.create(new Date('2025-01-15T10:30:00'));
            const date2 = InvoiceDate.create(new Date('2025-01-15T10:30:00'));

            // Act
            const result = date1.equals(date2);

            // Assert
            expect(result).toBe(true);
        });

        it('debe identificar fechas diferentes con equals()', () => {
            // Arrange
            const date1 = InvoiceDate.create(new Date('2025-01-15'));
            const date2 = InvoiceDate.create(new Date('2025-01-20'));

            // Act
            const result = date1.equals(date2);

            // Assert
            expect(result).toBe(false);
        });

        it('debe retornar false al comparar con null', () => {
            // Arrange
            const date = InvoiceDate.create(new Date('2025-01-15'));

            // Act
            const result = date.equals(null as any);

            // Assert
            expect(result).toBe(false);
        });
    });

    describe('Formato ISO', () => {
        it('debe retornar string en formato ISO con toISOString()', () => {
            // Arrange
            const date = new Date('2025-01-15T10:30:00.000Z');
            const invoiceDate = InvoiceDate.create(date);

            // Act
            const isoString = invoiceDate.toISOString();

            // Assert
            expect(isoString).toBe('2025-01-15T10:30:00.000Z');
        });

        it('debe mantener la hora al convertir a ISO', () => {
            // Arrange
            const date = new Date('2025-10-28T15:45:30.500Z');
            const invoiceDate = InvoiceDate.create(date);

            // Act
            const isoString = invoiceDate.toISOString();

            // Assert
            expect(isoString).toBe('2025-10-28T15:45:30.500Z');
        });
    });

    describe('Conversión a Date', () => {
        it('debe retornar un objeto Date con toDate()', () => {
            // Arrange
            const originalDate = new Date('2025-01-15');
            const invoiceDate = InvoiceDate.create(originalDate);

            // Act
            const result = invoiceDate.toDate();

            // Assert
            expect(result).toBeInstanceOf(Date);
            expect(result.getTime()).toBe(originalDate.getTime());
        });

        it('debe retornar una nueva instancia de Date (no la original)', () => {
            // Arrange
            const originalDate = new Date('2025-01-15');
            const invoiceDate = InvoiceDate.create(originalDate);

            // Act
            const result = invoiceDate.toDate();

            // Assert
            expect(result).not.toBe(originalDate);
            expect(result.getTime()).toBe(originalDate.getTime());
        });
    });

    describe('Formato de solo fecha (YYYY-MM-DD)', () => {
        it('debe retornar formato YYYY-MM-DD con toDateString()', () => {
            // Arrange
            const date = new Date('2025-01-15T10:30:00.000Z');
            const invoiceDate = InvoiceDate.create(date);

            // Act
            const dateString = invoiceDate.toDateString();

            // Assert
            expect(dateString).toBe('2025-01-15');
        });

        it('debe ignorar la hora en toDateString()', () => {
            // Arrange
            const date1 = new Date('2025-01-15T08:00:00.000Z');
            const date2 = new Date('2025-01-15T20:00:00.000Z');
            const invoiceDate1 = InvoiceDate.create(date1);
            const invoiceDate2 = InvoiceDate.create(date2);

            // Act
            const dateString1 = invoiceDate1.toDateString();
            const dateString2 = invoiceDate2.toDateString();

            // Assert
            expect(dateString1).toBe(dateString2);
            expect(dateString1).toBe('2025-01-15');
        });
    });

    describe('Métodos de utilidad', () => {
        it('debe retornar string ISO con toString()', () => {
            // Arrange
            const date = new Date('2025-01-15T10:30:00.000Z');
            const invoiceDate = InvoiceDate.create(date);

            // Act
            const result = invoiceDate.toString();

            // Assert
            expect(result).toBe('2025-01-15T10:30:00.000Z');
        });

        it('debe serializar correctamente a JSON', () => {
            // Arrange
            const date = new Date('2025-01-15T10:30:00.000Z');
            const invoiceDate = InvoiceDate.create(date);

            // Act
            const json = invoiceDate.toJSON();

            // Assert
            expect(json).toBe('2025-01-15T10:30:00.000Z');
        });
    });

    describe('Casos límite', () => {
        it('debe manejar fechas muy antiguas', () => {
            // Arrange
            const oldDate = new Date('1900-01-01');

            // Act
            const invoiceDate = InvoiceDate.create(oldDate);

            // Assert
            expect(invoiceDate.toDateString()).toBe('1900-01-01');
        });

        it('debe manejar fechas futuras', () => {
            // Arrange
            const futureDate = new Date('2099-12-31');

            // Act
            const invoiceDate = InvoiceDate.create(futureDate);

            // Assert
            expect(invoiceDate.toDateString()).toBe('2099-12-31');
        });

        it('debe manejar cambios de año', () => {
            // Arrange
            const date1 = InvoiceDate.create(new Date('2024-12-31'));
            const date2 = InvoiceDate.create(new Date('2025-01-01'));

            // Act
            const isBefore = date1.isBefore(date2);

            // Assert
            expect(isBefore).toBe(true);
        });
    });

    describe('Inmutabilidad', () => {
        it('no debe permitir modificar la fecha después de creada', () => {
            // Arrange
            const invoiceDate = InvoiceDate.create(new Date('2025-01-15'));

            // Act & Assert
            expect(() => {
                (invoiceDate as any).date = new Date('2025-01-20');
            }).toThrow();
        });

        it('toDate() debe retornar una copia, no la referencia original', () => {
            // Arrange
            const invoiceDate = InvoiceDate.create(new Date('2025-01-15'));
            const dateResult = invoiceDate.toDate();

            // Act
            dateResult.setFullYear(2099);

            // Assert
            expect(invoiceDate.toDateString()).toBe('2025-01-15');
        });
    });
});