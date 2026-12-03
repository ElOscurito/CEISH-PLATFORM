export type ResearcherTypeFilter = "all" | "internal" | "external";

export type RiskLevelFilter =
  | "all"
  | "no-risk"
  | "minimal-risk"
  | "greater-than-minimal"
  | "unclassified";

export interface MetricsQueryFilters {
  months?: number;
  researcherType?: ResearcherTypeFilter;
  riskLevel?: RiskLevelFilter;
}

export interface MonthlyMetricItem {
  monthKey: string;
  monthLabel: string;
  totalSubmissions: number;
  totalReviewed: number;
  countNoRisk: number;
  countMinimalRisk: number;
  countGreaterRisk: number;
  avgTurnaroundDays: number;
}

export interface MonthlyComparisonPeriod {
  monthKey: string;
  monthLabel: string;
  totalSubmissions: number;
  totalReviewed: number;
  avgTurnaroundDays: number;
}

export interface RiskBreakdownItem {
  key: "no-risk" | "minimal-risk" | "greater-than-minimal" | "unclassified";
  label: string;
  count: number;
  percentage: number;
}

export interface AffiliationMetricItem {
  affiliation: string;
  researcherType: "internal" | "external";
  totalSubmissions: number;
  approvedCount: number;
  inProgressCount: number;
  avgTurnaroundDays: number;
}

export interface CommitteeMemberMetric {
  memberId: string;
  memberName: string;
  memberEmail: string;
  stratificationsAssigned: number;
  stratificationsCompleted: number;
  qualificationsActive: number;
  qualificationsApproved: number;
  reviewsCompleted: number;
  avgResponseDays: number;
}

export interface SubmissionDetailRow {
  researchCode: string;
  title: string;
  researcherName: string;
  researcherType: "internal" | "external";
  affiliation: string;
  riskLevel: string;
  stageLabel: string;
  submittedAt: string;
  turnaroundDays: number;
  roundClassification: string;
}

export interface AdminMetricsSummary {
  generatedAt: string;
  appliedFilters: {
    months: number;
    researcherType: ResearcherTypeFilter;
    riskLevel: RiskLevelFilter;
  };
  dataSource: "sql-view" | "filtered-aggregation";
  kpis: {
    totalSubmissions: number;
    inProgressCount: number;
    approvedCount: number;
    cancelledCount: number;
    closedCount: number;
    avgTurnaroundDays: number;
    firstRoundApprovalRate: number;
    internalSubmissionsCount: number;
    externalSubmissionsCount: number;
    internalResearchersCount: number;
    externalResearchersCount: number;
    activeEvaluatorsCount: number;
  };
  riskBreakdown: RiskBreakdownItem[];
  monthlyComparison: {
    series: MonthlyMetricItem[];
    currentMonth: MonthlyComparisonPeriod;
    previousMonth: MonthlyComparisonPeriod;
    submissionsDeltaPct: number | null;
    reviewedDeltaPct: number | null;
    turnaroundDeltaDays: number | null;
  };
  approvalRounds: {
    firstRoundApproved: number;
    withCorrections: number;
    inReview: number;
    cancelled: number;
  };
  affiliationBreakdown: AffiliationMetricItem[];
  committeeWorkload: CommitteeMemberMetric[];
  recentSubmissions: SubmissionDetailRow[];
}
