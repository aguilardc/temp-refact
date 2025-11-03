import { Money } from '@/invoice/v2/entities/value-objects/money.vo';

describe('Money Value Object', () => {
  describe('Creación de instancia', () => {
    it('debe crear un monto válido con moneda PEN', () => {
      // Arrange & Act
      const money = Money.create(100.50, 'PEN');

      // Assert
      expect(money).toBeDefined();
      expect(money.value).toBe(100.50);
      expect(money.currency).toBe('PEN');
    });

    it('debe crear un monto válido con moneda USD', () => {
      // Arrange & Act
      const money = Money.create(250.75, 'USD');

      // Assert
      expect(money.value).toBe(250.75);
      expect(money.currency).toBe('USD');
    });

    it('debe crear un monto válido con moneda EUR', () => {
      // Arrange & Act
      const money = Money.create(150.25, 'EUR');

      // Assert
      expect(money.value).toBe(150.25);
      expect(money.currency).toBe('EUR');
    });

    it('debe normalizar la moneda a mayúsculas', () => {
      // Arrange & Act
      const money = Money.create(100, 'pen');

      // Assert
      expect(money.currency).toBe('PEN');
    });

    it('debe crear un monto cero', () => {
      // Arrange & Act
      const money = Money.zero('PEN');

      // Assert
      expect(money.value).toBe(0);
      expect(money.currency).toBe('PEN');
    });
  });

  describe('Validación de valores', () => {
    it('debe lanzar error si el valor no es un número válido', () => {
      // Arrange & Act & Assert
      expect(() => Money.create(NaN, 'PEN')).toThrow('Money value must be a valid number');
    });

    it('debe lanzar error si el valor es negativo', () => {
      // Arrange & Act & Assert
      expect(() => Money.create(-10, 'PEN')).toThrow('Money value cannot be negative');
    });

    it('debe aceptar valor cero', () => {
      // Arrange & Act
      const money = Money.create(0, 'PEN');

      // Assert
      expect(money.value).toBe(0);
    });

    it('debe aceptar valores decimales válidos', () => {
      // Arrange & Act
      const money = Money.create(123.45, 'PEN');

      // Assert
      expect(money.value).toBe(123.45);
    });
  });

  describe('Validación de decimales', () => {
    it('debe lanzar error si tiene más de 2 decimales', () => {
      // Arrange & Act & Assert
      expect(() => Money.create(100.123, 'PEN')).toThrow(
        'Money value cannot have more than 2 decimal places'
      );
    });

    it('debe aceptar exactamente 2 decimales', () => {
      // Arrange & Act
      const money = Money.create(100.99, 'PEN');

      // Assert
      expect(money.value).toBe(100.99);
    });

    it('debe aceptar 1 decimal', () => {
      // Arrange & Act
      const money = Money.create(100.5, 'PEN');

      // Assert
      expect(money.value).toBe(100.5);
    });

    it('debe aceptar sin decimales', () => {
      // Arrange & Act
      const money = Money.create(100, 'PEN');

      // Assert
      expect(money.value).toBe(100);
    });
  });

  describe('Validación de moneda', () => {
    it('debe lanzar error si la moneda no está soportada', () => {
      // Arrange & Act & Assert
      expect(() => Money.create(100, 'GBP')).toThrow(
        'Currency GBP is not supported. Supported currencies: PEN, USD, EUR'
      );
    });

    it('debe aceptar monedas soportadas: PEN, USD, EUR', () => {
      // Arrange & Act
      const pen = Money.create(100, 'PEN');
      const usd = Money.create(100, 'USD');
      const eur = Money.create(100, 'EUR');

      // Assert
      expect(pen.currency).toBe('PEN');
      expect(usd.currency).toBe('USD');
      expect(eur.currency).toBe('EUR');
    });
  });

  describe('Operación de suma', () => {
    it('debe sumar dos montos con la misma moneda', () => {
      // Arrange
      const money1 = Money.create(100.50, 'PEN');
      const money2 = Money.create(50.25, 'PEN');

      // Act
      const result = money1.add(money2);

      // Assert
      expect(result.value).toBe(150.75);
      expect(result.currency).toBe('PEN');
    });

    it('debe lanzar error al sumar montos con diferentes monedas', () => {
      // Arrange
      const money1 = Money.create(100, 'PEN');
      const money2 = Money.create(50, 'USD');

      // Act & Assert
      expect(() => money1.add(money2)).toThrow(
        'Cannot operate on different currencies: PEN vs USD'
      );
    });

    it('debe redondear correctamente al sumar', () => {
      // Arrange
      const money1 = Money.create(100.01, 'PEN');
      const money2 = Money.create(50.01, 'PEN');

      // Act
      const result = money1.add(money2);

      // Assert
      expect(result.value).toBe(150.02);
    });
  });

  describe('Operación de resta', () => {
    it('debe restar dos montos con la misma moneda', () => {
      // Arrange
      const money1 = Money.create(100.50, 'PEN');
      const money2 = Money.create(50.25, 'PEN');

      // Act
      const result = money1.subtract(money2);

      // Assert
      expect(result.value).toBe(50.25);
      expect(result.currency).toBe('PEN');
    });

    it('debe lanzar error al restar montos con diferentes monedas', () => {
      // Arrange
      const money1 = Money.create(100, 'PEN');
      const money2 = Money.create(50, 'USD');

      // Act & Assert
      expect(() => money1.subtract(money2)).toThrow(
        'Cannot operate on different currencies: PEN vs USD'
      );
    });

    it('debe lanzar error si la resta resulta en valor negativo', () => {
      // Arrange
      const money1 = Money.create(50, 'PEN');
      const money2 = Money.create(100, 'PEN');

      // Act & Assert
      expect(() => money1.subtract(money2)).toThrow(
        'Subtraction would result in negative amount'
      );
    });

    it('debe permitir resta que resulte en cero', () => {
      // Arrange
      const money1 = Money.create(100, 'PEN');
      const money2 = Money.create(100, 'PEN');

      // Act
      const result = money1.subtract(money2);

      // Assert
      expect(result.value).toBe(0);
    });
  });

  describe('Operación de multiplicación', () => {
    it('debe multiplicar un monto por un factor', () => {
      // Arrange
      const money = Money.create(100, 'PEN');

      // Act
      const result = money.multiply(1.5);

      // Assert
      expect(result.value).toBe(150);
      expect(result.currency).toBe('PEN');
    });

    it('debe lanzar error al multiplicar por factor negativo', () => {
      // Arrange
      const money = Money.create(100, 'PEN');

      // Act & Assert
      expect(() => money.multiply(-2)).toThrow('Cannot multiply by negative factor');
    });

    it('debe permitir multiplicar por cero', () => {
      // Arrange
      const money = Money.create(100, 'PEN');

      // Act
      const result = money.multiply(0);

      // Assert
      expect(result.value).toBe(0);
    });

    it('debe redondear correctamente al multiplicar', () => {
      // Arrange
      const money = Money.create(33.33, 'PEN');

      // Act
      const result = money.multiply(3);

      // Assert
      expect(result.value).toBe(99.99);
    });
  });

  describe('Comparaciones', () => {
    it('debe identificar montos iguales', () => {
      // Arrange
      const money1 = Money.create(100.50, 'PEN');
      const money2 = Money.create(100.50, 'PEN');

      // Act
      const result = money1.equals(money2);

      // Assert
      expect(result).toBe(true);
    });

    it('debe identificar montos diferentes', () => {
      // Arrange
      const money1 = Money.create(100, 'PEN');
      const money2 = Money.create(200, 'PEN');

      // Act
      const result = money1.equals(money2);

      // Assert
      expect(result).toBe(false);
    });

    it('debe considerar diferentes monedas como diferentes', () => {
      // Arrange
      const money1 = Money.create(100, 'PEN');
      const money2 = Money.create(100, 'USD');

      // Act
      const result = money1.equals(money2);

      // Assert
      expect(result).toBe(false);
    });

    it('debe identificar cuando un monto es mayor que otro', () => {
      // Arrange
      const money1 = Money.create(200, 'PEN');
      const money2 = Money.create(100, 'PEN');

      // Act
      const result = money1.isGreaterThan(money2);

      // Assert
      expect(result).toBe(true);
    });

    it('debe identificar cuando un monto es menor que otro', () => {
      // Arrange
      const money1 = Money.create(50, 'PEN');
      const money2 = Money.create(100, 'PEN');

      // Act
      const result = money1.isLessThan(money2);

      // Assert
      expect(result).toBe(true);
    });

    it('debe identificar cuando un monto es cero', () => {
      // Arrange
      const money = Money.zero('PEN');

      // Act
      const result = money.isZero();

      // Assert
      expect(result).toBe(true);
    });

    it('debe lanzar error al comparar monedas diferentes', () => {
      // Arrange
      const money1 = Money.create(100, 'PEN');
      const money2 = Money.create(100, 'USD');

      // Act & Assert
      expect(() => money1.isGreaterThan(money2)).toThrow(
        'Cannot operate on different currencies'
      );
    });
  });

  describe('Métodos de utilidad', () => {
    it('debe retornar string formateado con toString()', () => {
      // Arrange
      const money = Money.create(100.50, 'PEN');

      // Act
      const result = money.toString();

      // Assert
      expect(result).toBe('PEN 100.50');
    });

    it('debe serializar correctamente a JSON', () => {
      // Arrange
      const money = Money.create(100.50, 'PEN');

      // Act
      const result = money.toJSON();

      // Assert
      expect(result).toEqual({
        value: 100.50,
        currency: 'PEN',
      });
    });
  });

  describe('Inmutabilidad', () => {
    it('no debe permitir modificar el valor después de creado', () => {
      // Arrange
      const money = Money.create(100, 'PEN');

      // Act & Assert
      expect(() => {
        (money as any).value = 200;
      }).toThrow();
    });

    it('las operaciones deben retornar nuevas instancias', () => {
      // Arrange
      const money1 = Money.create(100, 'PEN');
      const money2 = Money.create(50, 'PEN');

      // Act
      const result = money1.add(money2);

      // Assert
      expect(result).not.toBe(money1);
      expect(result).not.toBe(money2);
      expect(money1.value).toBe(100); // Original no modificado
      expect(money2.value).toBe(50);  // Original no modificado
    });
  });
});