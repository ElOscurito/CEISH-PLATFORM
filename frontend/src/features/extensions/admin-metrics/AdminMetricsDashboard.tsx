import { useCallback, useEffect, useState } from 'react';
import { KPICardsGrid } from './components/KPICardsGrid';
import { MonthlyComparisonChart } from './components/MonthlyComparisonChart';
import { RiskBreakdownDonutChart } from './components/RiskBreakdownDonutChart';
import {
  exportAdminMetricsExcel,
  exportAdminMetricsPdf,
  getAdminMetricsSummary,
} from './services/metricsService';
import type {
  AdminMetricsSummary,
  MetricsFilters,
  ResearcherTypeFilter,
  RiskLevelFilter,
} from './types/metrics.types';
import './adminMetrics.css';

const DEFAULT_FILTERS: MetricsFilters = {
  months: 12,
  researcherType: 'all',
  riskLevel: 'all',
};

export function AdminMetricsDashboard() {
  const [filters, setFilters] = useState<MetricsFilters>(DEFAULT_FILTERS);
  const [summary, setSummary] = useState<AdminMetricsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshMetrics = useCallback(async (activeFilters: MetricsFilters) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminMetricsSummary(activeFilters);
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las estadísticas institucionales',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void getAdminMetricsSummary(filters)
      .then((data) => {
        if (!active) return;
        setSummary(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudieron cargar las estadísticas institucionales',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters]);

  const updateFilters = (updater: (prev: MetricsFilters) => MetricsFilters) => {
    setLoading(true);
    setError(null);
    setFilters(updater);
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    setError(null);
    try {
      await exportAdminMetricsExcel(filters);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo descargar el reporte Excel',
      );
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPdf = () => {
    if (!summary) return;
    exportAdminMetricsPdf(summary);
  };

  return (
    <div className="page metrics-page">
      <div className="page__header metrics-header">
        <div>
          <h1 className="page__title">Estadísticas e Indicadores CEISH</h1>
          <p className="page__subtitle">
            Cuadro de mando integral en tiempo real para rendición de cuentas,
            tiempos de atención y estratificación ética.
          </p>
        </div>

        <div className="metrics-header__actions">
          <button
            type="button"
            className="eval-btn eval-btn--outline"
            onClick={() => void refreshMetrics(filters)}
            disabled={loading}
          >
            {loading ? 'Actualizando...' : 'Actualizar'}
          </button>
          <button
            type="button"
            className="eval-btn eval-btn--outline"
            onClick={() => void handleExportExcel()}
            disabled={!summary || exportingExcel}
          >
            {exportingExcel ? 'Generando Excel...' : 'Exportar Excel (.xlsx)'}
          </button>
          <button
            type="button"
            className="eval-btn eval-btn--primary"
            onClick={handleExportPdf}
            disabled={!summary}
          >
            Exportar Reporte PDF
          </button>
        </div>
      </div>

      <div className="page__body">
        <section className="metrics-toolbar" aria-label="Filtros de indicadores">
          <label className="metrics-filter">
            <span>Periodo histórico</span>
            <select
              value={filters.months}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  months: Number(e.target.value),
                }))
              }
            >
              <option value={6}>Últimos 6 meses</option>
              <option value={12}>Últimos 12 meses</option>
              <option value={24}>Últimos 24 meses</option>
            </select>
          </label>

          <label className="metrics-filter">
            <span>Tipo de investigador</span>
            <select
              value={filters.researcherType}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  researcherType: e.target.value as ResearcherTypeFilter,
                }))
              }
            >
              <option value="all">Todos (Internos y Externos)</option>
              <option value="internal">Solo Internos ULEAM</option>
              <option value="external">Solo Externos</option>
            </select>
          </label>

          <label className="metrics-filter">
            <span>Nivel de riesgo</span>
            <select
              value={filters.riskLevel}
              onChange={(e) =>
                updateFilters((prev) => ({
                  ...prev,
                  riskLevel: e.target.value as RiskLevelFilter,
                }))
              }
            >
              <option value="all">Todos los niveles</option>
              <option value="no-risk">Sin riesgo</option>
              <option value="minimal-risk">Riesgo mínimo</option>
              <option value="greater-than-minimal">Riesgo mayor al mínimo</option>
              <option value="unclassified">Por clasificar</option>
            </select>
          </label>

          {summary && (
            <div className="metrics-source-badge">
              <span>
                Fuente:{' '}
                <strong>
                  {summary.dataSource === 'sql-view'
                    ? 'Vista SQL ext_vw_monthly_review_metrics'
                    : 'Agregación filtrada'}
                </strong>
              </span>
              <small>
                Corte: {new Date(summary.generatedAt).toLocaleTimeString('es-EC')}
              </small>
            </div>
          )}
        </section>

        {error && (
          <div className="metrics-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="eval-btn eval-btn--outline"
              onClick={() => void refreshMetrics(filters)}
            >
              Reintentar
            </button>
          </div>
        )}

        {loading && !summary ? (
          <div className="page__loading">
            <div className="pdf-spinner" />
            Cargando métricas institucionales...
          </div>
        ) : summary ? (
          <>
            <KPICardsGrid summary={summary} />

            <section className="metrics-charts-grid">
              <MonthlyComparisonChart
                monthlyComparison={summary.monthlyComparison}
              />
              <RiskBreakdownDonutChart
                riskBreakdown={summary.riskBreakdown}
                approvalRounds={summary.approvalRounds}
                kpis={summary.kpis}
              />
            </section>

            <section className="metrics-tables-grid">
              <article className="metrics-panel">
                <header className="metrics-panel__header">
                  <div>
                    <p className="metrics-panel__eyebrow">PROCEDENCIA</p>
                    <h2 className="metrics-panel__title">
                      Distribución por facultad / institución
                    </h2>
                  </div>
                </header>
                <div className="metrics-table-wrap">
                  <table className="metrics-table">
                    <thead>
                      <tr>
                        <th>Facultad / Institución</th>
                        <th>Tipo</th>
                        <th>Total</th>
                        <th>Aprobados</th>
                        <th>En curso</th>
                        <th>Prom. días</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.affiliationBreakdown.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="metrics-table__empty">
                            Sin registros para los filtros seleccionados.
                          </td>
                        </tr>
                      ) : (
                        summary.affiliationBreakdown.map((row) => (
                          <tr
                            key={`${row.researcherType}-${row.affiliation}`}
                          >
                            <td>{row.affiliation}</td>
                            <td>
                              <span
                                className={`metrics-pill metrics-pill--${row.researcherType}`}
                              >
                                {row.researcherType === 'external'
                                  ? 'Externo'
                                  : 'Interno'}
                              </span>
                            </td>
                            <td>
                              <strong>{row.totalSubmissions}</strong>
                            </td>
                            <td>{row.approvedCount}</td>
                            <td>{row.inProgressCount}</td>
                            <td>{row.avgTurnaroundDays} d</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </article>

              <article className="metrics-panel">
                <header className="metrics-panel__header">
                  <div>
                    <p className="metrics-panel__eyebrow">COMITÉ CEISH</p>
                    <h2 className="metrics-panel__title">
                      Carga y atención por miembro evaluador
                    </h2>
                  </div>
                </header>
                <div className="metrics-table-wrap">
                  <table className="metrics-table">
                    <thead>
                      <tr>
                        <th>Miembro</th>
                        <th>Estrat.</th>
                        <th>Calif. activas</th>
                        <th>Aprobadas</th>
                        <th>Prom. días</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.committeeWorkload.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="metrics-table__empty">
                            No hay miembros evaluadores registrados.
                          </td>
                        </tr>
                      ) : (
                        summary.committeeWorkload.map((member) => (
                          <tr key={member.memberId}>
                            <td>
                              <div className="metrics-member-cell">
                                <strong>{member.memberName}</strong>
                                <small>{member.memberEmail}</small>
                              </div>
                            </td>
                            <td>
                              {member.stratificationsCompleted}/
                              {member.stratificationsAssigned}
                            </td>
                            <td>{member.qualificationsActive}</td>
                            <td>{member.qualificationsApproved}</td>
                            <td>{member.avgResponseDays} d</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </article>
            </section>

            <article className="metrics-panel">
              <header className="metrics-panel__header">
                <div>
                  <p className="metrics-panel__eyebrow">DETALLE OPERATIVO</p>
                  <h2 className="metrics-panel__title">
                    Resumen consolidado de expedientes
                  </h2>
                </div>
                <span className="metrics-panel__counter">
                  Mostrando {summary.recentSubmissions.length} de{' '}
                  {summary.kpis.totalSubmissions}
                </span>
              </header>
              <div className="metrics-table-wrap">
                <table className="metrics-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Proyecto</th>
                      <th>Investigador</th>
                      <th>Procedencia</th>
                      <th>Riesgo</th>
                      <th>Estado</th>
                      <th>Ronda</th>
                      <th>Atención</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recentSubmissions.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="metrics-table__empty">
                          No hay expedientes que coincidan con el filtro.
                        </td>
                      </tr>
                    ) : (
                      summary.recentSubmissions.map((item) => (
                        <tr key={item.researchCode}>
                          <td>
                            <code className="metrics-code">
                              {item.researchCode}
                            </code>
                          </td>
                          <td className="metrics-title-cell">{item.title}</td>
                          <td>
                            <div className="metrics-member-cell">
                              <strong>{item.researcherName}</strong>
                              <small>
                                {item.researcherType === 'external'
                                  ? 'Externo'
                                  : 'Interno ULEAM'}
                              </small>
                            </div>
                          </td>
                          <td>{item.affiliation}</td>
                          <td>{item.riskLevel}</td>
                          <td>{item.stageLabel}</td>
                          <td>{item.roundClassification}</td>
                          <td>{item.turnaroundDays} d</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </>
        ) : null}
      </div>
    </div>
  );
}
