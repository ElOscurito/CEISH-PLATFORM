import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../../common/prisma/prisma.service";
import type {
  AdminMetricsSummary,
  AffiliationMetricItem,
  CommitteeMemberMetric,
  MetricsQueryFilters,
  MonthlyComparisonPeriod,
  MonthlyMetricItem,
  ResearcherTypeFilter,
  RiskBreakdownItem,
  RiskLevelFilter,
  SubmissionDetailRow,
} from "./metrics.types";
import { buildXlsxWorkbook } from "./xlsx-builder";

const CEISH_EVALUATOR_ROLES = [
  "teacher",
  "evaluator",
  "member",
  "miembro",
  "ceish",
  "ceish_member",
  "miembro_ceish",
];

const MONTH_NAMES_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

interface SqlViewMonthlyRow {
  metric_month: Date | string;
  total_submissions: bigint | number | string;
  total_reviewed: bigint | number | string;
  count_no_risk: bigint | number | string;
  count_minimal_risk: bigint | number | string;
  count_greater_risk: bigint | number | string;
  avg_turnaround_days: number | string | null;
}

interface EnrichedSubmission {
  id: string;
  researchCode: string;
  title: string;
  studentId: string;
  studentName: string;
  researcherType: "internal" | "external";
  affiliation: string;
  status: string;
  classificationStatus: string;
  riskLevel: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
  isCancelled: boolean;
  isApproved: boolean;
  isClosed: boolean;
  isFirstRoundApproved: boolean;
  hasCorrectionCycle: boolean;
  turnaroundDays: number;
  stageLabel: string;
  roundClassification: string;
}

function roundToOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function daysBetween(start: Date, end: Date): number {
  const diff = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
  return Math.max(0, diff);
}

function toMonthKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const monthIdx = Number(monthStr) - 1;
  const label = MONTH_NAMES_ES[monthIdx] ?? monthStr;
  return `${label} ${yearStr}`;
}

function previousMonthKey(reference: Date): {
  currentKey: string;
  previousKey: string;
} {
  const year = reference.getUTCFullYear();
  const month = reference.getUTCMonth();
  const current = new Date(Date.UTC(year, month, 1));
  const previous = new Date(Date.UTC(year, month - 1, 1));
  return {
    currentKey: toMonthKey(current),
    previousKey: toMonthKey(previous),
  };
}

function calculateDeltaPct(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return roundToOne(((current - previous) / previous) * 100);
}

function riskLabel(riskLevel: string | null): string {
  switch (riskLevel) {
    case "no-risk":
      return "Sin riesgo";
    case "minimal-risk":
      return "Riesgo mínimo";
    case "greater-than-minimal":
      return "Riesgo mayor al mínimo";
    default:
      return "Por clasificar";
  }
}

