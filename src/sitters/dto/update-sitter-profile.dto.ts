import { PartialType } from '@nestjs/mapped-types';
import { CreateSitterProfileDto } from './create-sitter-profile.dto';

// Without this option null also passes for required columns.
export class UpdateSitterProfileDto extends PartialType(
  CreateSitterProfileDto,
  { skipNullProperties: false },
) {}
