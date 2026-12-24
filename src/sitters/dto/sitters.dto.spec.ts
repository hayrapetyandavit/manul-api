import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { DateTime } from 'luxon';
import { CreateSitterProfileDto } from './create-sitter-profile.dto';
import { SearchSittersDto } from './search-sitters.dto';

const start = DateTime.now().plus({ days: 2 });

function invalidFields(query: object) {
  return validateSync(plainToInstance(SearchSittersDto, query)).map(
    (error) => error.property,
  );
}

describe('SearchSittersDto', () => {
  it.each([
    ['no filters', {}],
    ['only a city', { city: 'Tbilisi' }],
    [
      'a visit of exactly seven days',
      { startTime: start.toISO(), endTime: start.plus({ days: 7 }).toISO() },
    ],
  ])('accepts %s', (_label, query) => {
    expect(invalidFields(query)).toEqual([]);
  });

  it.each([
    ['a start without an end', { startTime: start.toISO() }, 'endTime'],
    ['an end without a start', { endTime: start.toISO() }, 'startTime'],
    [
      'a visit in the past',
      {
        startTime: DateTime.now().minus({ days: 1 }).toISO(),
        endTime: start.toISO(),
      },
      'startTime',
    ],
    [
      'a visit over seven days',
      { startTime: start.toISO(), endTime: start.plus({ days: 8 }).toISO() },
      'endTime',
    ],
  ])('rejects %s', (_label, query, field) => {
    expect(invalidFields(query)).toContain(field);
  });

  it('trims the city', () => {
    expect(plainToInstance(SearchSittersDto, { city: ' Yerevan ' }).city).toBe(
      'Yerevan',
    );
  });
});

describe('CreateSitterProfileDto', () => {
  it('trims the city and accepts null to clear it', () => {
    const named = plainToInstance(CreateSitterProfileDto, {
      timezone: 'UTC',
      city: ' Yerevan ',
    });
    expect(named.city).toBe('Yerevan');
    expect(
      validateSync(
        plainToInstance(CreateSitterProfileDto, {
          timezone: 'UTC',
          city: null,
        }),
      ),
    ).toEqual([]);
  });
});
