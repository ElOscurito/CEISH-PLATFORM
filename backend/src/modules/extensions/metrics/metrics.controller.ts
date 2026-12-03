import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Response } from "express";
import { Roles } from "../../../common/decorators";
import { AuthGuard, RolesGuard } from "../../../common/guards";
import { MetricsService } from "./metrics.service";
import type {
  MetricsQueryFilters,
  ResearcherTypeFilter,
  RiskLevelFilter,
} from "./metrics.types";

const ALLOWED_RESEARCHER_TYPES = new Set<ResearcherTypeFilter>([
  "all",
  "internal",
  "external",
]);

const ALLOWED_RISK_LEVELS = new Set<RiskLevelFilter>([
  "all",
  "no-risk",
  "minimal-risk",
  "greater-than-minimal",
  "unclassified",
]);

function parseFilters(
  monthsParam?: string,
  researcherTypeParam?: string,
  riskLevelParam?: string,
): MetricsQueryFilters {
  let months = 12;
  if (monthsParam !== undefined && monthsParam !== "") {
    const parsed = Number(monthsParam);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 24) {
      throw new BadRequestException(
        "El parámetro months debe ser un entero entre 1 y 24",
      );
    }
    months = parsed;
  }

  let researcherType: ResearcherTypeFilter = "all";
  if (researcherTypeParam !== undefined && researcherTypeParam !== "") {
    if (
      !ALLOWED_RESEARCHER_TYPES.has(researcherTypeParam as ResearcherTypeFilter)
    ) {
      throw new BadRequestException("El filtro researcherType no es válido");
    }
    researcherType = researcherTypeParam as ResearcherTypeFilter;
  }

  let riskLevel: RiskLevelFilter = "all";
  if (riskLevelParam !== undefined && riskLevelParam !== "") {
    if (!ALLOWED_RISK_LEVELS.has(riskLevelParam as RiskLevelFilter)) {
      throw new BadRequestException("El filtro riskLevel no es válido");
    }
    riskLevel = riskLevelParam as RiskLevelFilter;
  }

  return { months, researcherType, riskLevel };
}

@Controller("extensions/admin/metrics")
@UseGuards(AuthGuard, RolesGuard)
export class MetricsController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get("summary")
  @Roles("admin")
  async getSummary(
    @Query("months") months?: string,
    @Query("researcherType") researcherType?: string,
    @Query("riskLevel") riskLevel?: string,
  ) {
    const filters = parseFilters(months, researcherType, riskLevel);
    return this.metricsService.getSummary(filters);
  }

  @Get("export-excel")
  @Roles("admin")
  async exportExcel(
    @Res() res: Response,
    @Query("months") months?: string,
    @Query("researcherType") researcherType?: string,
    @Query("riskLevel") riskLevel?: string,
  ) {
    const filters = parseFilters(months, researcherType, riskLevel);
    const buffer = await this.metricsService.exportExcel(filters);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `ceish-estadisticas-${dateStamp}.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(buffer);
  }
}
