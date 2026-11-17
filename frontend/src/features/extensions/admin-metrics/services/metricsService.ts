import { apiErrorMessage, apiFetch, apiGet } from '../../../../services/http';
import type { AdminMetricsSummary, MetricsFilters } from '../types/metrics.types';

function buildQueryString(filters?: Partial<MetricsFilters>): string {
  const params = new URLSearchParams();
  if (filters?.months) params.set('months', String(filters.months));
  if (filters?.researcherType && filters.researcherType !== 'all') {
    params.set('researcherType', filters.researcherType);
  }
  if (filters?.riskLevel && filters.riskLevel !== 'all') {
    params.set('riskLevel', filters.riskLevel);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function escapeHtml(value: string | number): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function getAdminMetricsSummary(
  filters?: Partial<MetricsFilters>,
): Promise<AdminMetricsSummary> {
  const qs = buildQueryString(filters);
  return apiGet<AdminMetricsSummary>(`/api/extensions/admin/metrics/summary${qs}`);
}

export async function exportAdminMetricsExcel(
  filters?: Partial<MetricsFilters>,
): Promise<void> {
  const qs = buildQueryString(filters);
  const response = await apiFetch(
    `/api/extensions/admin/metrics/export-excel${qs}`,
  );
  if (!response.ok) {
    throw new Error(
      await apiErrorMessage(response, 'No se pudo generar el archivo Excel'),
    );
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fileName =
    match?.[1] ?? `ceish-estadisticas-${new Date().toISOString().slice(0, 10)}.xlsx`;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportAdminMetricsPdf(summary: AdminMetricsSummary): void {
  const printWindow = window.open('', '_blank', 'width=1024,height=768');
  if (!printWindow) {
    window.print();
    return;
  }

  const generatedDate = new Date(summary.generatedAt).toLocaleString('es-EC');
  const monthlyRows = summary.monthlyComparison.series
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.monthLabel)}</td>
        <td>${item.totalSubmissions}</td>
        <td>${item.totalReviewed}</td>
        <td>${item.countNoRisk}</td>
        <td>${item.countMinimalRisk}</td>
        <td>${item.countGreaterRisk}</td>
        <td>${item.avgTurnaroundDays} días</td>
      </tr>`,
    )
    .join('');

  const affiliationRows = summary.affiliationBreakdown
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.affiliation)}</td>
        <td>${item.researcherType === 'external' ? 'Externo' : 'Interno ULEAM'}</td>
        <td>${item.totalSubmissions}</td>
        <td>${item.approvedCount}</td>
        <td>${item.inProgressCount}</td>
        <td>${item.avgTurnaroundDays} días</td>
      </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Informe Estadístico CEISH-ULEAM</title>
  <style>
    body { font-family: Arial, sans-serif; color: #111827; margin: 32px; line-height: 1.4; }
    header { border-bottom: 2px solid #b91c1c; padding-bottom: 12px; margin-bottom: 20px; }
    h1 { margin: 0 0 4px; font-size: 20px; color: #111827; }
    .meta { font-size: 12px; color: #4b5563; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0 24px; }
    .kpi { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; background: #f9fafb; }
    .kpi span { display: block; font-size: 11px; color: #6b7280; }
    .kpi strong { font-size: 20px; color: #111827; }
    h2 { font-size: 14px; margin: 20px 0 8px; color: #991b1b; text-transform: uppercase; letter-spacing: .04em; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; }
    th { background: #f3f4f6; font-weight: 700; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <header>
    <h1>CEISH-ULEAM — Informe Consolidado de Estadísticas e Indicadores</h1>
    <div class="meta">Generado el: ${escapeHtml(generatedDate)} · Ventana: Últimos ${summary.appliedFilters.months} meses</div>
  </header>

  <section class="kpi-grid">
    <div class="kpi"><span>Total proyectos</span><strong>${summary.kpis.totalSubmissions}</strong></div>
    <div class="kpi"><span>En curso</span><strong>${summary.kpis.inProgressCount}</strong></div>
    <div class="kpi"><span>Aprobados</span><strong>${summary.kpis.approvedCount}</strong></div>
    <div class="kpi"><span>Cerrados totales</span><strong>${summary.kpis.closedCount}</strong></div>
    <div class="kpi"><span>Tiempo promedio</span><strong>${summary.kpis.avgTurnaroundDays} días</strong></div>
    <div class="kpi"><span>Aprobación 1ra ronda</span><strong>${summary.kpis.firstRoundApprovalRate}%</strong></div>
    <div class="kpi"><span>Proyectos internos</span><strong>${summary.kpis.internalSubmissionsCount}</strong></div>
    <div class="kpi"><span>Proyectos externos</span><strong>${summary.kpis.externalSubmissionsCount}</strong></div>
  </section>

  <h2>Comparativa Mensual</h2>
  <table>
    <thead>
      <tr>
        <th>Mes</th><th>Enviados</th><th>Revisados</th><th>Sin riesgo</th>
        <th>Riesgo mínimo</th><th>Riesgo mayor</th><th>Tiempo promedio</th>
      </tr>
    </thead>
    <tbody>${monthlyRows || '<tr><td colspan="7">Sin registros en el periodo</td></tr>'}</tbody>
  </table>

  <h2>Distribución por Facultad / Institución</h2>
  <table>
    <thead>
      <tr>
        <th>Facultad / Institución</th><th>Tipo</th><th>Total</th>
        <th>Aprobados</th><th>En curso</th><th>Días promedio</th>
      </tr>
    </thead>
    <tbody>${affiliationRows || '<tr><td colspan="6">Sin registros disponibles</td></tr>'}</tbody>
  </table>

  <script>
    window.addEventListener('load', () => { window.print(); });
  </script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
