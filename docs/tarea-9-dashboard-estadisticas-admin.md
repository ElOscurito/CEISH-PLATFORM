# Tarea 9: Dashboard Integral de Estadísticas e Indicadores para Administradores

Módulo de extensión desacoplado implementado en la rama `feature/ext-admin-dashboard` para el cuadro de mando ejecutivo del Comité de Ética de Investigación en Seres Humanos (CEISH-ULEAM).

## 1. Base de Datos y Vista Analítica

- **Migración aditiva:** `database/migrations/109-ext-admin-metrics-view.sql` (reflejada también en `database/schema.sql`).
- **Vista SQL:** `ext_vw_monthly_review_metrics`.
  - Agrupa por mes (`DATE_TRUNC('month', s.submitted_at)`) la cantidad total de investigaciones enviadas, revisadas (`status = 'reviewed'`), distribución por nivel de riesgo (`no-risk`, `minimal-risk`, `greater-than-minimal`) y promedio de días de atención (`avg_turnaround_days`).
  - No altera tablas, columnas ni restricciones del esquema troncal de Titulación.

Aplicar en instalaciones existentes mediante:

```bash
node scripts/migrate.mjs
```

## 2. Backend NestJS (`backend/src/modules/extensions/metrics/`)

Todos los endpoints están protegidos con `AuthGuard` y `RolesGuard` restringidos exclusivamente al rol `admin`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/extensions/admin/metrics/summary` | Retorna KPIs consolidados, serie mensual (consultando `ext_vw_monthly_review_metrics` con fallback seguro si se aplican filtros específicos o la vista aún no existe), comparativa mes actual vs. previo, distribución por nivel de riesgo, proporción de aprobación en 1ra ronda vs. subsanación, distribución por facultad/institución y carga por miembro evaluador. |
| `GET` | `/api/extensions/admin/metrics/export-excel` | Genera y descarga un libro Excel `.xlsx` multihoja (`Resumen KPIs`, `Comparativa Mensual`, `Afiliaciones y Riesgo`, `Desempeno Comite`, `Detalle Investigaciones`). |

### Parámetros de consulta soportados

- `months` (`1` a `24`, por defecto `12`)
- `researcherType`: `all` | `internal` | `external`
- `riskLevel`: `all` | `no-risk` | `minimal-risk` | `greater-than-minimal` | `unclassified`

## 3. Frontend React (`frontend/src/features/extensions/admin-metrics/`)

- **Ruta:** `/admin/estadisticas` (integrada en `AppShell.tsx` bajo el rol `admin`).
- **Componentes principales:**
  - `AdminMetricsDashboard.tsx`: Vista principal con barra de filtros, selector de periodo, indicador de fuente de datos y acciones de exportación.
  - `KPICardsGrid.tsx`: Tarjetas de indicadores clave (total proyectos, en curso, aprobados, cerrados/cancelados, tiempo promedio en días, internos vs. externos y miembros activos).
  - `MonthlyComparisonChart.tsx`: Comparativa Mes Actual vs. Mes Previo con variaciones porcentuales y gráfico de barras agrupadas SVG interactivo.
  - `RiskBreakdownDonutChart.tsx`: Gráfico de dona SVG por nivel de riesgo ético y barras comparativas de aprobación en 1ra ronda vs. subsanaciones e internos vs. externos.
  - `services/metricsService.ts`: Consumo de endpoints `/api/extensions/admin/metrics/*`, descarga `.xlsx` y generación de reporte imprimible/PDF institucional.

## 4. Criterios de Aceptación Verificados

- Muestra los indicadores consolidados de investigaciones, riesgos, origen (interno/externo) y miembros evaluadores.
- Compara gráficamente el mes actual frente al mes previo y la serie histórica mensual.
- Consulta la vista SQL optimizada `ext_vw_monthly_review_metrics` sin bloquear tablas transaccionales.
- Permite exportar datos consolidados en Excel (`.xlsx`) y generar reporte institucional en PDF.
