import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import {
  ANNEX_12_SECTIONS,
  Annex12SectionDefinition,
  isOfficialAnnex12Criterion,
} from "../../common/annexes/annex12.constants";

export type AnnexeRequirementStage = "qualification" | "closure";

export interface ChecklistSectionInput {
  component: string;
  criterionIds: string[];
}

export interface AnnexRequirementInput {
  annexNumber: number;
  stage: AnnexeRequirementStage;
  isRequired: boolean;
}

export interface ProjectTypeInput {
  code?: string;
  name: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateReviewTemplateInput {
  name?: string;
  checklist?: ChecklistSectionInput[];
  annexRequirements?: AnnexRequirementInput[];
}

const ALLOWED_ANNEX_NUMBERS = new Set([11, 12, 13, 23, 27]);
const ALLOWED_STAGES = new Set<AnnexeRequirementStage>([
  "qualification",
  "closure",
]);

const DEFAULT_REQUIREMENTS: AnnexRequirementInput[] = [
  { annexNumber: 11, stage: "qualification", isRequired: true },
  { annexNumber: 12, stage: "qualification", isRequired: true },
  { annexNumber: 13, stage: "closure", isRequired: true },
  { annexNumber: 23, stage: "qualification", isRequired: false },
  { annexNumber: 27, stage: "qualification", isRequired: false },
];

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

@Injectable()
export class ReviewTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  private defaultChecklist(): Annex12SectionDefinition[] {
    return ANNEX_12_SECTIONS.map((section) => ({
      component: section.component,
      criteria: section.criteria.map((criterion) => ({ ...criterion })),
    }));
  }

  private normalizeChecklist(
    input: ChecklistSectionInput[] | undefined,
  ): Annex12SectionDefinition[] {
    if (!Array.isArray(input) || input.length === 0) {
      throw new BadRequestException(
        "La plantilla debe incluir al menos un criterio oficial",
      );
    }

    const usedCriteria = new Set<string>();
    const usedComponents = new Set<string>();
    const normalized: Annex12SectionDefinition[] = [];

    for (const rawSection of input) {
      const component = String(rawSection?.component ?? "").trim();
      const officialSection = ANNEX_12_SECTIONS.find(
        (section) => section.component === component,
      );
      if (!officialSection || usedComponents.has(component)) {
        throw new BadRequestException(
          "Las secciones del checklist deben ser oficiales y no repetirse",
        );
      }

      const criterionIds = Array.isArray(rawSection.criterionIds)
        ? rawSection.criterionIds.map((id) => String(id))
        : [];
      if (criterionIds.length === 0) {
        throw new BadRequestException(
          `La sección "${component}" debe incluir al menos un criterio`,
        );
      }

      const criteria = criterionIds.map((id) => {
        if (!isOfficialAnnex12Criterion(id) || usedCriteria.has(id)) {
          throw new BadRequestException(
            "Solo se permiten criterios oficiales del Anexo 12 sin duplicados",
          );
        }
        const criterion = officialSection.criteria.find((item) => item.id === id);
        if (!criterion) {
          throw new BadRequestException(
            `El criterio "${id}" no pertenece a la sección "${component}"`,
          );
        }
        usedCriteria.add(id);
        return { ...criterion };
      });

      usedComponents.add(component);
      normalized.push({ component, criteria });
    }

    return normalized;
  }

  private normalizeRequirements(
    input: AnnexRequirementInput[] | undefined,
  ): AnnexRequirementInput[] {
    const source = Array.isArray(input) ? input : DEFAULT_REQUIREMENTS;
    if (source.length === 0) {
      throw new BadRequestException(
        "Configura al menos un anexo para la plantilla",
      );
    }

    const seen = new Set<number>();
    const normalized = source.map((raw) => {
      const annexNumber = Number(raw?.annexNumber);
      const stage = raw?.stage as AnnexeRequirementStage;
      if (
        !Number.isInteger(annexNumber) ||
        !ALLOWED_ANNEX_NUMBERS.has(annexNumber)
      ) {
        throw new BadRequestException(
          "Los anexos permitidos son 11, 12, 13, 23 y 27",
        );
      }
      if (!ALLOWED_STAGES.has(stage)) {
        throw new BadRequestException("La etapa del anexo no es válida");
      }
      if (seen.has(annexNumber)) {
        throw new BadRequestException(
          "No se puede repetir un anexo en la misma plantilla",
        );
      }
      seen.add(annexNumber);
      return {
        annexNumber,
        stage,
        isRequired: raw.isRequired !== false,
      };
    });

    if (
      !normalized.some(
        (item) =>
          item.annexNumber === 12 &&
          item.stage === "qualification" &&
          item.isRequired,
      )
    ) {
      throw new BadRequestException(
        "El Anexo 12 es obligatorio para la etapa de calificación",
      );
    }

    return normalized;
  }

