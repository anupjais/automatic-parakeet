import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

export function IsValidPriceRange(
  property: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidPriceRange',
      target: object.constructor,
      propertyName,
      constraints: [property],
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          const [relatedProperty] = args.constraints as [string];
          const maxPrice = (args.object as Record<string, unknown>)[
            relatedProperty
          ];

          if (value === undefined || maxPrice === undefined) {
            return true;
          }

          return (
            typeof value === 'number' &&
            typeof maxPrice === 'number' &&
            value <= maxPrice
          );
        },
        defaultMessage(args: ValidationArguments) {
          const [relatedProperty] = args.constraints as [string];

          return `${args.property} must be less than or equal to ${relatedProperty}`;
        },
      },
    });
  };
}
