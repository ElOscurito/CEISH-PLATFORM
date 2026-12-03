-- ============================================================================
-- CEISH Platform — Datos de prueba (seed)
-- Se ejecuta después de schema.sql al crear el contenedor.
-- Usa UUIDs fijos para que las relaciones sean legibles y reproducibles.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- roles
-- ----------------------------------------------------------------------------
INSERT INTO roles (id, name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'student'),
  ('22222222-2222-2222-2222-222222222222', 'teacher'),
  ('33333333-3333-3333-3333-333333333333', 'admin');

-- ----------------------------------------------------------------------------
-- users  (todas las cuentas demo usan demo123; hash scrypt)
-- ----------------------------------------------------------------------------
INSERT INTO users (id, name, email, password, role_id) VALUES
  -- admin demo
  ('a0000000-0000-0000-0000-000000000001', 'Admin Demo',   'admin@ceish.edu',   'scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '33333333-3333-3333-3333-333333333333'),
  -- profesor demo
  ('b0000000-0000-0000-0000-000000000001', 'Profesor Demo','profesor@ceish.edu','scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '22222222-2222-2222-2222-222222222222'),
  ('b0000000-0000-0000-0000-000000000002', 'Miembro CEISH Demo','miembro@ceish.edu','scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '22222222-2222-2222-2222-222222222222'),
  ('b0000000-0000-0000-0000-000000000003', 'Miembro CEISH 01','miembro01@ceish.edu','scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '22222222-2222-2222-2222-222222222222'),
  ('b0000000-0000-0000-0000-000000000004', 'Miembro CEISH 02','miembro02@ceish.edu','scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '22222222-2222-2222-2222-222222222222'),
  ('b0000000-0000-0000-0000-000000000005', 'Miembro CEISH 03','miembro03@ceish.edu','scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '22222222-2222-2222-2222-222222222222'),
  ('b0000000-0000-0000-0000-000000000006', 'Miembro CEISH 04','miembro04@ceish.edu','scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '22222222-2222-2222-2222-222222222222'),
  ('b0000000-0000-0000-0000-000000000007', 'Miembro CEISH 05','miembro05@ceish.edu','scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '22222222-2222-2222-2222-222222222222'),
  ('b0000000-0000-0000-0000-000000000008', 'Miembro CEISH 06','miembro06@ceish.edu','scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '22222222-2222-2222-2222-222222222222'),
  -- estudiantes demo
  ('c0000000-0000-0000-0000-000000000001', 'Juan Pérez',   'juan@ceish.edu',    'scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '11111111-1111-1111-1111-111111111111'),
  ('c0000000-0000-0000-0000-000000000002', 'María López',  'maria@ceish.edu',   'scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '11111111-1111-1111-1111-111111111111'),
  ('c0000000-0000-0000-0000-000000000003', 'Carlos Ruiz',  'carlos@ceish.edu',  'scrypt$ceish-demo-salt$004b4334e2bed3392d1bde96cc8e586ce71017f4d2e41f6881ebd61330157250233389a55c5a3d120e024b589df757924ae011001fe61d34b1f46259a9db27cd', '11111111-1111-1111-1111-111111111111');

-- ----------------------------------------------------------------------------
-- project_types y review_templates
-- Semilla editable para que administración ajuste la matriz institucional.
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

-- ----------------------------------------------------------------------------
-- assignments  (el profesor demo tiene 3 estudiantes asignados)
-- ----------------------------------------------------------------------------
INSERT INTO assignments (teacher_id, student_id) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'),
  ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002'),
  ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003');

-- ----------------------------------------------------------------------------
-- submissions  (Juan tiene una entrega en revisión)
-- ----------------------------------------------------------------------------
-- Nota: el document_path apunta a un objeto de ejemplo que no existe físicamente
-- en MinIO. Para una visualización real, sube un PDF nuevo desde la interfaz.
INSERT INTO submissions (id, student_id, research_code, title, document_name, document_path, comment, status, submitted_at) VALUES
  ('d0000000-0000-0000-0000-000000000001',
   'c0000000-0000-0000-0000-000000000001',
   'CEISH-00001',
   'Proyecto de investigación de Juan Pérez',
   'Proyecto_Final_Juan.pdf',
   'documents/seed-proyecto-final-juan.pdf',
   'Primera versión del proyecto de investigación.',
   'submitted',
   NOW() - INTERVAL '3 days');

INSERT INTO submission_documents (
  submission_id, document_name, document_path, mime_type, size_bytes
) VALUES (
  'd0000000-0000-0000-0000-000000000001',
  'Proyecto_Final_Juan.pdf',
  'documents/seed-proyecto-final-juan.pdf',
  'application/pdf',
  1
);

INSERT INTO research_annexes (
  submission_id, annex_number, status, data, created_by, completed_at
) VALUES (
  'd0000000-0000-0000-0000-000000000001',
  11,
  'completed',
  jsonb_build_object(
    'researchCode', 'CEISH-00001',
    'title', 'Proyecto de investigación de Juan Pérez',
    'researcherName', 'Juan Pérez'
  ),
  'c0000000-0000-0000-0000-000000000001',
  NOW() - INTERVAL '3 days'
);

-- ----------------------------------------------------------------------------
-- reviews  (el profesor demo revisa la entrega de Juan)
-- ----------------------------------------------------------------------------
INSERT INTO reviews (id, submission_id, reviewer_id, comment, status) VALUES
  ('e0000000-0000-0000-0000-000000000001',
   'd0000000-0000-0000-0000-000000000001',
   'b0000000-0000-0000-0000-000000000001',
   '',
   'in-progress');

-- ----------------------------------------------------------------------------
-- review_stages  (4 etapas; la 1 completa, la 2 en progreso, 3 y 4 pendientes)
-- ----------------------------------------------------------------------------
INSERT INTO review_stages (id, review_id, stage_number, status, completed_at) VALUES
  ('f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 1, 'completed',   NOW() - INTERVAL '1 day'),
  ('f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 2, 'in-progress', NULL),
  ('f0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', 3, 'pending',     NULL),
  ('f0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000001', 4, 'pending',     NULL);

-- ----------------------------------------------------------------------------
-- criteria_evaluations  (criterios de la etapa 1, ya evaluados)
-- ----------------------------------------------------------------------------
INSERT INTO criteria_evaluations (id, stage_id, criterion, status, comment) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'f0000000-0000-0000-0000-000000000001', 'El documento contiene una introducción clara', 'approved', 'Introducción bien planteada.'),
  ('00000000-0000-0000-0000-0000000000a2', 'f0000000-0000-0000-0000-000000000001', 'Los objetivos están claramente definidos',    'approved', ''),
  ('00000000-0000-0000-0000-0000000000a3', 'f0000000-0000-0000-0000-000000000001', 'La hipótesis o pregunta de investigación está planteada', 'rejected', 'Falta precisar la hipótesis.'),
  -- criterios de la etapa 2 (en progreso, aún pendientes)
  ('00000000-0000-0000-0000-0000000000b1', 'f0000000-0000-0000-0000-000000000002', 'La metodología es apropiada para el tipo de investigación', 'pending', ''),
  ('00000000-0000-0000-0000-0000000000b2', 'f0000000-0000-0000-0000-000000000002', 'La población de estudio está correctamente definida',       'pending', '');

-- ----------------------------------------------------------------------------
-- annotations  (una marca sobre el PDF para el criterio rechazado)
-- ----------------------------------------------------------------------------
INSERT INTO annotations (criteria_evaluation_id, page_number, x, y, width, height, comment) VALUES
  ('00000000-0000-0000-0000-0000000000a3', 2, 15.5, 42.0, 60.0, 8.5, 'Aquí debería ir la hipótesis explícita.');