  async listProjectTypesForSelection() {
    const types = await this.prisma.projectType.findMany({
      where: {
        isActive: true,
        reviewTemplates: { some: { status: "published" } },
      },
      include: {
        reviewTemplates: {
          where: { status: "published" },
          take: 1,
          orderBy: { version: "desc" },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });

    return types.map((type) => ({
      id: type.id,
      code: type.code,
      name: type.name,
      description: type.description,
      template_id: type.reviewTemplates[0]?.id ?? null,
      template_version: type.reviewTemplates[0]?.version ?? null,
    }));
  }

  async listProjectTypes() {
    return this.prisma.projectType.findMany({
      include: {
        reviewTemplates: {
          where: { status: "published" },
          take: 1,
          orderBy: { version: "desc" },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
  }

  async createProjectType(input: ProjectTypeInput) {
    const name = String(input.name ?? "").trim();
    if (!name) throw new BadRequestException("El nombre del tipo es requerido");

    const code = (input.code ? slugify(input.code) : slugify(name)) || null;
    if (!code) {
      throw new BadRequestException("No se pudo generar el código del tipo");
    }
    const existing = await this.prisma.projectType.findUnique({
      where: { code },
    });
    if (existing) {
      throw new ConflictException("Ya existe un tipo con ese código");
    }

    return this.prisma.projectType.create({
      data: {
        code,
        name,
        description: String(input.description ?? "").trim(),
        sortOrder:
          input.sortOrder !== undefined && Number.isFinite(input.sortOrder)
            ? Number(input.sortOrder)
            : 0,
        isActive: input.isActive !== false,
      },
    });
  }

  async updateProjectType(id: string, input: ProjectTypeInput) {
    const current = await this.prisma.projectType.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Tipo de proyecto no encontrado");

    const name =
      input.name === undefined ? current.name : String(input.name).trim();
    if (!name) throw new BadRequestException("El nombre del tipo es requerido");

    const code =
      input.code === undefined
        ? current.code
        : slugify(String(input.code)) || current.code;

    if (code !== current.code) {
      const duplicate = await this.prisma.projectType.findUnique({
        where: { code },
      });
      if (duplicate) {
        throw new ConflictException("Ya existe un tipo con ese código");
      }
    }

    return this.prisma.projectType.update({
      where: { id },
      data: {
        code,
        name,
        description:
          input.description === undefined
            ? current.description
            : String(input.description).trim(),
        sortOrder:
          input.sortOrder === undefined
            ? current.sortOrder
            : Number(input.sortOrder),
        isActive:
          input.isActive === undefined ? current.isActive : input.isActive,
        updatedAt: new Date(),
      },
    });
  }

  async listTemplates(projectTypeId?: string) {
    return this.prisma.reviewTemplate.findMany({
      where: projectTypeId ? { projectTypeId } : undefined,
      include: {
        projectType: true,
        requirements: { orderBy: { annexNumber: "asc" } },
      },
      orderBy: [{ projectTypeId: "asc" }, { version: "desc" }],
    });
  }

  async getTemplate(id: string) {
    const template = await this.prisma.reviewTemplate.findUnique({
      where: { id },
      include: {
        projectType: true,
        requirements: { orderBy: { annexNumber: "asc" } },
      },
    });
    if (!template) throw new NotFoundException("Plantilla no encontrada");
    return template;
  }

  async createDraftTemplate(
    projectTypeId: string,
    createdBy: string,
    sourceTemplateId?: string,
    name?: string,
  ) {
    const projectType = await this.prisma.projectType.findUnique({
      where: { id: projectTypeId },
    });
    if (!projectType) throw new NotFoundException("Tipo de proyecto no encontrado");

    const source = sourceTemplateId
      ? await this.prisma.reviewTemplate.findUnique({
          where: { id: sourceTemplateId },
          include: { requirements: true },
        })
      : await this.prisma.reviewTemplate.findFirst({
          where: { projectTypeId, status: "published" },
          include: { requirements: true },
          orderBy: { version: "desc" },
        });

    if (sourceTemplateId && !source) {
      throw new NotFoundException("Plantilla de origen no encontrada");
    }
    if (source && source.projectTypeId !== projectTypeId) {
      throw new BadRequestException(
        "La plantilla de origen pertenece a otro tipo de proyecto",
      );
    }

    const latest = await this.prisma.reviewTemplate.findFirst({
      where: { projectTypeId },
      orderBy: { version: "desc" },
      select: { version: true },
    });

    const checklist = (source?.checklistSchema as
      | Annex12SectionDefinition[]
      | undefined) ?? this.defaultChecklist();
    const requirements =
      source?.requirements.map((requirement) => ({
        annexNumber: requirement.annexNumber,
        stage: requirement.stage as AnnexeRequirementStage,
        isRequired: requirement.isRequired,
      })) ?? DEFAULT_REQUIREMENTS;

    return this.prisma.reviewTemplate.create({
      data: {
        projectTypeId,
        name:
          String(name ?? "").trim() ||
          `${source?.name ?? `Plantilla ${projectType.name}`}`,
        version: (latest?.version ?? 0) + 1,
        status: "draft",
        checklistSchema: checklist as any,
        createdBy,
        requirements: {
          create: requirements.map((requirement) => ({
            annexNumber: requirement.annexNumber,
            stage: requirement.stage,
            isRequired: requirement.isRequired,
          })),
        },
      },
      include: {
        projectType: true,
        requirements: { orderBy: { annexNumber: "asc" } },
      },
    });
  }

  async updateDraftTemplate(id: string, input: UpdateReviewTemplateInput) {
    const current = await this.getTemplate(id);
    if (current.status !== "draft") {
      throw new ConflictException(
        "Solo se pueden editar plantillas en borrador; crea una nueva versión",
      );
    }

    const name =
      input.name === undefined ? current.name : String(input.name).trim();
    if (!name) throw new BadRequestException("El nombre es requerido");

    const checklist =
      input.checklist === undefined
        ? (current.checklistSchema as unknown as Annex12SectionDefinition[])
        : this.normalizeChecklist(input.checklist);
    const requirements =
      input.annexRequirements === undefined
        ? current.requirements.map((requirement) => ({
            annexNumber: requirement.annexNumber,
            stage: requirement.stage as AnnexeRequirementStage,
            isRequired: requirement.isRequired,
          }))
        : this.normalizeRequirements(input.annexRequirements);

    return this.prisma.$transaction(async (tx) => {
      await tx.reviewTemplate.update({
        where: { id },
        data: {
          name,
          checklistSchema: checklist as any,
          updatedAt: new Date(),
        },
      });

      if (input.annexRequirements !== undefined) {
        await tx.reviewTemplateAnnexRequirement.deleteMany({
          where: { templateId: id },
        });
        await tx.reviewTemplateAnnexRequirement.createMany({
          data: requirements.map((requirement) => ({
            templateId: id,
            annexNumber: requirement.annexNumber,
            stage: requirement.stage,
            isRequired: requirement.isRequired,
          })),
        });
      }

      return tx.reviewTemplate.findUniqueOrThrow({
        where: { id },
        include: {
          projectType: true,
          requirements: { orderBy: { annexNumber: "asc" } },
        },
      });
    });
  }

  async publishTemplate(id: string) {
    const current = await this.getTemplate(id);
    if (current.status === "published") {
      throw new ConflictException("La plantilla ya está publicada");
    }
    if (current.status !== "draft") {
      throw new ConflictException("Solo se pueden publicar borradores");
    }

    this.normalizeChecklist(
      (current.checklistSchema as unknown as Annex12SectionDefinition[]).map((section) => ({
        component: section.component,
        criterionIds: section.criteria.map((criterion) => criterion.id),
      })),
    );
    this.normalizeRequirements(
      current.requirements.map((requirement) => ({
        annexNumber: requirement.annexNumber,
        stage: requirement.stage as AnnexeRequirementStage,
        isRequired: requirement.isRequired,
      })),
    );

    return this.prisma.$transaction(async (tx) => {
      await tx.reviewTemplate.updateMany({
        where: { projectTypeId: current.projectTypeId, status: "published" },
        data: { status: "archived", updatedAt: new Date() },
      });

      return tx.reviewTemplate.update({
        where: { id },
        data: {
          status: "published",
          publishedAt: new Date(),
          updatedAt: new Date(),
        },
        include: {
          projectType: true,
          requirements: { orderBy: { annexNumber: "asc" } },
        },
      });
    });
  }

  async archiveTemplate(id: string) {
    const current = await this.getTemplate(id);
    if (current.status !== "published") {
      throw new ConflictException("Solo se pueden archivar plantillas publicadas");
    }
    return this.prisma.reviewTemplate.update({
      where: { id },
      data: { status: "archived", updatedAt: new Date() },
      include: {
        projectType: true,
        requirements: { orderBy: { annexNumber: "asc" } },
      },
    });
  }

  async deleteDraftTemplate(id: string) {
    const current = await this.getTemplate(id);
    if (current.status !== "draft") {
      throw new ConflictException("Solo se pueden eliminar borradores");
    }
    await this.prisma.reviewTemplate.delete({ where: { id } });
    return { message: "Borrador eliminado" };
  }

  async getPublishedTemplateForProjectType(projectTypeId: string) {
    return this.prisma.reviewTemplate.findFirst({
      where: { projectTypeId, status: "published" },
      include: { requirements: { orderBy: { annexNumber: "asc" } } },
      orderBy: { version: "desc" },
    });
  }
}
