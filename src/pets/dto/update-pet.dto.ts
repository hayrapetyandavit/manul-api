import { PartialType } from '@nestjs/mapped-types';
import { CreatePetDto } from './create-pet.dto';

// Without this option null also passes for required columns.
export class UpdatePetDto extends PartialType(CreatePetDto, {
  skipNullProperties: false,
}) {}
