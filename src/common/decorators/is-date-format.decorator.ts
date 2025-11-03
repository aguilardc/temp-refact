import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';
import moment from 'moment';

export function IsDateFormat(format: string, validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isDateFormat',
      target: object.constructor,
      propertyName,
      constraints: [format],
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          const [format] = args.constraints;
          return typeof value === 'string' && moment(value, format, true).isValid();
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} debe ser una fecha válida con el formato ${args.constraints[0]}`;
        },
      },
    });
  };
}
