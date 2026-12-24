import { Module } from '@nestjs/common';
import { AvailabilityModule } from 'src/availability/availability.module';
import { ReviewsModule } from 'src/reviews/reviews.module';
import { SittersService } from './sitters.service';
import { SittersController } from './sitters.controller';
import { SitterServicesService } from './sitter-services.service';
import { SitterServicesController } from './sitter-services.controller';

@Module({
  imports: [AvailabilityModule, ReviewsModule],
  providers: [SittersService, SitterServicesService],
  controllers: [SittersController, SitterServicesController],
})
export class SittersModule {}
