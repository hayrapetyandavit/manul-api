import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { DateTime } from 'luxon';
import { DateRange } from 'src/common/validators/date-range.validator';

const hasVisitTime = ({ startTime, endTime }: SearchSittersDto) =>
  startTime !== undefined || endTime !== undefined;

/** Visit times are supplied together and follow the limits for a new booking. */
export class SearchSittersDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  city?: string;

  @ValidateIf(hasVisitTime)
  @IsDateString()
  @DateRange({
    min: () => DateTime.now(),
    max: () => DateTime.now().plus({ months: 6 }),
  })
  startTime?: string;

  @ValidateIf(hasVisitTime)
  @IsDateString()
  @DateRange({
    min: ({ startTime }) =>
      DateTime.fromISO(startTime).plus({ milliseconds: 1 }),
    max: ({ startTime }) => DateTime.fromISO(startTime).plus({ days: 7 }),
  })
  endTime?: string;
}
