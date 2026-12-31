import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsTimeZone,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateSitterProfileDto {
  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  experienceYears?: number;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  city?: string;

  // Not @IsOptional(): the column is required, so null must be rejected.
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  givesMedication?: boolean;

  @IsTimeZone()
  timezone: string;
}
