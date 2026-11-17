import { BadRequestException } from "@nestjs/common";
import AdmZip from "adm-zip";
import type { Response } from "express";
import { ROLES_KEY } from "../../../common/decorators";
import type { PrismaService } from "../../../common/prisma/prisma.service";
import { MetricsController } from "./metrics.controller";
import { MetricsService } from "./metrics.service";

function buildMockPrisma(overrides?: {
  queryRawImpl?: () => Promise<unknown>;
}) {
  const now = new Date();
  const currentMonthDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 2),
  );
  const previousMonthDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 5),
  );
  const currentPlus4Days = new Date(
    currentMonthDate.getTime() + 4 * 24 * 60 * 60 * 1000,
  );
  const previousPlus10Days = new Date(
    previousMonthDate.getTime() + 10 * 24 * 60 * 60 * 1000,
  );

  const submissions = [
    {
      id: "sub-1",
      studentId: "stu-1",
      researchCode: "CEISH-00001",
      title: "Estudio Odontológico Preventivo",
      status: "reviewed",
      classificationStatus: "classified",
      riskLevel: "no-risk",
      submittedAt: currentMonthDate,
      reviewedAt: currentPlus4Days,
      student: {
        id: "stu-1",
        name: "Ana Torres",
        email: "ana@uleam.edu.ec",
        researcherProfile: {
          researcherType: "internal",
          affiliation: "Facultad de Odontología",
        },
      },
      stratifications: [],
      qualificationCase: {
        status: "approved",
        currentCycle: 1,
        completedAt: currentPlus4Days,
        cancelledAt: null,
        cycles: [{ cycleNumber: 1, status: "approved" }],
      },
      review: null,
    },
    {
      id: "sub-2",
      studentId: "stu-2",
      researchCode: "CEISH-00002",
      title: "Ensayo Clínico Externo",
      status: "reviewed",
      classificationStatus: "classified",
      riskLevel: "minimal-risk",
      submittedAt: previousMonthDate,
      reviewedAt: previousPlus10Days,
      student: {
        id: "stu-2",
        name: "Luis Mera",
        email: "luis@hospital.org",
        researcherProfile: {
          researcherType: "external",
          affiliation: "Hospital General Manta",
        },
      },
      stratifications: [],
      qualificationCase: {
        status: "approved",
        currentCycle: 2,
        completedAt: previousPlus10Days,
        cancelledAt: null,
        cycles: [
          { cycleNumber: 1, status: "corrections-required" },
          { cycleNumber: 2, status: "approved" },
        ],
      },
      review: null,
    },
    {
      id: "sub-3",
      studentId: "stu-1",
      researchCode: "CEISH-00003",
      title: "Protocolo en Curso Medicina",
      status: "submitted",
      classificationStatus: "awaiting-first",
      riskLevel: null,
      submittedAt: currentMonthDate,
      reviewedAt: null,
      student: {
        id: "stu-1",
        name: "Ana Torres",
        email: "ana@uleam.edu.ec",
        researcherProfile: {
          researcherType: "internal",
          affiliation: "Facultad de Odontología",
        },
      },
      stratifications: [],
      qualificationCase: null,
      review: null,
    },
    {
      id: "sub-4",
      studentId: "stu-3",
      researchCode: "CEISH-00004",
      title: "Protocolo Cancelado",
      status: "submitted",
      classificationStatus: "cancelled",
      riskLevel: "greater-than-minimal",
      submittedAt: previousMonthDate,
      reviewedAt: null,
      student: {
        id: "stu-3",
        name: "Pedro Vera",
        email: "pedro@uleam.edu.ec",
        researcherProfile: null,
      },
      stratifications: [],
      qualificationCase: {
        status: "cancelled",
        currentCycle: 1,
        completedAt: null,
        cancelledAt: previousPlus10Days,
        cycles: [],
      },
      review: null,
    },
  ];

  const evaluators = [
    {
      id: "eval-1",
      name: "Dr. Carlos Mendoza",
      email: "cmendoza@ceish.edu",
      stratificationTasks: [
        { assignedAt: previousMonthDate, decidedAt: previousPlus10Days },
      ],
      qualificationTasks: [
        {
          status: "approved",
          createdAt: currentMonthDate,
          completedAt: currentPlus4Days,
        },
      ],
      reviews: [{ status: "completed" }],
    },
  ];

  const currentMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const previousMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );

  const defaultSqlViewRows = [
    {
      metric_month: currentMonthStart,
      total_submissions: BigInt(2),
      total_reviewed: BigInt(1),
      count_no_risk: BigInt(1),
      count_minimal_risk: BigInt(0),
      count_greater_risk: BigInt(0),
      avg_turnaround_days: "4.0",
    },
    {
      metric_month: previousMonthStart,
      total_submissions: BigInt(2),
      total_reviewed: BigInt(1),
      count_no_risk: BigInt(0),
      count_minimal_risk: BigInt(1),
      count_greater_risk: BigInt(1),
      avg_turnaround_days: "10.0",
    },
  ];

  return {
    submission: {
      findMany: jest.fn().mockResolvedValue(submissions),
    },
    registrationRequest: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    user: {
      findMany: jest.fn().mockResolvedValue(evaluators),
    },
    $queryRaw: jest
      .fn()
      .mockImplementation(
        overrides?.queryRawImpl ?? (() => Promise.resolve(defaultSqlViewRows)),
      ),
  } as unknown as PrismaService;
}

