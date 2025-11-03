import { InvoiceNumber } from '@/invoice/v2/entities/value-objects/invoice-number.vo';

describe('InvoiceNumber Value Object', () => {
    describe('Validación de formato', () => {
        it('debe crear un número de factura válido con formato SERIE-CORRELATIVO', () => {
            // Arrange & Act
            const invoiceNumber = InvoiceNumber.create('F001-00000123');

            // Assert
            expect(invoiceNumber).toBeDefined();
            expect(invoiceNumber.value).toBe('F001-00000123');
        });

        it('debe lanzar error si el número de factura está vacío', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceNumber.create('')).toThrow('Invoice number cannot be empty');
        });

        it('debe lanzar error si el número de factura es null', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceNumber.create(null as any)).toThrow('Invoice number cannot be empty');
        });

        it('debe lanzar error si el número de factura es undefined', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceNumber.create(undefined as any)).toThrow('Invoice number cannot be empty');
        });

        it('debe lanzar error si el número de factura tiene solo espacios', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceNumber.create('   ')).toThrow('Invoice number cannot be empty');
        });

        it('debe lanzar error si no contiene guión separador', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceNumber.create('F00100000123')).toThrow(
                'Invoice number must contain series and correlative (format: SERIE-CORRELATIVO)'
            );
        });

        it('debe lanzar error si la serie está vacía', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceNumber.create('-00000123')).toThrow('Invoice series cannot be empty');
        });

        it('debe lanzar error si el correlativo está vacío', () => {
            // Arrange & Act & Assert
            expect(() => InvoiceNumber.create('F001-')).toThrow('Invoice correlative cannot be empty');
        });
    });

    describe('Validación de longitud', () => {
        it('debe lanzar error si excede 50 caracteres', () => {
            // Arrange
            const longInvoiceNumber = 'F001-' + '0'.repeat(50);

            // Act & Assert
            expect(() => InvoiceNumber.create(longInvoiceNumber)).toThrow(
                'Invoice number cannot exceed 50 characters'
            );
        });

        it('debe aceptar número de factura de exactamente 50 caracteres', () => {
            // Arrange
            const maxLengthInvoice = 'F001-' + '0'.repeat(45); // 5 + 45 = 50

            // Act
            const invoiceNumber = InvoiceNumber.create(maxLengthInvoice);

            // Assert
            expect(invoiceNumber.value).toBe(maxLengthInvoice);
        });

        it('debe aceptar número de factura corto', () => {
            // Arrange & Act
            const invoiceNumber = InvoiceNumber.create('F1-1');

            // Assert
            expect(invoiceNumber.value).toBe('F1-1');
        });
    });

    describe('Extracción de serie y correlativo', () => {
        it('debe extraer la serie correctamente', () => {
            // Arrange
            const invoiceNumber = InvoiceNumber.create('F001-00000123');

            // Act
            const series = invoiceNumber.series;

            // Assert
            expect(series).toBe('F001');
        });

        it('debe extraer el correlativo correctamente', () => {
            // Arrange
            const invoiceNumber = InvoiceNumber.create('F001-00000123');

            // Act
            const correlative = invoiceNumber.correlative;

            // Assert
            expect(correlative).toBe('00000123');
        });

        it('debe manejar número de factura con múltiples guiones', () => {
            // Arrange
            const invoiceNumber = InvoiceNumber.create('F001-001-00000123');

            // Act
            const series = invoiceNumber.series;
            const correlative = invoiceNumber.correlative;

            // Assert
            expect(series).toBe('F001');
            expect(correlative).toBe('001-00000123');
        });

        it('debe extraer serie de factura con formato B###', () => {
            // Arrange
            const invoiceNumber = InvoiceNumber.create('B001-00000456');

            // Act
            const series = invoiceNumber.series;
            const correlative = invoiceNumber.correlative;

            // Assert
            expect(series).toBe('B001');
            expect(correlative).toBe('00000456');
        });
    });

    describe('Comparación de números de factura', () => {
        it('debe retornar true al comparar números de factura iguales', () => {
            // Arrange
            const invoice1 = InvoiceNumber.create('F001-00000123');
            const invoice2 = InvoiceNumber.create('F001-00000123');

            // Act
            const result = invoice1.equals(invoice2);

            // Assert
            expect(result).toBe(true);
        });

        it('debe retornar false al comparar números de factura diferentes', () => {
            // Arrange
            const invoice1 = InvoiceNumber.create('F001-00000123');
            const invoice2 = InvoiceNumber.create('F001-00000456');

            // Act
            const result = invoice1.equals(invoice2);

            // Assert
            expect(result).toBe(false);
        });

        it('debe retornar false al comparar con null', () => {
            // Arrange
            const invoice = InvoiceNumber.create('F001-00000123');

            // Act
            const result = invoice.equals(null as any);

            // Assert
            expect(result).toBe(false);
        });
    });

    describe('Métodos adicionales', () => {
        it('debe retornar el valor completo con toString()', () => {
            // Arrange
            const invoiceNumber = InvoiceNumber.create('F001-00000123');

            // Act
            const result = invoiceNumber.toString();

            // Assert
            expect(result).toBe('F001-00000123');
        });

        it('debe serializar correctamente a JSON', () => {
            // Arrange
            const invoiceNumber = InvoiceNumber.create('F001-00000123');

            // Act
            const result = invoiceNumber.toJSON();

            // Assert
            expect(result).toBe('F001-00000123');
        });
    });

    describe('Formatos comunes de SUNAT', () => {
        it('debe aceptar formato de factura electrónica F###-########', () => {
            // Arrange & Act
            const invoiceNumber = InvoiceNumber.create('F001-00000001');

            // Assert
            expect(invoiceNumber.series).toBe('F001');
            expect(invoiceNumber.correlative).toBe('00000001');
        });

        it('debe aceptar formato de boleta electrónica B###-########', () => {
            // Arrange & Act
            const invoiceNumber = InvoiceNumber.create('B001-00000001');

            // Assert
            expect(invoiceNumber.series).toBe('B001');
            expect(invoiceNumber.correlative).toBe('00000001');
        });

        it('debe aceptar formato de nota de crédito FN##-########', () => {
            // Arrange & Act
            const invoiceNumber = InvoiceNumber.create('FN01-00000001');

            // Assert
            expect(invoiceNumber.series).toBe('FN01');
            expect(invoiceNumber.correlative).toBe('00000001');
        });
    });

    describe('Inmutabilidad', () => {
        it('no debe permitir modificar el valor después de creado', () => {
            // Arrange
            const invoiceNumber = InvoiceNumber.create('F001-00000123');

            // Act & Assert
            expect(() => {
                (invoiceNumber as any).value = 'B001-00000456';
            }).toThrow();
        });
    });
});