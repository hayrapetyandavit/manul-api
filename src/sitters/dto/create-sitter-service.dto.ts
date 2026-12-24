import { PetType } from '../../../generated/prisma/client';
import {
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
  @IsEnum(PetType, { each: true })
  @IsNotEmpty()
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
