-- ============================================================================
-- Migración 109 (Extensión Vinculación - Tarea 9):
-- Vista analítica mensual e indicadores para el Dashboard de Administradores
-- ============================================================================

CREATE OR REPLACE VIEW ext_vw_monthly_review_metrics AS
SELECT 
  DATE_TRUNC('month', s.submitted_at) AS metric_month,
  COUNT(s.id) AS total_submissions,
  COUNT(CASE WHEN s.status = 'reviewed' THEN 1 END) AS total_reviewed,
  COUNT(CASE WHEN s.risk_level = 'no-risk' THEN 1 END) AS count_no_risk,
  COUNT(CASE WHEN s.risk_level = 'minimal-risk' THEN 1 END) AS count_minimal_risk,
  COUNT(CASE WHEN s.risk_level = 'greater-than-minimal' THEN 1 END) AS count_greater_risk,
  ROUND(AVG(EXTRACT(DAY FROM (COALESCE(s.reviewed_at, NOW()) - s.submitted_at)))::numeric, 1) AS avg_turnaround_days
FROM submissions s
GROUP BY DATE_TRUNC('month', s.submitted_at)
ORDER BY metric_month DESC;
