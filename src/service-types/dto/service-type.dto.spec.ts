import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateServiceTypeDto } from './create-service-type.dto';
import { UpdateServiceTypeDto } from './update-service-type.dto';

const body = {
  code: 'GROOMING',
  name: ' Grooming ',
  overnight: false,
  sortOrder: 50,
};

function invalidFields(dto: new () => object, value: object) {
  return validateSync(plainToInstance(dto, value), {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((error) => error.property);
}

describe('service type DTOs', () => {
  it('accepts a new type and trims its name', () => {
    expect(invalidFields(CreateServiceTypeDto, body)).toEqual([]);
    expect(plainToInstance(CreateServiceTypeDto, body).name).toBe('Grooming');
  });

  it.each(['grooming', '1ST', 'DOG WASH', ''])('rejects code "%s"', (code) => {
    expect(invalidFields(CreateServiceTypeDto, { ...body, code })).toEqual([
      'code',
    ]);
  });

  it('accepts partial updates and clears the description with null', () => {
    expect(invalidFields(UpdateServiceTypeDto, {})).toEqual([]);
    expect(
      invalidFields(UpdateServiceTypeDto, {
        isActive: false,
        description: null,
      }),
    ).toEqual([]);
  });

  it.each([
    ['name', ' '],
    ['name', null],
    ['sortOrder', null],
    ['isActive', null],
    ['code', 'OTHER'],
    ['overnight', true],
  ])('rejects an update of %s to %p', (field, value) => {
    expect(invalidFields(UpdateServiceTypeDto, { [field]: value })).toEqual([
      field,
    ]);
  });
});
