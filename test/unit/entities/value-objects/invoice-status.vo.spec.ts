import { InvoiceStatus } from '@/invoice/v2/entities/value-objects/invoice-status.vo';

describe('InvoiceStatus Value Object', () => {
    describe('Creación de estados', () => {
        it('debe crear un estado PENDING', () => {
            // Arrange & Act
            const status = InvoiceStatus.pending();

            // Assert
            expect(status).toBeDefined();
            expect(status.value).toBe('PENDING');
            expect(status.isPending()).toBe(true);
            expect(status.isVerified()).toBe(false);
            expect(status.isError()).toBe(false);
        });

        it('debe crear un estado VERIFIED', () => {
            // Arrange & Act
            const status = InvoiceStatus.verified();

            // Assert
            expect(status.value).toBe('VERIFIED');
            expect(status.isPending()).toBe(false);
            expect(status.isVerified()).toBe(true);
            expect(status.isError()).toBe(false);
        });

        it('debe crear un estado ERROR sin mensaje', () => {
            // Arrange & Act
            const status = InvoiceStatus.error();

            // Assert
            expect(status.value).toBe('ERROR');
            expect(status.isPending()).toBe(false);
            expect(status.isVerified()).toBe(false);
            expect(status.isError()).toBe(true);
            expect(status.errorReason).toBeUndefined();
        });

        it('debe crear un estado ERROR con mensaje de error', () => {
            // Arrange
            const errorMessage = 'Validation failed: invalid RUC';

            // Act
            const status = InvoiceStatus.error(errorMessage);

            // Assert
            expect(status.value).toBe('ERROR');
            expect(status.isError()).toBe(true);
            expect(status.errorReason).toBe(errorMessage);
        });
    });

    describe('Validación de estados', () => {
        it('debe identificar correctamente el estado PENDING', () => {
            // Arrange
            const status = InvoiceStatus.pending();

            // Act & Assert
            expect(status.isPending()).toBe(true);
            expect(status.isVerified()).toBe(false);
            expect(status.isError()).toBe(false);
        });

        it('debe identificar correctamente el estado VERIFIED', () => {
            // Arrange
            const status = InvoiceStatus.verified();

            // Act & Assert
            expect(status.isPending()).toBe(false);
            expect(status.isVerified()).toBe(true);
            expect(status.isError()).toBe(false);
        });

        it('debe identificar correctamente el estado ERROR', () => {
            // Arrange
            const status = InvoiceStatus.error('Some error');

            // Act & Assert
            expect(status.isPending()).toBe(false);
            expect(status.isVerified()).toBe(false);
            expect(status.isError()).toBe(true);
        });
    });

    describe('Transiciones de estado válidas', () => {
        it('debe permitir transición de PENDING a VERIFIED', () => {
            // Arrange
            const status = InvoiceStatus.pending();

            // Act
            const newStatus = status.transitionTo('VERIFIED');

            // Assert
            expect(newStatus.isVerified()).toBe(true);
        });

        it('debe permitir transición de PENDING a ERROR', () => {
            // Arrange
            const status = InvoiceStatus.pending();

            // Act
            const newStatus = status.transitionTo('ERROR', 'Processing failed');

            // Assert
            expect(newStatus.isError()).toBe(true);
            expect(newStatus.errorReason).toBe('Processing failed');
        });

        it('debe permitir transición de ERROR a PENDING (reintento)', () => {
            // Arrange
            const status = InvoiceStatus.error('Previous error');

            // Act
            const newStatus = status.transitionTo('PENDING');

            // Assert
            expect(newStatus.isPending()).toBe(true);
            expect(newStatus.errorReason).toBeUndefined();
        });
    });

    describe('Transiciones de estado inválidas', () => {
        it('debe lanzar error al intentar transición de VERIFIED a PENDING', () => {
            // Arrange
            const status = InvoiceStatus.verified();

            // Act & Assert
            expect(() => status.transitionTo('PENDING')).toThrow(
                'Invalid state transition from VERIFIED to PENDING'
            );
        });

        it('debe lanzar error al intentar transición de VERIFIED a ERROR', () => {
            // Arrange
            const status = InvoiceStatus.verified();

            // Act & Assert
            expect(() => status.transitionTo('ERROR')).toThrow(
                'Invalid state transition from VERIFIED to ERROR'
            );
        });

        it('debe lanzar error con estado inválido', () => {
            // Arrange
            const status = InvoiceStatus.pending();

            // Act & Assert
            expect(() => status.transitionTo('INVALID_STATE' as any)).toThrow(
                'Invalid target state: INVALID_STATE'
            );
        });
    });

    describe('Comparación de estados', () => {
        it('debe retornar true al comparar estados iguales', () => {
            // Arrange
            const status1 = InvoiceStatus.pending();
            const status2 = InvoiceStatus.pending();

            // Act
            const result = status1.equals(status2);

            // Assert
            expect(result).toBe(true);
        });

        it('debe retornar false al comparar estados diferentes', () => {
            // Arrange
            const status1 = InvoiceStatus.pending();
            const status2 = InvoiceStatus.verified();

            // Act
            const result = status1.equals(status2);

            // Assert
            expect(result).toBe(false);
        });

        it('debe comparar estados ERROR sin importar el mensaje de error', () => {
            // Arrange
            const status1 = InvoiceStatus.error('Error 1');
            const status2 = InvoiceStatus.error('Error 2');

            // Act
            const result = status1.equals(status2);

            // Assert
            expect(result).toBe(true); // Ambos son ERROR
        });

        it('debe retornar false al comparar con null', () => {
            // Arrange
            const status = InvoiceStatus.pending();

            // Act
            const result = status.equals(null as any);

            // Assert
            expect(result).toBe(false);
        });
    });

    describe('Métodos de utilidad', () => {
        it('debe retornar el valor del estado con toString()', () => {
            // Arrange
            const status = InvoiceStatus.verified();

            // Act
            const result = status.toString();

            // Assert
            expect(result).toBe('VERIFIED');
        });

        it('debe serializar correctamente a JSON sin error', () => {
            // Arrange
            const status = InvoiceStatus.pending();

            // Act
            const json = status.toJSON();

            // Assert
            expect(json).toEqual({
                value: 'PENDING',
                errorReason: undefined,
            });
        });

        it('debe serializar correctamente a JSON con error', () => {
            // Arrange
            const status = InvoiceStatus.error('Validation failed');

            // Act
            const json = status.toJSON();

            // Assert
            expect(json).toEqual({
                value: 'ERROR',
                errorReason: 'Validation failed',
            });
        });
    });

    describe('Estados permitidos', () => {
        it('debe tener exactamente 3 estados válidos', () => {
            // Arrange & Act
            const pending = InvoiceStatus.pending();
            const verified = InvoiceStatus.verified();
            const error = InvoiceStatus.error();

            // Assert
            expect(pending.value).toBe('PENDING');
            expect(verified.value).toBe('VERIFIED');
            expect(error.value).toBe('ERROR');
        });
    });

    describe('Inmutabilidad', () => {
        it('no debe permitir modificar el valor después de creado', () => {
            // Arrange
            const status = InvoiceStatus.pending();

            // Act & Assert
            expect(() => {
                (status as any).value = 'VERIFIED';
            }).toThrow();
        });

        it('las transiciones deben retornar nuevas instancias', () => {
            // Arrange
            const originalStatus = InvoiceStatus.pending();

            // Act
            const newStatus = originalStatus.transitionTo('VERIFIED');

            // Assert
            expect(newStatus).not.toBe(originalStatus);
            expect(originalStatus.isPending()).toBe(true); // Original no modificado
            expect(newStatus.isVerified()).toBe(true);
        });
    });

    describe('Casos especiales', () => {
        it('debe manejar mensajes de error largos', () => {
            // Arrange
            const longError = 'A'.repeat(500);

            // Act
            const status = InvoiceStatus.error(longError);

            // Assert
            expect(status.errorReason).toBe(longError);
        });

        it('debe manejar mensajes de error con caracteres especiales', () => {
            // Arrange
            const specialError = 'Error: XML parsing failed @ line 10 & column 5 <tag>';

            // Act
            const status = InvoiceStatus.error(specialError);

            // Assert
            expect(status.errorReason).toBe(specialError);
        });
    });
});