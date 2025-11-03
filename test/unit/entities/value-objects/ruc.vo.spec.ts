import { RUC } from '@/invoice/v2/entities/value-objects/ruc.vo';

describe('RUC Value Object', () => {
    describe('Validación de formato', () => {
        it('debe crear un RUC válido con 11 dígitos', () => {
            // Arrange & Act
            const ruc = RUC.create('20123456789');

            // Assert
            expect(ruc).toBeDefined();
            expect(ruc.value).toBe('20123456789');
        });

        it('debe lanzar error si el RUC está vacío', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('')).toThrow('RUC cannot be empty');
        });

        it('debe lanzar error si el RUC es null', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create(null as any)).toThrow('RUC cannot be empty');
        });

        it('debe lanzar error si el RUC es undefined', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create(undefined as any)).toThrow('RUC cannot be empty');
        });

        it('debe lanzar error si el RUC tiene solo espacios', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('   ')).toThrow('RUC cannot be empty');
        });
    });

    describe('Validación de 11 dígitos', () => {
        it('debe lanzar error si el RUC tiene menos de 11 dígitos', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('2012345678')).toThrow('RUC must have exactly 11 digits');
        });

        it('debe lanzar error si el RUC tiene más de 11 dígitos', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('201234567890')).toThrow('RUC must have exactly 11 digits');
        });

        it('debe aceptar RUC con exactamente 11 dígitos', () => {
            // Arrange & Act
            const ruc = RUC.create('10123456789');

            // Assert
            expect(ruc.value).toBe('10123456789');
        });
    });

    describe('Validación de solo números', () => {
        it('debe lanzar error si el RUC contiene letras', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('2012345678A')).toThrow('RUC must contain only digits');
        });

        it('debe lanzar error si el RUC contiene caracteres especiales', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('20123456-89')).toThrow('RUC must contain only digits');
        });

        it('debe lanzar error si el RUC contiene espacios', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('201234 56789')).toThrow('RUC must contain only digits');
        });

        it('debe aceptar RUC con solo dígitos numéricos', () => {
            // Arrange & Act
            const ruc = RUC.create('15987654321');

            // Assert
            expect(ruc.value).toBe('15987654321');
        });
    });

    describe('Validación de prefijos válidos', () => {
        it('debe aceptar RUC que empiece con 10', () => {
            // Arrange & Act
            const ruc = RUC.create('10123456789');

            // Assert
            expect(ruc.value).toBe('10123456789');
        });

        it('debe aceptar RUC que empiece con 15', () => {
            // Arrange & Act
            const ruc = RUC.create('15123456789');

            // Assert
            expect(ruc.value).toBe('15123456789');
        });

        it('debe aceptar RUC que empiece con 16', () => {
            // Arrange & Act
            const ruc = RUC.create('16123456789');

            // Assert
            expect(ruc.value).toBe('16123456789');
        });

        it('debe aceptar RUC que empiece con 17', () => {
            // Arrange & Act
            const ruc = RUC.create('17123456789');

            // Assert
            expect(ruc.value).toBe('17123456789');
        });

        it('debe aceptar RUC que empiece con 20', () => {
            // Arrange & Act
            const ruc = RUC.create('20123456789');

            // Assert
            expect(ruc.value).toBe('20123456789');
        });

        it('debe lanzar error si el RUC empieza con 11', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('11123456789')).toThrow(
                'RUC must start with 10, 15, 16, 17, or 20'
            );
        });

        it('debe lanzar error si el RUC empieza con 99', () => {
            // Arrange & Act & Assert
            expect(() => RUC.create('99123456789')).toThrow(
                'RUC must start with 10, 15, 16, 17, or 20'
            );
        });
    });

    describe('Comparación de RUCs', () => {
        it('debe retornar true al comparar RUCs iguales', () => {
            // Arrange
            const ruc1 = RUC.create('20123456789');
            const ruc2 = RUC.create('20123456789');

            // Act
            const result = ruc1.equals(ruc2);

            // Assert
            expect(result).toBe(true);
        });

        it('debe retornar false al comparar RUCs diferentes', () => {
            // Arrange
            const ruc1 = RUC.create('20123456789');
            const ruc2 = RUC.create('20987654321');

            // Act
            const result = ruc1.equals(ruc2);

            // Assert
            expect(result).toBe(false);
        });
    });

    describe('Métodos adicionales', () => {
        it('debe retornar el valor como string con toString()', () => {
            // Arrange
            const ruc = RUC.create('20123456789');

            // Act
            const result = ruc.toString();

            // Assert
            expect(result).toBe('20123456789');
        });

        it('debe retornar el tipo de contribuyente para RUC con prefijo 10 (DNI)', () => {
            // Arrange
            const ruc = RUC.create('10123456789');

            // Act
            const contributorType = ruc.contributorType;

            // Assert
            expect(contributorType).toBe('DNI');
        });

        it('debe retornar el tipo de contribuyente para RUC con prefijo 20 (Persona Jurídica)', () => {
            // Arrange
            const ruc = RUC.create('20123456789');

            // Act
            const contributorType = ruc.contributorType;

            // Assert
            expect(contributorType).toBe('RUC - Persona Jurídica');
        });

        it('debe formatear el RUC correctamente con toFormattedString()', () => {
            // Arrange
            const ruc = RUC.create('20123456789');

            // Act
            const formatted = ruc.toFormattedString();

            // Assert
            expect(formatted).toBe('20-12345678-9');
        });
    });

    describe('Inmutabilidad', () => {
        it('no debe permitir modificar el valor después de creado', () => {
            // Arrange
            const ruc = RUC.create('20123456789');

            // Act & Assert
            expect(() => {
                (ruc as any).value = '10987654321';
            }).toThrow();
        });
    });
});