@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getSummary(
    filters: MetricsQueryFilters = {},
  ): Promise<AdminMetricsSummary> {
    const months = Math.min(24, Math.max(1, filters.months ?? 12));
    const researcherType: ResearcherTypeFilter =
      filters.researcherType ?? "all";
    const riskLevel: RiskLevelFilter = filters.riskLevel ?? "all";
    const now = new Date();

    const [submissions, regRequests, evaluators] = await Promise.all([
      this.prisma.submission.findMany({
        include: {
          student: {
            include: { researcherProfile: true },
          },
          stratifications: true,
          qualificationCase: {
            include: { cycles: true },
          },
          review: {
            include: {
              stages: {
                include: { criteria: true },
              },
            },
          },
        },
        orderBy: { submittedAt: "desc" },
      }),
      this.prisma.registrationRequest.findMany({
        select: {
          email: true,
          researcherType: true,
          affiliation: true,
        },
      }),
      this.prisma.user.findMany({
        where: {
          role: { name: { in: CEISH_EVALUATOR_ROLES } },
        },
        include: {
          stratificationTasks: true,
          qualificationTasks: true,
          reviews: true,
        },
        orderBy: { name: "asc" },
      }),
    ]);

    const regByEmail = new Map(
      regRequests.map((r) => [r.email.toLowerCase(), r]),
    );

    const enrichedAll: EnrichedSubmission[] = submissions.map((s) => {
      const regFallback = regByEmail.get(s.student.email.toLowerCase());
      const rawType =
        s.student.researcherProfile?.researcherType ??
        regFallback?.researcherType ??
        "internal";
      const resolvedType: "internal" | "external" =
        rawType === "external" ? "external" : "internal";
      const rawAffiliation =
        s.student.researcherProfile?.affiliation?.trim() ||
        regFallback?.affiliation?.trim() ||
        (resolvedType === "external"
          ? "Institución Externa"
          : "ULEAM — Sede Matriz");

      const qualStatus = s.qualificationCase?.status ?? null;
      const isCancelled =
        s.classificationStatus === "cancelled" ||
        qualStatus === "cancelled" ||
        qualStatus === "expired";
      const isApproved =
        !isCancelled && (qualStatus === "approved" || s.status === "reviewed");
      const isClosed = isCancelled || isApproved;

      const cycles = s.qualificationCase?.cycles ?? [];
      const hasCorrectionCycle =
        (s.qualificationCase?.currentCycle ?? 1) > 1 ||
        cycles.some(
          (c) => c.cycleNumber > 1 || c.status === "corrections-required",
        ) ||
        (s.review?.stages.some((st) =>
          st.criteria.some((cr) => cr.status === "rejected"),
        ) ??
          false);

      const isFirstRoundApproved = isApproved && !hasCorrectionCycle;

      const endDate =
        s.qualificationCase?.completedAt ??
        s.reviewedAt ??
        s.qualificationCase?.cancelledAt ??
        now;
      const turnaroundDays = roundToOne(daysBetween(s.submittedAt, endDate));

      let stageLabel = "Estratificación";
      if (isCancelled) {
        stageLabel =
          qualStatus === "expired"
            ? "Expirada (30 días)"
            : "Cancelada / Cerrada";
      } else if (isApproved) {
        stageLabel = "Aprobada";
      } else if (qualStatus === "corrections-required") {
        stageLabel = "Subsanación requerida";
      } else if (qualStatus === "resubmitted") {
        stageLabel = "Subsanación enviada";
      } else if (s.classificationStatus === "classified") {
        stageLabel = "Calificación ética";
      }

      let roundClassification = "En evaluación";
      if (isCancelled) roundClassification = "Cancelada / Expirada";
      else if (isFirstRoundApproved) roundClassification = "1ra ronda";
      else if (isApproved) roundClassification = "Con subsanaciones";
      else if (hasCorrectionCycle) roundClassification = "En subsanación";

      return {
        id: s.id,
        researchCode: s.researchCode,
        title: s.title,
        studentId: s.studentId,
        studentName: s.student.name,
        researcherType: resolvedType,
        affiliation: rawAffiliation,
        status: s.status,
        classificationStatus: s.classificationStatus,
        riskLevel: s.riskLevel,
        submittedAt: s.submittedAt,
        reviewedAt: s.reviewedAt,
        isCancelled,
        isApproved,
        isClosed,
        isFirstRoundApproved,
        hasCorrectionCycle,
        turnaroundDays,
        stageLabel,
        roundClassification,
      };
    });

    const filtered = enrichedAll.filter((item) => {
      if (researcherType !== "all" && item.researcherType !== researcherType) {
        return false;
      }
      if (riskLevel !== "all") {
        if (riskLevel === "unclassified") {
          return !item.riskLevel;
        }
        return item.riskLevel === riskLevel;
      }
      return true;
    });

    const inProgressCount = filtered.filter((i) => !i.isClosed).length;
    const approvedCount = filtered.filter((i) => i.isApproved).length;
    const cancelledCount = filtered.filter((i) => i.isCancelled).length;
    const closedCount = filtered.filter((i) => i.isClosed).length;

    const avgTurnaroundDays =
      filtered.length > 0
        ? roundToOne(
            filtered.reduce((sum, i) => sum + i.turnaroundDays, 0) /
              filtered.length,
          )
        : 0;

    const firstRoundApproved = filtered.filter(
      (i) => i.isFirstRoundApproved,
    ).length;
    const withCorrections = filtered.filter(
      (i) => i.isApproved && !i.isFirstRoundApproved,
    ).length;
    const firstRoundApprovalRate =
      approvedCount > 0
        ? roundToOne((firstRoundApproved / approvedCount) * 100)
        : 0;

    const internalItems = filtered.filter(
      (i) => i.researcherType === "internal",
    );
    const externalItems = filtered.filter(
      (i) => i.researcherType === "external",
    );
    const internalResearchersCount = new Set(
      internalItems.map((i) => i.studentId),
    ).size;
    const externalResearchersCount = new Set(
      externalItems.map((i) => i.studentId),
    ).size;

    const riskBreakdown = this.buildRiskBreakdown(filtered);

    const canUseSqlView = researcherType === "all" && riskLevel === "all";
    const monthlyResult = await this.loadMonthlySeries(
      months,
      filtered,
      canUseSqlView,
    );

    const monthlyComparison = this.buildMonthlyComparison(
      monthlyResult.series,
      now,
    );

    const affiliationBreakdown = this.buildAffiliationBreakdown(filtered);
    const committeeWorkload = this.buildCommitteeWorkload(evaluators, now);
    const recentSubmissions: SubmissionDetailRow[] = filtered
      .slice(0, 25)
      .map((item) => ({
        researchCode: item.researchCode,
        title: item.title,
        researcherName: item.studentName,
        researcherType: item.researcherType,
        affiliation: item.affiliation,
        riskLevel: riskLabel(item.riskLevel),
        stageLabel: item.stageLabel,
        submittedAt: item.submittedAt.toISOString(),
        turnaroundDays: item.turnaroundDays,
        roundClassification: item.roundClassification,
      }));

    return {
      generatedAt: now.toISOString(),
      appliedFilters: {
        months,
        researcherType,
        riskLevel,
      },
      dataSource: monthlyResult.source,
      kpis: {
        totalSubmissions: filtered.length,
        inProgressCount,
        approvedCount,
        cancelledCount,
        closedCount,
        avgTurnaroundDays,
        firstRoundApprovalRate,
        internalSubmissionsCount: internalItems.length,
        externalSubmissionsCount: externalItems.length,
        internalResearchersCount,
        externalResearchersCount,
        activeEvaluatorsCount: evaluators.length,
      },
      riskBreakdown,
      monthlyComparison,
      approvalRounds: {
        firstRoundApproved,
        withCorrections,
        inReview: inProgressCount,
        cancelled: cancelledCount,
      },
      affiliationBreakdown,
      committeeWorkload,
      recentSubmissions,
    };
  }

  private buildRiskBreakdown(items: EnrichedSubmission[]): RiskBreakdownItem[] {
    const total = items.length;
    const buckets: Array<{
      key: RiskBreakdownItem["key"];
      label: string;
      matcher: (r: string | null) => boolean;
    }> = [
      { key: "no-risk", label: "Sin riesgo", matcher: (r) => r === "no-risk" },
      {
        key: "minimal-risk",
        label: "Riesgo mínimo",
        matcher: (r) => r === "minimal-risk",
      },
      {
        key: "greater-than-minimal",
        label: "Riesgo mayor al mínimo",
        matcher: (r) => r === "greater-than-minimal",
      },
      {
        key: "unclassified",
        label: "Por clasificar",
        matcher: (r) => !r,
      },
    ];

    return buckets.map((b) => {
      const count = items.filter((i) => b.matcher(i.riskLevel)).length;
      return {
        key: b.key,
        label: b.label,
        count,
        percentage: total > 0 ? roundToOne((count / total) * 100) : 0,
      };
    });
  }

  private async loadMonthlySeries(
    months: number,
    filtered: EnrichedSubmission[],
    trySqlView: boolean,
  ): Promise<{
    series: MonthlyMetricItem[];
    source: "sql-view" | "filtered-aggregation";
  }> {
    if (trySqlView) {
      try {
        const rows = await this.prisma.$queryRaw<SqlViewMonthlyRow[]>`
          SELECT
            metric_month,
            total_submissions,
            total_reviewed,
            count_no_risk,
            count_minimal_risk,
            count_greater_risk,
            avg_turnaround_days
          FROM ext_vw_monthly_review_metrics
          ORDER BY metric_month DESC
          LIMIT ${months}
        `;

        if (Array.isArray(rows)) {
          const mapped = rows
            .map((row) => {
              const date =
                row.metric_month instanceof Date
                  ? row.metric_month
                  : new Date(row.metric_month);
              const monthKey = toMonthKey(date);
              return {
                monthKey,
                monthLabel: formatMonthLabel(monthKey),
                totalSubmissions: Number(row.total_submissions ?? 0),
                totalReviewed: Number(row.total_reviewed ?? 0),
                countNoRisk: Number(row.count_no_risk ?? 0),
                countMinimalRisk: Number(row.count_minimal_risk ?? 0),
                countGreaterRisk: Number(row.count_greater_risk ?? 0),
                avgTurnaroundDays: Number(row.avg_turnaround_days ?? 0),
              };
            })
            .reverse();
          return { series: mapped, source: "sql-view" };
        }
      } catch (err) {
        this.logger.warn(
          `Fallback sobre ext_vw_monthly_review_metrics: ${(err as Error).message}`,
        );
      }
    }

    const byMonth = new Map<string, EnrichedSubmission[]>();
    for (const item of filtered) {
      const key = toMonthKey(item.submittedAt);
      const list = byMonth.get(key) ?? [];
      list.push(item);
      byMonth.set(key, list);
    }

    const sortedKeys = Array.from(byMonth.keys()).sort().slice(-months);

    const series: MonthlyMetricItem[] = sortedKeys.map((monthKey) => {
      const group = byMonth.get(monthKey) ?? [];
      const avg =
        group.length > 0
          ? roundToOne(
              group.reduce((sum, i) => sum + i.turnaroundDays, 0) /
                group.length,
            )
          : 0;
      return {
        monthKey,
        monthLabel: formatMonthLabel(monthKey),
        totalSubmissions: group.length,
        totalReviewed: group.filter((i) => i.status === "reviewed").length,
        countNoRisk: group.filter((i) => i.riskLevel === "no-risk").length,
        countMinimalRisk: group.filter((i) => i.riskLevel === "minimal-risk")
          .length,
        countGreaterRisk: group.filter(
          (i) => i.riskLevel === "greater-than-minimal",
        ).length,
        avgTurnaroundDays: avg,
      };
    });

    return { series, source: "filtered-aggregation" };
  }

  private buildMonthlyComparison(
    series: MonthlyMetricItem[],
    now: Date,
  ): AdminMetricsSummary["monthlyComparison"] {
    const { currentKey, previousKey } = previousMonthKey(now);
    const byKey = new Map(series.map((item) => [item.monthKey, item]));

    const emptyPeriod = (key: string): MonthlyComparisonPeriod => ({
      monthKey: key,
      monthLabel: formatMonthLabel(key),
      totalSubmissions: 0,
      totalReviewed: 0,
      avgTurnaroundDays: 0,
    });

    const currentEntry = byKey.get(currentKey);
    const previousEntry = byKey.get(previousKey);

    const currentMonth: MonthlyComparisonPeriod = currentEntry
      ? {
          monthKey: currentEntry.monthKey,
          monthLabel: currentEntry.monthLabel,
          totalSubmissions: currentEntry.totalSubmissions,
          totalReviewed: currentEntry.totalReviewed,
          avgTurnaroundDays: currentEntry.avgTurnaroundDays,
        }
      : emptyPeriod(currentKey);

    const previousMonth: MonthlyComparisonPeriod = previousEntry
      ? {
          monthKey: previousEntry.monthKey,
          monthLabel: previousEntry.monthLabel,
          totalSubmissions: previousEntry.totalSubmissions,
          totalReviewed: previousEntry.totalReviewed,
          avgTurnaroundDays: previousEntry.avgTurnaroundDays,
        }
      : emptyPeriod(previousKey);

    return {
      series,
      currentMonth,
      previousMonth,
      submissionsDeltaPct: calculateDeltaPct(
        currentMonth.totalSubmissions,
        previousMonth.totalSubmissions,
      ),
      reviewedDeltaPct: calculateDeltaPct(
        currentMonth.totalReviewed,
        previousMonth.totalReviewed,
      ),
      turnaroundDeltaDays:
        currentMonth.totalSubmissions > 0 || previousMonth.totalSubmissions > 0
          ? roundToOne(
              currentMonth.avgTurnaroundDays - previousMonth.avgTurnaroundDays,
            )
          : null,
    };
  }

  private buildAffiliationBreakdown(
    items: EnrichedSubmission[],
  ): AffiliationMetricItem[] {
    const grouped = new Map<string, EnrichedSubmission[]>();

    for (const item of items) {
      const key = `${item.researcherType}::${item.affiliation}`;
      const list = grouped.get(key) ?? [];
      list.push(item);
      grouped.set(key, list);
    }

    return Array.from(grouped.values())
      .map((group) => {
        const sample = group[0];
        const avgDays =
          group.length > 0
            ? roundToOne(
                group.reduce((sum, i) => sum + i.turnaroundDays, 0) /
                  group.length,
              )
            : 0;
        return {
          affiliation: sample.affiliation,
          researcherType: sample.researcherType,
          totalSubmissions: group.length,
          approvedCount: group.filter((i) => i.isApproved).length,
          inProgressCount: group.filter((i) => !i.isClosed).length,
          avgTurnaroundDays: avgDays,
        };
      })
      .sort((a, b) => b.totalSubmissions - a.totalSubmissions);
  }

  private buildCommitteeWorkload(
    evaluators: Array<{
      id: string;
      name: string;
      email: string;
      stratificationTasks: Array<{
        assignedAt: Date;
        decidedAt: Date | null;
      }>;
      qualificationTasks: Array<{
        status: string;
        createdAt: Date;
        completedAt: Date | null;
      }>;
      reviews: Array<{
        status: string;
      }>;
    }>,
    now: Date,
  ): CommitteeMemberMetric[] {
    return evaluators
      .map((member) => {
        const stratificationsAssigned = member.stratificationTasks.length;
        const stratificationsCompleted = member.stratificationTasks.filter(
          (t) => t.decidedAt !== null,
        ).length;
        const qualificationsActive = member.qualificationTasks.filter(
          (q) => !["approved", "cancelled", "expired"].includes(q.status),
        ).length;
        const qualificationsApproved = member.qualificationTasks.filter(
          (q) => q.status === "approved",
        ).length;
        const reviewsCompleted = member.reviews.filter(
          (r) => r.status === "completed",
        ).length;

        const durations: number[] = [];
        for (const task of member.stratificationTasks) {
          if (task.decidedAt) {
            durations.push(daysBetween(task.assignedAt, task.decidedAt));
          }
        }
        for (const qual of member.qualificationTasks) {
          if (qual.completedAt) {
            durations.push(daysBetween(qual.createdAt, qual.completedAt));
          }
        }
        if (durations.length === 0) {
          for (const task of member.stratificationTasks) {
            durations.push(daysBetween(task.assignedAt, now));
          }
        }

        const avgResponseDays =
          durations.length > 0
            ? roundToOne(
                durations.reduce((sum, d) => sum + d, 0) / durations.length,
              )
            : 0;

        return {
          memberId: member.id,
          memberName: member.name,
          memberEmail: member.email,
          stratificationsAssigned,
          stratificationsCompleted,
          qualificationsActive,
          qualificationsApproved,
          reviewsCompleted,
          avgResponseDays,
        };
      })
      .sort(
        (a, b) =>
          b.stratificationsAssigned +
          b.qualificationsApproved -
          (a.stratificationsAssigned + a.qualificationsApproved),
      );
  }

  async exportExcel(filters: MetricsQueryFilters = {}): Promise<Buffer> {
    const summary = await this.getSummary(filters);

    return buildXlsxWorkbook([
      {
        name: "Resumen KPIs",
        headers: ["Indicador", "Valor", "Detalle"],
        rows: [
          ["Fecha de generación", summary.generatedAt, "Reporte CEISH-ULEAM"],
          [
            "Origen de serie mensual",
            summary.dataSource === "sql-view"
              ? "Vista SQL ext_vw_monthly_review_metrics"
              : "Agregación filtrada",
            `Últimos ${summary.appliedFilters.months} meses`,
          ],
          ["Total de proyectos", summary.kpis.totalSubmissions, "Registrados"],
          ["Proyectos en curso", summary.kpis.inProgressCount, "En trámite"],
          [
            "Proyectos aprobados",
            summary.kpis.approvedCount,
            "Dictamen favorable",
          ],
          [
            "Proyectos cancelados/expirados",
            summary.kpis.cancelledCount,
            "Cerrados sin aprobación",
          ],
          [
            "Total cerrados",
            summary.kpis.closedCount,
            "Aprobados + cancelados",
          ],
          [
            "Tiempo promedio de atención (días)",
            summary.kpis.avgTurnaroundDays,
            "Desde envío hasta cierre o corte",
          ],
          [
            "Aprobación en 1ra ronda (%)",
            summary.kpis.firstRoundApprovalRate,
            `${summary.approvalRounds.firstRoundApproved} de ${summary.kpis.approvedCount} aprobados`,
          ],
          [
            "Proyectos internos ULEAM",
            summary.kpis.internalSubmissionsCount,
            `${summary.kpis.internalResearchersCount} investigadores`,
          ],
          [
            "Proyectos externos",
            summary.kpis.externalSubmissionsCount,
            `${summary.kpis.externalResearchersCount} investigadores`,
          ],
          [
            "Miembros CEISH activos",
            summary.kpis.activeEvaluatorsCount,
            "Evaluadores habilitados",
          ],
        ],
      },
      {
        name: "Comparativa Mensual",
        headers: [
          "Mes",
          "Clave",
          "Enviados",
          "Revisados",
          "Sin riesgo",
          "Riesgo mínimo",
          "Riesgo mayor",
          "Días promedio",
        ],
        rows: summary.monthlyComparison.series.map((m) => [
          m.monthLabel,
          m.monthKey,
          m.totalSubmissions,
          m.totalReviewed,
          m.countNoRisk,
          m.countMinimalRisk,
          m.countGreaterRisk,
          m.avgTurnaroundDays,
        ]),
      },
      {
        name: "Afiliaciones y Riesgo",
        headers: [
          "Facultad / Institución",
          "Tipo",
          "Total proyectos",
          "Aprobados",
          "En curso",
          "Días promedio",
        ],
        rows: summary.affiliationBreakdown.map((a) => [
          a.affiliation,
          a.researcherType === "external" ? "Externo" : "Interno ULEAM",
          a.totalSubmissions,
          a.approvedCount,
          a.inProgressCount,
          a.avgTurnaroundDays,
        ]),
      },
      {
        name: "Desempeno Comite",
        headers: [
          "Miembro CEISH",
          "Correo",
          "Estratificaciones asignadas",
          "Estratificaciones decididas",
          "Calificaciones activas",
          "Calificaciones aprobadas",
          "Revisiones completadas",
          "Días promedio respuesta",
        ],
        rows: summary.committeeWorkload.map((c) => [
          c.memberName,
          c.memberEmail,
          c.stratificationsAssigned,
          c.stratificationsCompleted,
          c.qualificationsActive,
          c.qualificationsApproved,
          c.reviewsCompleted,
          c.avgResponseDays,
        ]),
      },
      {
        name: "Detalle Investigaciones",
        headers: [
          "Código",
          "Título",
          "Investigador",
          "Tipo",
          "Facultad / Institución",
          "Nivel de riesgo",
          "Estado actual",
          "Rondas",
          "Días atención",
          "Fecha envío",
        ],
        rows: summary.recentSubmissions.map((r) => [
          r.researchCode,
          r.title,
          r.researcherName,
          r.researcherType === "external" ? "Externo" : "Interno",
          r.affiliation,
          r.riskLevel,
          r.stageLabel,
          r.roundClassification,
          r.turnaroundDays,
          r.submittedAt.slice(0, 10),
        ]),
      },
    ]);
  }
}
