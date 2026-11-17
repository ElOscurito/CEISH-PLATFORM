import type { AdminMetricsSummary } from '../types/metrics.types';

interface Props {
  summary: AdminMetricsSummary;
}

export function KPICardsGrid({ summary }: Props) {
  const { kpis, approvalRounds } = summary;

  return (
    <section className="metrics-kpi-grid" aria-label="Indicadores clave institucionales">
      <article className="metrics-kpi-card">
        <span className="metrics-kpi-card__label">Total de proyectos</span>
        <strong className="metrics-kpi-card__value">{kpis.totalSubmissions}</strong>
        <small className="metrics-kpi-card__meta">
          {kpis.internalSubmissionsCount} internos · {kpis.externalSubmissionsCount} externos
        </small>
      </article>

      <article className="metrics-kpi-card metrics-kpi-card--amber">
        <span className="metrics-kpi-card__label">En curso</span>
        <strong className="metrics-kpi-card__value">{kpis.inProgressCount}</strong>
        <small className="metrics-kpi-card__meta">
          En estratificación o calificación ética
        </small>
      </article>

      <article className="metrics-kpi-card metrics-kpi-card--green">
        <span className="metrics-kpi-card__label">Aprobados</span>
        <strong className="metrics-kpi-card__value">{kpis.approvedCount}</strong>
        <small className="metrics-kpi-card__meta">
          {approvalRounds.firstRoundApproved} en 1ra ronda ({kpis.firstRoundApprovalRate}%)
        </small>
      </article>

      <article className="metrics-kpi-card">
        <span className="metrics-kpi-card__label">Cerrados / Finalizados</span>
        <strong className="metrics-kpi-card__value">{kpis.closedCount}</strong>
        <small className="metrics-kpi-card__meta">
          {kpis.approvedCount} aprobados · {kpis.cancelledCount} cancelados/expirados
        </small>
      </article>

      <article className="metrics-kpi-card metrics-kpi-card--violet">
        <span className="metrics-kpi-card__label">Tiempo promedio de atención</span>
        <strong className="metrics-kpi-card__value">
          {kpis.avgTurnaroundDays} <span className="metrics-kpi-card__unit">días</span>
        </strong>
        <small className="metrics-kpi-card__meta">
          Desde envío del protocolo hasta cierre o corte
        </small>
      </article>

      <article className="metrics-kpi-card">
        <span className="metrics-kpi-card__label">Investigadores y comité</span>
        <strong className="metrics-kpi-card__value">
          {kpis.internalResearchersCount + kpis.externalResearchersCount}
        </strong>
        <small className="metrics-kpi-card__meta">
          {kpis.internalResearchersCount} internos · {kpis.externalResearchersCount} externos ·{' '}
          {kpis.activeEvaluatorsCount} miembros CEISH
        </small>
      </article>
    </section>
  );
}
