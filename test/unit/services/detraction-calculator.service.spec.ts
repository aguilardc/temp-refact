import { Test, TestingModule } from '@nestjs/testing';
import { DetractionCalculatorService } from '@/invoice/v2/services/detraction-calculator.service';
import { Money } from '@/invoice/v2/entities/value-objects/money.vo';

describe('DetractionCalculatorService', () => {
    let service: DetractionCalculatorService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [DetractionCalculatorService],
        }).compile();

        service = module.get<DetractionCalculatorService>(DetractionCalculatorService);
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('calculateDetraction', () => {
        it('should calculate detraction when amountPayment < total and detractionName is "detraccion"', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(880, 'PEN'); // 880 < 1000
            const detractionName = 'detraccion';

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(120); // 1000 - 880 = 120
            expect(result.currency).toBe('PEN');
        });

        it('should return zero detraction when detractionName is NOT "detraccion"', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(880, 'PEN');
            const detractionName = 'otro'; // NO es "detraccion"

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(0);
            expect(result.currency).toBe('PEN');
        });

        it('should return zero detraction when detractionName is empty', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(880, 'PEN');
            const detractionName = '';

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(0);
        });

        it('should return zero detraction when detractionName is undefined', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(880, 'PEN');
            const detractionName = undefined;

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(0);
        });

        it('should be case-insensitive for detractionName', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(880, 'PEN');
            const detractionName = 'DETRACCION'; // Mayúsculas

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(120);
        });

        it('should handle "Detraccion" with capital D', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(880, 'PEN');
            const detractionName = 'Detraccion';

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(120);
        });

        it('should return zero when amountPayment >= total', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(1000, 'PEN'); // Igual al total
            const detractionName = 'detraccion';

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(0);
        });

        it('should return zero when amountPayment > total', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(1200, 'PEN'); // Mayor al total
            const detractionName = 'detraccion';

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(0);
        });

        it('should handle different currencies correctly', () => {
            // Arrange
            const total = Money.create(500, 'USD');
            const amountPayment = Money.create(450, 'USD');
            const detractionName = 'detraccion';

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(50);
            expect(result.currency).toBe('USD');
        });

        it('should round detraction to 2 decimal places', () => {
            // Arrange
            const total = Money.create(1000.50, 'PEN');
            const amountPayment = Money.create(880.33, 'PEN');
            const detractionName = 'detraccion';

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(120.17); // 1000.50 - 880.33 = 120.17
        });

        it('should throw error when currencies do not match', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(880, 'USD'); // Moneda diferente
            const detractionName = 'detraccion';

            // Act & Assert
            expect(() =>
                service.calculateDetraction(total, amountPayment, detractionName)
            ).toThrow('Cannot operate on different currencies');
        });

        it('should handle zero amounts correctly', () => {
            // Arrange
            const total = Money.create(1000, 'PEN');
            const amountPayment = Money.create(0, 'PEN');
            const detractionName = 'detraccion';

            // Act
            const result = service.calculateDetraction(total, amountPayment, detractionName);

            // Assert
            expect(result.value).toBe(1000); // Total completo como detracción
        });
    });

    describe('hasDetraction', () => {
        it('should return true when detractionName is "detraccion"', () => {
            // Act & Assert
            expect(service.hasDetraction('detraccion')).toBe(true);
        });

        it('should return true when detractionName is "DETRACCION"', () => {
            // Act & Assert
            expect(service.hasDetraction('DETRACCION')).toBe(true);
        });

        it('should return false when detractionName is NOT "detraccion"', () => {
            // Act & Assert
            expect(service.hasDetraction('otro')).toBe(false);
        });

        it('should return false when detractionName is empty', () => {
            // Act & Assert
            expect(service.hasDetraction('')).toBe(false);
        });

        it('should return false when detractionName is undefined', () => {
            // Act & Assert
            expect(service.hasDetraction(undefined)).toBe(false);
        });

        it('should return false when detractionName is null', () => {
            // Act & Assert
            expect(service.hasDetraction(null)).toBe(false);
        });
    });

    describe('calculateDetractionPercentage', () => {
        it('should calculate detraction percentage correctly', () => {
            // Arrange
            const detraction = Money.create(120, 'PEN');
            const total = Money.create(1000, 'PEN');

            // Act
            const percentage = service.calculateDetractionPercentage(detraction, total);

            // Assert
            expect(percentage).toBe(12); // (120 / 1000) * 100 = 12%
        });

        it('should return 0 when detraction is zero', () => {
            // Arrange
            const detraction = Money.create(0, 'PEN');
            const total = Money.create(1000, 'PEN');

            // Act
            const percentage = service.calculateDetractionPercentage(detraction, total);

            // Assert
            expect(percentage).toBe(0);
        });

        it('should return 0 when total is zero', () => {
            // Arrange
            const detraction = Money.create(0, 'PEN');
            const total = Money.create(0, 'PEN');

            // Act
            const percentage = service.calculateDetractionPercentage(detraction, total);

            // Assert
            expect(percentage).toBe(0);
        });

        it('should round percentage to 2 decimal places', () => {
            // Arrange
            const detraction = Money.create(123.45, 'PEN');
            const total = Money.create(1000, 'PEN');

            // Act
            const percentage = service.calculateDetractionPercentage(detraction, total);

            // Assert
            expect(percentage).toBe(12.35); // (123.45 / 1000) * 100 = 12.345 → 12.35
        });

        it('should handle 100% detraction', () => {
            // Arrange
            const detraction = Money.create(1000, 'PEN');
            const total = Money.create(1000, 'PEN');

            // Act
            const percentage = service.calculateDetractionPercentage(detraction, total);

            // Assert
            expect(percentage).toBe(100);
        });

        it('should throw error when currencies do not match', () => {
            // Arrange
            const detraction = Money.create(120, 'USD');
            const total = Money.create(1000, 'PEN');

            // Act & Assert
            expect(() =>
                service.calculateDetractionPercentage(detraction, total)
            ).toThrow('Cannot operate on different currencies');
        });
    });
});