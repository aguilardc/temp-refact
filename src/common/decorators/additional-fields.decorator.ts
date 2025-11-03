import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, ValidateBy, ValidationOptions } from 'class-validator';

export function IsAdditionalField(validationOptions?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'isAdditionalField',
      validator: {
        validate(value: any) {
          if (value === undefined || value === null) {
            return true;
          }
          
          if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            return true;
          }
          
          return false;
        },
        defaultMessage() {
          return 'Additional field must be a string, number, boolean, or undefined';
        },
      },
    },
    validationOptions,
  );
}

export function AdditionalField(description?: string, example?: any) {
  return applyDecorators(
    ApiProperty({
      description: description || 'Campo adicional (opcional)',
      example: example || 'valor_adicional',
      required: false,
      oneOf: [
        { type: 'string' },
        { type: 'number' },
        { type: 'boolean' },
      ],
    }),
    IsOptional(),
    IsAdditionalField(),
  );
} 