import type {
  AdminMetricsSummary,
  RiskBreakdownItem,
} from '../types/metrics.types';

interface Props {
  riskBreakdown: RiskBreakdownItem[];
  approvalRounds: AdminMetricsSummary['approvalRounds'];
  kpis: AdminMetricsSummary['kpis'];
}

const RISK_COLORS: Record<RiskBreakdownItem['key'], string> = {
  'no-risk': '#3bc47c',
  'minimal-risk': '#f1b64e',
  'greater-than-minimal': '#ef3e3a',
  unclassified: '#64748b',
};

export function RiskBreakdownDonutChart({
  riskBreakdown,
  approvalRounds,
  kpis,
}: Props) {
  const totalRisk = riskBreakdown.reduce((sum, item) => sum + item.count, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const segments = riskBreakdown.reduce<
    Array<RiskBreakdownItem & { dash: number; offset: number }>
  >((acc, item) => {
    const prevUsed = acc.reduce((sum, seg) => sum + seg.dash, 0);
    const ratio = totalRisk > 0 ? item.count / totalRisk : 0;
    const dash = ratio * circumference;
    acc.push({
      ...item,
      dash,
      offset: -prevUsed,
    });
    return acc;
  }, []);

  const totalApproved = approvalRounds.firstRoundApproved + approvalRounds.withCorrections;
  const firstRoundPct =
    totalApproved > 0
      ? Math.round((approvalRounds.firstRoundApproved / totalApproved) * 100)
      : 0;
  const correctionPct = totalApproved > 0 ? 100 - firstRoundPct : 0;

  const totalOrigin = kpis.internalSubmissionsCount + kpis.externalSubmissionsCount;
  const internalPct =
    totalOrigin > 0
      ? Math.round((kpis.internalSubmissionsCount / totalOrigin) * 100)
      : 0;
  const externalPct = totalOrigin > 0 ? 100 - internalPct : 0;

  return (
    <article className="metrics-panel">
      <header className="metrics-panel__header">
        <div>
          <p className="metrics-panel__eyebrow">ESTRATIFICACIÓN Y RONDAS</p>
          <h2 className="metrics-panel__title">Niveles de riesgo y resoluciones</h2>
        </div>
      </header>

      <div className="metrics-donut-layout">
        <div className="metrics-donut-wrap">
          <svg
            width="156"
            height="156"
            viewBox="0 0 156 156"
            role="img"
            aria-label="Distribución de proyectos por nivel de riesgo ético"
          >
            <circle
              cx="78"
              cy="78"
              r={radius}
              fill="none"
              stroke="#20262f"
              strokeWidth="20"
            />
            {totalRisk > 0 &&
              segments.map((seg) =>
                seg.dash > 0 ? (
                  <circle
                    key={seg.key}
                    cx="78"
                    cy="78"
                    r={radius}
                    fill="none"
                    stroke={RISK_COLORS[seg.key]}
                    strokeWidth="20"
                    strokeDasharray={`${seg.dash} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    transform="rotate(-90 78 78)"
                  >
                    <title>{`${seg.label}: ${seg.count} (${seg.percentage}%)`}</title>
                  </circle>
                ) : null,
              )}
          </svg>
          <div className="metrics-donut-center">
            <strong>{totalRisk}</strong>
            <span>Proyectos</span>
          </div>
        </div>

        <ul className="metrics-risk-list">
          {riskBreakdown.map((item) => (
            <li key={item.key}>
              <span className="metrics-risk-list__label">
                <i style={{ backgroundColor: RISK_COLORS[item.key] }} />
                {item.label}
              </span>
              <strong>
                {item.count} <small>({item.percentage}%)</small>
              </strong>
            </li>
          ))}
        </ul>
      </div>

      <div className="metrics-ratios">
        <div className="metrics-ratio-row">
          <div className="metrics-ratio-row__head">
            <span>Aprobación en 1ra ronda vs. con correcciones</span>
            <small>
              {approvalRounds.firstRoundApproved} 1ra ronda ·{' '}
              {approvalRounds.withCorrections} subsanados
            </small>
          </div>
          <div className="metrics-progress-track">
            <span
              className="metrics-progress-fill metrics-progress-fill--green"
              style={{ width: `${firstRoundPct}%` }}
            />
            <span
              className="metrics-progress-fill metrics-progress-fill--amber"
              style={{ width: `${correctionPct}%` }}
            />
          </div>
        </div>

        <div className="metrics-ratio-row">
          <div className="metrics-ratio-row__head">
            <span>Investigadores internos ULEAM vs. externos</span>
            <small>
              {kpis.internalSubmissionsCount} internos ({internalPct}%) ·{' '}
              {kpis.externalSubmissionsCount} externos ({externalPct}%)
            </small>
          </div>
          <div className="metrics-progress-track">
            <span
              className="metrics-progress-fill metrics-progress-fill--blue"
              style={{ width: `${internalPct}%` }}
            />
            <span
              className="metrics-progress-fill metrics-progress-fill--violet"
              style={{ width: `${externalPct}%` }}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
