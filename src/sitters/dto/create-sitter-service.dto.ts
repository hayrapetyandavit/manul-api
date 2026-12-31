import { PetType } from '../../../generated/prisma/client';
import {
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateSitterServiceDto {
  /** Code of an active service type. The service checks that it exists. */
  @IsString()
  @IsNotEmpty()
  type: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(PetType, { each: true })
  petTypes: PetType[];

  @IsPositive()
  price: number;

  @IsOptional()
  @IsInt()
  @Min(15)
  durationMin?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
