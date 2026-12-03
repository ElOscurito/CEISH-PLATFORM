import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  AnnexRequirementInput,
  ChecklistSectionInput,
  ProjectTypeInput,
  ReviewTemplatesService,
  UpdateReviewTemplateInput,
} from "./review-templates.service";
import { AuthGuard, RolesGuard } from "../../common/guards";
import { CurrentUser, Roles } from "../../common/decorators";
import type { SessionUser } from "../../common/auth/session.util";

class ProjectTypeBodyDto implements ProjectTypeInput {
  code?: string;
  name!: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}

class CreateTemplateBodyDto {
  projectTypeId!: string;
  sourceTemplateId?: string;
  name?: string;
}

class UpdateTemplateBodyDto implements UpdateReviewTemplateInput {
  name?: string;
  checklist?: ChecklistSectionInput[];
  annexRequirements?: AnnexRequirementInput[];
}

@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class ReviewTemplatesController {
  constructor(
    private readonly reviewTemplatesService: ReviewTemplatesService,
  ) {}

  @Get("project-types")
  async listProjectTypesForSelection() {
    return this.reviewTemplatesService.listProjectTypesForSelection();
  }

  @Get("admin/project-types")
  @Roles("admin")
  async listProjectTypes() {
    return this.reviewTemplatesService.listProjectTypes();
  }

  @Post("admin/project-types")
  @Roles("admin")
  @HttpCode(HttpStatus.CREATED)
  async createProjectType(@Body() body: ProjectTypeBodyDto) {
    if (!body.name?.trim()) {
      throw new BadRequestException("El nombre del tipo es requerido");
    }
    return this.reviewTemplatesService.createProjectType(body);
  }

  @Patch("admin/project-types/:id")
  @Roles("admin")
  async updateProjectType(
    @Param("id") id: string,
    @Body() body: ProjectTypeBodyDto,
  ) {
    return this.reviewTemplatesService.updateProjectType(id, body);
  }

  @Get("admin/review-templates")
  @Roles("admin")
  async listTemplates(@Query("projectTypeId") projectTypeId?: string) {
    return this.reviewTemplatesService.listTemplates(projectTypeId);
  }

  @Get("admin/review-templates/:id")
  @Roles("admin")
  async getTemplate(@Param("id") id: string) {
    return this.reviewTemplatesService.getTemplate(id);
  }

  @Post("admin/review-templates")
  @Roles("admin")
  @HttpCode(HttpStatus.CREATED)
  async createDraftTemplate(
    @CurrentUser() user: SessionUser,
    @Body() body: CreateTemplateBodyDto,
  ) {
    if (!body.projectTypeId) {
      throw new BadRequestException("El tipo de proyecto es requerido");
    }
    return this.reviewTemplatesService.createDraftTemplate(
      body.projectTypeId,
      user.id,
      body.sourceTemplateId,
      body.name,
    );
  }

  @Patch("admin/review-templates/:id")
  @Roles("admin")
  async updateDraftTemplate(
    @Param("id") id: string,
    @Body() body: UpdateTemplateBodyDto,
  ) {
    return this.reviewTemplatesService.updateDraftTemplate(id, body);
  }

  @Post("admin/review-templates/:id/publish")
  @Roles("admin")
  async publishTemplate(@Param("id") id: string) {
    return this.reviewTemplatesService.publishTemplate(id);
  }

  @Post("admin/review-templates/:id/archive")
  @Roles("admin")
  async archiveTemplate(@Param("id") id: string) {
    return this.reviewTemplatesService.archiveTemplate(id);
  }

  @Delete("admin/review-templates/:id")
  @Roles("admin")
  async deleteDraftTemplate(@Param("id") id: string) {
    return this.reviewTemplatesService.deleteDraftTemplate(id);
  }
}
