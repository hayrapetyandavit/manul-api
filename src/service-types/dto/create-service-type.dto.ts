import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateServiceTypeDto {
  @Matches(/^[A-Z][A-Z0-9_]*$/, {
    message:
      'code must start with a letter and use only A-Z, 0-9 and underscores',
  })
  @MaxLength(50)
  code: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  name: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  description?: string | null;

  /** Charged per night, and ignores weekly hours. Cannot be changed later. */
  @IsBoolean()
  overnight: boolean;

  @IsInt()
  @Min(0)
  @Max(10000)
  sortOrder: number;
}
