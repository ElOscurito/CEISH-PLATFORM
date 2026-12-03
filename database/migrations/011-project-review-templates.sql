-- ============================================================================
-- Plantillas de revisión por tipo de proyecto
-- Migración incremental e idempotente.
-- ============================================================================

CREATE TABLE IF NOT EXISTS project_types (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        VARCHAR(40) NOT NULL UNIQUE,
  name        VARCHAR(120) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  SMALLINT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_types_active
  ON project_types(is_active, sort_order);

CREATE TABLE IF NOT EXISTS review_templates (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_type_id  UUID NOT NULL REFERENCES project_types(id) ON DELETE RESTRICT,
  name             VARCHAR(160) NOT NULL,
  version          INTEGER NOT NULL CHECK (version >= 1),
  status           VARCHAR(20) NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft', 'published', 'archived')),
  checklist_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by       UUID REFERENCES users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at     TIMESTAMPTZ,
  CONSTRAINT review_templates_version_unique UNIQUE (project_type_id, version)
);

CREATE INDEX IF NOT EXISTS idx_review_templates_project_type
  ON review_templates(project_type_id, status, version DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_review_templates_one_published
  ON review_templates(project_type_id)
  WHERE status = 'published';

CREATE TABLE IF NOT EXISTS review_template_annex_requirements (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id  UUID NOT NULL REFERENCES review_templates(id) ON DELETE CASCADE,
  annex_number SMALLINT NOT NULL
                 CHECK (annex_number IN (11, 12, 13, 23, 27)),
  stage        VARCHAR(20) NOT NULL DEFAULT 'qualification'
                 CHECK (stage IN ('qualification', 'closure')),
  is_required  BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT review_template_annex_unique UNIQUE (template_id, annex_number)
);

CREATE INDEX IF NOT EXISTS idx_review_template_annex_template
  ON review_template_annex_requirements(template_id);

ALTER TABLE submissions
  ADD COLUMN IF NOT EXISTS project_type_id UUID
    REFERENCES project_types(id) ON DELETE RESTRICT;
ALTER TABLE submissions
  ADD COLUMN IF NOT EXISTS review_template_id UUID
    REFERENCES review_templates(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_submissions_project_type
  ON submissions(project_type_id);
CREATE INDEX IF NOT EXISTS idx_submissions_review_template
  ON submissions(review_template_id);

-- ----------------------------------------------------------------------------
-- Semilla editable: tipos de proyecto y plantilla base.
-- La matriz de anexos es un punto de partida; administración la ajusta.
-- ----------------------------------------------------------------------------
INSERT INTO project_types (id, code, name, description, sort_order) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'tesis-grado', 'Tesis de grado', 'Trabajo de titulación de grado.', 10),
  ('a1000000-0000-0000-0000-000000000002', 'tesis-posgrado', 'Tesis de posgrado o maestría', 'Trabajo de titulación de posgrado.', 20),
  ('a1000000-0000-0000-0000-000000000003', 'articulo-cientifico', 'Artículo científico', 'Investigación destinada a publicación científica.', 30),
  ('a1000000-0000-0000-0000-000000000004', 'proyecto-innovacion', 'Proyecto de innovación', 'Proyecto de innovación y desarrollo.', 40),
  ('a1000000-0000-0000-0000-000000000005', 'ensayo-clinico', 'Ensayo clínico', 'Estudio experimental con intervención en participantes.', 50)
ON CONFLICT (code) DO NOTHING;

WITH checklist AS (
  SELECT $json$
  [
    {"component":"Título","criteria":[{"id":"title","characteristic":"Refleja el contenido del trabajo, hace referencia a la población y evidencia elementos éticos."}]},
    {"component":"Justificación del problema","criteria":[{"id":"problem-justification","characteristic":"Presenta valor social, señala la importancia del problema, pertenece a una línea de investigación de la ULEAM y evidencia elementos éticos."}]},
    {"component":"Descripción del problema","criteria":[{"id":"problem-description","characteristic":"Es clara y precisa; delimita tiempo, espacio y persona; se refiere a ciencias de la vida o medio ambiente e identifica grupos vulnerables."}]},
    {"component":"Fundamentación teórica","criteria":[{"id":"theoretical-foundation","characteristic":"Es específica del problema, incluye bibliografía actualizada y aborda aspectos bioéticos."}]},
    {"component":"Objetivos","criteria":[{"id":"objectives","characteristic":"Son claros, precisos, concordantes, alcanzables y consideran elementos éticos o grupos vulnerables."}]},
    {"component":"Hipótesis","criteria":[{"id":"hypothesis","characteristic":"Está fundamentada en el conocimiento actual y es empíricamente comprobable."},{"id":"hypothesis-bioethics","characteristic":"Considera aspectos bioéticos, aunque sean implícitos."}]},
    {"component":"Metodología","criteria":[{"id":"method-study-type","characteristic":"Señala el tipo de estudio."},{"id":"method-population-sample","characteristic":"El universo y la muestra son adecuados."},{"id":"method-inclusion-exclusion","characteristic":"Define criterios de inclusión y exclusión."},{"id":"method-variables","characteristic":"Las variables son susceptibles de medición."},{"id":"method-data-collection","characteristic":"El procedimiento de recolección de datos está claro."},{"id":"method-tools","characteristic":"Incluye herramientas para la recolección de datos."},{"id":"method-recruitment","characteristic":"Explica cómo se reclutan las personas participantes, si aplica."},{"id":"method-resources-timeline","characteristic":"Los recursos y el cronograma son adecuados."},{"id":"method-bioethics","characteristic":"Considera aspectos bioéticos."}]},
    {"component":"Consideraciones éticas","criteria":[{"id":"ethics-confidentiality","characteristic":"Confidencialidad."},{"id":"ethics-autonomy","characteristic":"Autonomía de participantes, si aplica."},{"id":"ethics-animals","characteristic":"Cumple las normas de investigación con animales, si aplica."},{"id":"ethics-plants","characteristic":"Cumple los aspectos éticos de investigación con plantas, si aplica."},{"id":"ethics-environment","characteristic":"Protege el medio ambiente, suelos, aguas y aire."},{"id":"ethics-risk-benefit","characteristic":"Mantiene un balance adecuado entre riesgo y beneficio."},{"id":"ethics-resource-distribution","characteristic":"Considera la distribución equitativa de recursos, si aplica."},{"id":"ethics-vulnerable-population","characteristic":"Protege a la población vulnerable, si aplica."},{"id":"ethics-fair-selection","characteristic":"La selección de participantes es equitativa."},{"id":"ethics-consent-process","characteristic":"Describe el proceso de obtención del consentimiento informado, si aplica."},{"id":"ethics-consent-document","characteristic":"El documento de consentimiento informado cumple los criterios del comité."},{"id":"ethics-conflict-interest","characteristic":"Incluye declaración de conflicto de intereses."},{"id":"ethics-conscientious-objection","characteristic":"Incluye declaración de objeción de conciencia cuando corresponde."},{"id":"ethics-commercial-agency","characteristic":"Declara relación con perfumería, cosméticos, bebidas alcohólicas u otra agencia lucrativa, si aplica."}]},
    {"component":"Consideraciones jurídicas","criteria":[{"id":"legal-researcher-suitability","characteristic":"Idoneidad de los investigadores."},{"id":"legal-bioethics-training","characteristic":"Algún investigador tiene formación básica en bioética."},{"id":"legal-participant-benefits","characteristic":"Los participantes serán beneficiados con los resultados, si aplica."},{"id":"legal-results-disclosure","characteristic":"Los participantes serán informados de los resultados."},{"id":"legal-compensation","characteristic":"Considera compensación de gastos y daños, si aplica."},{"id":"legal-insurance","characteristic":"Considera una póliza para participantes, si aplica."},{"id":"legal-sensitive-information","characteristic":"Protege información sensible de interés para el Estado ecuatoriano."},{"id":"legal-national-heritage","characteristic":"Protege el patrimonio del Estado ecuatoriano."},{"id":"legal-other","characteristic":"Otro aspecto jurídico relevante."}]},
    {"component":"Referencias bibliográficas","criteria":[{"id":"references","characteristic":"Cumple el formato exigido (APA, Vancouver u otro) y la actualización requerida."}]}
  ]
  $json$::jsonb AS schema
), template_seed (code, template_id, name) AS (
  VALUES
    ('tesis-grado', 'e1000000-0000-0000-0000-000000000001'::uuid, 'Plantilla base · Tesis de grado'),
    ('tesis-posgrado', 'e1000000-0000-0000-0000-000000000002'::uuid, 'Plantilla base · Tesis de posgrado o maestría'),
    ('articulo-cientifico', 'e1000000-0000-0000-0000-000000000003'::uuid, 'Plantilla base · Artículo científico'),
    ('proyecto-innovacion', 'e1000000-0000-0000-0000-000000000004'::uuid, 'Plantilla base · Proyecto de innovación'),
    ('ensayo-clinico', 'e1000000-0000-0000-0000-000000000005'::uuid, 'Plantilla base · Ensayo clínico')
)
INSERT INTO review_templates (
  id, project_type_id, name, version, status, checklist_schema, published_at
)
SELECT ts.template_id, p.id, ts.name, 1, 'published', c.schema, NOW()
FROM template_seed ts
JOIN project_types p ON p.code = ts.code
CROSS JOIN checklist c
ON CONFLICT (project_type_id, version) DO NOTHING;

INSERT INTO review_template_annex_requirements (
  template_id, annex_number, stage, is_required
)
SELECT rt.id, requirements.annex_number, requirements.stage, requirements.is_required
FROM review_templates rt
JOIN project_types p ON p.id = rt.project_type_id
CROSS JOIN (
  VALUES
    (11, 'qualification', TRUE),
    (12, 'qualification', TRUE),
    (13, 'closure', TRUE),
    (23, 'qualification', FALSE),
    (27, 'qualification', FALSE)
) AS requirements(annex_number, stage, is_required)
WHERE p.code IN (
  'tesis-grado', 'tesis-posgrado', 'articulo-cientifico',
  'proyecto-innovacion', 'ensayo-clinico'
)
AND rt.version = 1
ON CONFLICT (template_id, annex_number) DO NOTHING;
