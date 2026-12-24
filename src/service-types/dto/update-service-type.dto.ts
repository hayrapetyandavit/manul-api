import { PickType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { CreateServiceTypeDto, trim } from './create-service-type.dto';

// PartialType would also let null through for the required columns.
const IfPresent = () => ValidateIf((_object, value) => value !== undefined);

/** code and overnight are left out on purpose: existing services depend on them. */
export class UpdateServiceTypeDto extends PickType(CreateServiceTypeDto, [
  'description',
] as const) {
  @IfPresent()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name?: string;

  @IfPresent()
  @IsInt()
  @Min(0)
  @Max(10000)
  sortOrder?: number;

  @IfPresent()
  @IsBoolean()
  isActive?: boolean;
}
