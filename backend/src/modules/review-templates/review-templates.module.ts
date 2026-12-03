import { Module } from "@nestjs/common";
import { ReviewTemplatesController } from "./review-templates.controller";
import { ReviewTemplatesService } from "./review-templates.service";

@Module({
  providers: [ReviewTemplatesService],
  controllers: [ReviewTemplatesController],
  exports: [ReviewTemplatesService],
})
export class ReviewTemplatesModule {}