describe("MetricsService & MetricsController (Tarea 9)", () => {
  it("calcula KPIs consolidados, rondas, desglose de riesgos y usa la vista SQL", async () => {
    const prisma = buildMockPrisma();
    const service = new MetricsService(prisma);

    const summary = await service.getSummary({ months: 12 });

    expect(summary.dataSource).toBe("sql-view");
    expect(summary.kpis).toMatchObject({
      totalSubmissions: 4,
      inProgressCount: 1,
      approvedCount: 2,
      cancelledCount: 1,
      closedCount: 3,
      firstRoundApprovalRate: 50,
      internalSubmissionsCount: 3,
      externalSubmissionsCount: 1,
      internalResearchersCount: 2,
      externalResearchersCount: 1,
      activeEvaluatorsCount: 1,
    });
    expect(summary.approvalRounds).toEqual({
      firstRoundApproved: 1,
      withCorrections: 1,
      inReview: 1,
      cancelled: 1,
    });
    expect(summary.riskBreakdown).toEqual([
      { key: "no-risk", label: "Sin riesgo", count: 1, percentage: 25 },
      { key: "minimal-risk", label: "Riesgo mínimo", count: 1, percentage: 25 },
      {
        key: "greater-than-minimal",
        label: "Riesgo mayor al mínimo",
        count: 1,
        percentage: 25,
      },
      {
        key: "unclassified",
        label: "Por clasificar",
        count: 1,
        percentage: 25,
      },
    ]);
    expect(summary.monthlyComparison.currentMonth.totalSubmissions).toBe(2);
    expect(summary.monthlyComparison.previousMonth.totalSubmissions).toBe(2);
    expect(summary.monthlyComparison.submissionsDeltaPct).toBe(0);
    expect(summary.monthlyComparison.turnaroundDeltaDays).toBe(-6);
    expect(summary.affiliationBreakdown.length).toBeGreaterThanOrEqual(3);
    expect(summary.committeeWorkload[0]).toMatchObject({
      memberName: "Dr. Carlos Mendoza",
      stratificationsCompleted: 1,
      qualificationsApproved: 1,
      reviewsCompleted: 1,
    });
  });

  it("aplica fallback de agregación cuando la vista SQL no está disponible o hay filtros", async () => {
    const prisma = buildMockPrisma({
      queryRawImpl: () => Promise.reject(new Error("relation does not exist")),
    });
    const service = new MetricsService(prisma);

    const unfiltered = await service.getSummary();
    expect(unfiltered.dataSource).toBe("filtered-aggregation");
    expect(unfiltered.monthlyComparison.series.length).toBe(2);

    const externalOnly = await service.getSummary({
      researcherType: "external",
    });
    expect(externalOnly.dataSource).toBe("filtered-aggregation");
    expect(externalOnly.kpis.totalSubmissions).toBe(1);
    expect(externalOnly.kpis.externalSubmissionsCount).toBe(1);
    expect(externalOnly.kpis.internalSubmissionsCount).toBe(0);
  });

  it("genera un archivo Excel (.xlsx) válido con múltiples hojas", async () => {
    const prisma = buildMockPrisma();
    const service = new MetricsService(prisma);

    const buffer = await service.exportExcel({ months: 6 });
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(500);

    const zip = new AdmZip(buffer);
    const entryNames = zip.getEntries().map((e) => e.entryName);
    expect(entryNames).toContain("xl/workbook.xml");
    expect(entryNames).toContain("xl/worksheets/sheet1.xml");
    expect(entryNames).toContain("xl/worksheets/sheet5.xml");

    const workbookXml = zip.readAsText("xl/workbook.xml");
    expect(workbookXml).toContain("Resumen KPIs");
    expect(workbookXml).toContain("Comparativa Mensual");
    expect(workbookXml).toContain("Detalle Investigaciones");
  });

  it("restringe el acceso al rol admin y valida parámetros de consulta en el controlador", async () => {
    const prisma = buildMockPrisma();
    const service = new MetricsService(prisma);
    const controller = new MetricsController(service);

    const summaryRoles = Reflect.getMetadata(
      ROLES_KEY,
      MetricsController.prototype.getSummary,
    );
    const exportRoles = Reflect.getMetadata(
      ROLES_KEY,
      MetricsController.prototype.exportExcel,
    );
    expect(summaryRoles).toEqual(["admin"]);
    expect(exportRoles).toEqual(["admin"]);

    await expect(
      controller.getSummary("0", "all", "all"),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      controller.getSummary("12", "invalid-type", "all"),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      controller.getSummary("12", "all", "invalid-risk"),
    ).rejects.toBeInstanceOf(BadRequestException);

    const headers: Record<string, string> = {};
    let sentBuffer: Buffer | undefined;
    const mockRes = {
      setHeader: (key: string, val: string) => {
        headers[key] = val;
      },
      send: (body: Buffer) => {
        sentBuffer = body;
      },
    } as unknown as Response;

    await controller.exportExcel(mockRes, "12", "all", "all");
    expect(headers["Content-Type"]).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(headers["Content-Disposition"]).toMatch(
      /attachment; filename="ceish-estadisticas-\d{4}-\d{2}-\d{2}\.xlsx"/,
    );
    expect(sentBuffer).toBeInstanceOf(Buffer);
  });
});
