import { PartialType } from '@nestjs/mapped-types';
import { CreateSitterServiceDto } from './create-sitter-service.dto';

// Without this option null also passes for required columns.
export class UpdateSitterServiceDto extends PartialType(
  CreateSitterServiceDto,
  { skipNullProperties: false },
) {}
