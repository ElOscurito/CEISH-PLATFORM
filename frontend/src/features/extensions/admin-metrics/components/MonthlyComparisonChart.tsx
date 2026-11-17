import { useState } from 'react';
import type { AdminMetricsSummary } from '../types/metrics.types';

interface Props {
  monthlyComparison: AdminMetricsSummary['monthlyComparison'];
}

function formatDeltaBadge(delta: number | null, suffix = '%'): {
  text: string;
  tone: 'up' | 'down' | 'flat';
} {
  if (delta === null) {
    return { text: 'Sin base previa', tone: 'flat' };
  }
  if (delta > 0) {
    return { text: `+${delta}${suffix} vs mes previo`, tone: 'up' };
  }
  if (delta < 0) {
    return { text: `${delta}${suffix} vs mes previo`, tone: 'down' };
  }
  return { text: `Sin cambio (0${suffix})`, tone: 'flat' };
}

export function MonthlyComparisonChart({ monthlyComparison }: Props) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const {
    series,
    currentMonth,
    previousMonth,
    submissionsDeltaPct,
    reviewedDeltaPct,
    turnaroundDeltaDays,
  } = monthlyComparison;

  const maxCount = Math.max(
    1,
    ...series.map((item) => Math.max(item.totalSubmissions, item.totalReviewed)),
  );

  const subDelta = formatDeltaBadge(submissionsDeltaPct);
  const revDelta = formatDeltaBadge(reviewedDeltaPct);

  const chartHeight = 200;
  const chartTop = 18;
  const barAreaHeight = 148;
  const groupWidth = Math.max(54, Math.min(86, 560 / Math.max(1, series.length)));
  const svgWidth = Math.max(420, series.length * groupWidth + 32);

  return (
    <article className="metrics-panel">
      <header className="metrics-panel__header">
        <div>
          <p className="metrics-panel__eyebrow">TENDENCIA MENSUAL</p>
          <h2 className="metrics-panel__title">Comparativa mensual de proyectos</h2>
        </div>
        <div className="metrics-legend">
          <span className="metrics-legend__item">
            <i className="metrics-dot metrics-dot--submitted" /> Enviados
          </span>
          <span className="metrics-legend__item">
            <i className="metrics-dot metrics-dot--reviewed" /> Revisados
          </span>
        </div>
      </header>

      <div className="metrics-month-compare">
        <div className="metrics-month-compare__box">
          <span>Mes actual ({currentMonth.monthLabel})</span>
          <strong>{currentMonth.totalSubmissions} enviados</strong>
          <small>
            {currentMonth.totalReviewed} revisados · {currentMonth.avgTurnaroundDays} d prom.
          </small>
        </div>

        <div className="metrics-month-compare__box">
          <span>Mes previo ({previousMonth.monthLabel})</span>
          <strong>{previousMonth.totalSubmissions} enviados</strong>
          <small>
            {previousMonth.totalReviewed} revisados · {previousMonth.avgTurnaroundDays} d prom.
          </small>
        </div>

        <div className="metrics-month-compare__deltas">
          <span className={`metrics-delta metrics-delta--${subDelta.tone}`}>
            Envíos: {subDelta.text}
          </span>
          <span className={`metrics-delta metrics-delta--${revDelta.tone}`}>
            Revisados: {revDelta.text}
          </span>
          {turnaroundDeltaDays !== null && (
            <span className="metrics-delta metrics-delta--flat">
              Atención: {turnaroundDeltaDays > 0 ? `+${turnaroundDeltaDays}` : turnaroundDeltaDays} d
            </span>
          )}
        </div>
      </div>

      {series.length === 0 ? (
        <div className="metrics-empty-chart">
          No existen registros mensuales para los filtros seleccionados.
        </div>
      ) : (
        <div className="metrics-chart-scroll">
          <svg
            className="metrics-bar-svg"
            viewBox={`0 0 ${svgWidth} ${chartHeight}`}
            role="img"
            aria-label="Gráfico comparativo mensual de proyectos enviados y revisados"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = chartTop + barAreaHeight * (1 - ratio);
              const tick = Math.round(maxCount * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1="28"
                    y1={y}
                    x2={svgWidth - 8}
                    y2={y}
                    stroke="#252b34"
                    strokeDasharray="3 3"
                  />
                  <text x="4" y={y + 4} fill="#76808d" fontSize="10">
                    {tick}
                  </text>
                </g>
              );
            })}

            {series.map((item, idx) => {
              const xCenter = 36 + idx * groupWidth + groupWidth / 2;
              const subHeight = (item.totalSubmissions / maxCount) * barAreaHeight;
              const revHeight = (item.totalReviewed / maxCount) * barAreaHeight;
              const barWidth = Math.min(18, Math.max(11, groupWidth * 0.24));
              const isHovered = hoveredIndex === idx;

              return (
                <g
                  key={item.monthKey}
                  className="metrics-bar-group"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                >
                  {isHovered && (
                    <rect
                      x={xCenter - groupWidth * 0.42}
                      y={chartTop - 4}
                      width={groupWidth * 0.84}
                      height={barAreaHeight + 8}
                      rx="6"
                      fill="rgba(255,255,255,0.035)"
                    />
                  )}
                  <rect
                    x={xCenter - barWidth - 2}
                    y={chartTop + barAreaHeight - subHeight}
                    width={barWidth}
                    height={Math.max(2, subHeight)}
                    rx="4"
                    fill="#ef3e3a"
                  >
                    <title>
                      {`${item.monthLabel}: ${item.totalSubmissions} enviados, ${item.totalReviewed} revisados (${item.avgTurnaroundDays} días prom.)`}
                    </title>
                  </rect>
                  <rect
                    x={xCenter + 2}
                    y={chartTop + barAreaHeight - revHeight}
                    width={barWidth}
                    height={Math.max(2, revHeight)}
                    rx="4"
                    fill="#3bc47c"
                  >
                    <title>
                      {`${item.monthLabel}: ${item.totalReviewed} revisados`}
                    </title>
                  </rect>
                  <text
                    x={xCenter}
                    y={chartTop + barAreaHeight + 17}
                    textAnchor="middle"
                    fill={isHovered ? '#f3f4f6' : '#8a93a0'}
                    fontSize="10"
                    fontWeight={isHovered ? '700' : '500'}
                  >
                    {item.monthLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {hoveredIndex !== null && series[hoveredIndex] && (
        <div className="metrics-chart-tooltip">
          <strong>{series[hoveredIndex].monthLabel}:</strong>{' '}
          {series[hoveredIndex].totalSubmissions} enviados ·{' '}
          {series[hoveredIndex].totalReviewed} revisados ·{' '}
          {series[hoveredIndex].avgTurnaroundDays} días promedio
        </div>
      )}
    </article>
  );
}
