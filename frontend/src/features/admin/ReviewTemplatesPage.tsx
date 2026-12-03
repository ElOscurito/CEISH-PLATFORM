import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ANNEX_12_SECTIONS } from '../../shared/annex12';
import {
  reviewTemplateService,
  type AnnexRequirement,
  type ProjectType,
  type ReviewTemplate,
} from '../../services/reviewTemplateService';
import './admin.css';

const ANNEX_NUMBERS = [11, 12, 13, 23, 27] as const;
const STATUS_LABEL = {
  draft: 'Borrador',
  published: 'Publicada',
  archived: 'Archivada',
} as const;

function defaultRequirements(): AnnexRequirement[] {
  return ANNEX_NUMBERS.map((annexNumber) => ({
    annexNumber,
    stage: annexNumber === 13 ? 'closure' : 'qualification',
    isRequired: [11, 12, 13].includes(annexNumber),
  }));
}

function criteriaFromTemplate(template: ReviewTemplate): Set<string> {
  const ids = new Set<string>();
  for (const section of template.checklistSchema ?? []) {
    for (const criterion of section.criteria) ids.add(criterion.id);
  }
  return ids;
}

export function ReviewTemplatesPage() {
  const [types, setTypes] = useState<ProjectType[]>([]);
  const [templates, setTemplates] = useState<ReviewTemplate[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [selectedDraft, setSelectedDraft] = useState<ReviewTemplate | null>(null);
  const [draftName, setDraftName] = useState('');
  const [selectedCriteria, setSelectedCriteria] = useState<Set<string>>(new Set());
  const [requirements, setRequirements] = useState<AnnexRequirement[]>(defaultRequirements);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeDescription, setNewTypeDescription] = useState('');
  const [editingType, setEditingType] = useState(false);
  const [editTypeName, setEditTypeName] = useState('');
  const [editTypeDescription, setEditTypeDescription] = useState('');
  const [editTypeActive, setEditTypeActive] = useState(true);

  const reload = async (typeId = selectedTypeId) => {
    const [nextTypes, nextTemplates] = await Promise.all([
      reviewTemplateService.getProjectTypes(),
      reviewTemplateService.getTemplates(typeId || undefined),
    ]);
    setTypes(nextTypes.map((type) => ({
      ...type,
      isActive: (type as ProjectType & { isActive?: boolean }).isActive ?? true,
    })));
    setTemplates(nextTemplates);
    if (!selectedTypeId && nextTypes[0]) setSelectedTypeId(nextTypes[0].id);
  };

  useEffect(() => {
    void reviewTemplateService.getProjectTypes()
      .then(async (nextTypes) => {
        setTypes(nextTypes);
        const firstId = nextTypes[0]?.id ?? '';
        setSelectedTypeId(firstId);
        setTemplates(await reviewTemplateService.getTemplates(firstId || undefined));
      })
      .catch((cause: Error) => setMessage(cause.message))
      .finally(() => setLoading(false));
  }, []);

  const typeTemplates = useMemo(
    () => templates.filter((template) => template.projectTypeId === selectedTypeId),
    [templates, selectedTypeId],
  );
  const selectedType = types.find((type) => type.id === selectedTypeId) ?? null;

  const startEditType = () => {
    if (!selectedType) return;
    setEditingType(true);
    setEditTypeName(selectedType.name);
    setEditTypeDescription(selectedType.description);
    setEditTypeActive(selectedType.isActive);
    setMessage(null);
  };

  const saveType = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedType || !editTypeName.trim()) return;
    setSaving(true);
    try {
      await reviewTemplateService.updateProjectType(selectedType.id, {
        name: editTypeName,
        description: editTypeDescription,
        isActive: editTypeActive,
      });
      await reload(selectedType.id);
      setEditingType(false);
      setMessage(`Tipo "${editTypeName.trim()}" actualizado.`);
    } catch (cause) {
      setMessage((cause as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const selectType = async (typeId: string) => {
    setSelectedTypeId(typeId);
    setSelectedDraft(null);
    setEditingType(false);
    setMessage(null);
    try {
      setTemplates(await reviewTemplateService.getTemplates(typeId));
    } catch (cause) {
      setMessage((cause as Error).message);
    }
  };

  const openDraft = (template: ReviewTemplate) => {
    setSelectedDraft(template);
    setDraftName(template.name);
    setSelectedCriteria(criteriaFromTemplate(template));
    setRequirements(
      ANNEX_NUMBERS.map((annexNumber) => {
        const current = template.requirements.find((item) => item.annexNumber === annexNumber);
        return {
          annexNumber,
          stage: annexNumber === 12 ? 'qualification' : current?.stage ?? (annexNumber === 13 ? 'closure' : 'qualification'),
          isRequired: annexNumber === 12 ? true : current?.isRequired ?? false,
        };
      }),
    );
    setMessage(null);
  };

  const createDraft = async (source?: ReviewTemplate) => {
    if (!selectedTypeId) return;
    setSaving(true);
    try {
      const created = await reviewTemplateService.createDraftTemplate({
        projectTypeId: selectedTypeId,
        sourceTemplateId: source?.id,
      });
      setTemplates(await reviewTemplateService.getTemplates(selectedTypeId));
      openDraft(created);
      setMessage(`Borrador v${created.version} creado.`);
    } catch (cause) {
      setMessage((cause as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedDraft) return;
    const checklist = ANNEX_12_SECTIONS.map((section) => ({
      component: section.component,
      criterionIds: section.criteria
        .filter((criterion) => selectedCriteria.has(criterion.id))
        .map((criterion) => criterion.id),
    })).filter((section) => section.criterionIds.length > 0);

    if (checklist.length === 0) {
      setMessage('Selecciona al menos un criterio del Anexo 12.');
      return;
    }

    setSaving(true);
    try {
      const updated = await reviewTemplateService.updateDraftTemplate(selectedDraft.id, {
        name: draftName,
        checklist,
        annexRequirements: requirements.map((requirement) => ({
          annexNumber: requirement.annexNumber,
          stage: requirement.annexNumber === 12 ? 'qualification' : requirement.stage,
          isRequired: requirement.annexNumber === 12 ? true : requirement.isRequired,
        })),
      });
      setTemplates((current) => current.map((item) => item.id === updated.id ? updated : item));
      openDraft(updated);
      setMessage('Borrador actualizado.');
    } catch (cause) {
      setMessage((cause as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const publish = async (template: ReviewTemplate) => {
    setSaving(true);
    try {
      await reviewTemplateService.publishTemplate(template.id);
      setTemplates(await reviewTemplateService.getTemplates(selectedTypeId));
      setSelectedDraft(null);
      setMessage(`Plantilla v${template.version} publicada.`);
    } catch (cause) {
      setMessage((cause as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const archive = async (template: ReviewTemplate) => {
    setSaving(true);
    try {
      await reviewTemplateService.archiveTemplate(template.id);
      setTemplates(await reviewTemplateService.getTemplates(selectedTypeId));
      setMessage(`Plantilla v${template.version} archivada.`);
    } catch (cause) {
      setMessage((cause as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const removeDraft = async (template: ReviewTemplate) => {
    if (!window.confirm(`¿Eliminar el borrador v${template.version}?`)) return;
    setSaving(true);
    try {
      await reviewTemplateService.deleteDraftTemplate(template.id);
      setTemplates(await reviewTemplateService.getTemplates(selectedTypeId));
      if (selectedDraft?.id === template.id) setSelectedDraft(null);
      setMessage('Borrador eliminado.');
    } catch (cause) {
      setMessage((cause as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const createType = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newTypeName.trim()) return;
    setSaving(true);
    try {
      const created = await reviewTemplateService.createProjectType({
        name: newTypeName,
        description: newTypeDescription,
      });
      setNewTypeName('');
      setNewTypeDescription('');
      setEditingType(false);
      await reload(created.id);
      setSelectedTypeId(created.id);
      setMessage(`Tipo "${created.name}" creado.`);
    } catch (cause) {
      setMessage((cause as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleCriterion = (id: string) => {
    setSelectedCriteria((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const updateRequirement = (annexNumber: number, patch: Partial<AnnexRequirement>) => {
    setRequirements((current) => current.map((item) => (
      item.annexNumber === annexNumber ? { ...item, ...patch } : item
    )));
  };

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Plantillas de revisión</h1>
          <p className="page__subtitle">Configura el checklist y los anexos obligatorios por tipo de investigación.</p>
        </div>
      </div>
      <div className="page__body">
        {message && <div className="workflow-alert" role="status">{message}</div>}
        {loading ? (
          <div className="page__loading"><div className="pdf-spinner" /><span>Cargando plantillas...</span></div>
        ) : (
          <div className="review-template-layout">
            <aside className="admin-section">
              <div className="section-heading">
                <div><p>TIPOS DE INVESTIGACIÓN</p><h2>Catálogo</h2></div>
              </div>
              <div className="review-type-list">
                {types.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    className={`selector-item ${selectedTypeId === type.id ? 'selector-item--selected' : ''}`}
                    onClick={() => void selectType(type.id)}
                  >
                    <span className="selector-item__info">
                      <span className="selector-item__name">{type.name}</span>
                      <span className="selector-item__email">{type.code} · {type.isActive ? 'Activo' : 'Inactivo'}</span>
                    </span>
                  </button>
                ))}
              </div>

              {editingType && selectedType ? (
                <form className="review-type-form" onSubmit={saveType}>
                  <strong>Editar tipo</strong>
                  <input
                    value={editTypeName}
                    onChange={(event) => setEditTypeName(event.target.value)}
                    placeholder="Nombre del tipo"
                    required
                  />
                  <input
                    value={editTypeDescription}
                    onChange={(event) => setEditTypeDescription(event.target.value)}
                    placeholder="Descripción breve"
                  />
                  <label className="review-type-form__checkbox">
                    <input
                      type="checkbox"
                      checked={editTypeActive}
                      onChange={(event) => setEditTypeActive(event.target.checked)}
                    />
                    Disponible para nuevas investigaciones
                  </label>
                  <div className="review-template-card__actions">
                    <button className="eval-btn eval-btn--primary" type="submit" disabled={saving || !editTypeName.trim()}>
                      Guardar
                    </button>
                    <button className="eval-btn eval-btn--ghost" type="button" onClick={() => setEditingType(false)}>
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  className="eval-btn eval-btn--outline"
                  type="button"
                  disabled={!selectedType}
                  onClick={startEditType}
                >
                  Editar tipo seleccionado
                </button>
              )}

              <form className="review-type-form" onSubmit={createType}>
                <strong>Nuevo tipo</strong>
                <input
                  value={newTypeName}
                  onChange={(event) => setNewTypeName(event.target.value)}
                  placeholder="Nombre del tipo"
                  required
                />
                <input
                  value={newTypeDescription}
                  onChange={(event) => setNewTypeDescription(event.target.value)}
                  placeholder="Descripción breve"
                />
                <button className="eval-btn eval-btn--outline" type="submit" disabled={saving || !newTypeName.trim()}>
                  Agregar tipo
                </button>
              </form>
            </aside>

            <section className="admin-section">
              <div className="section-heading">
                <div><p>VERSIONES</p><h2>{types.find((type) => type.id === selectedTypeId)?.name ?? 'Plantillas'}</h2></div>
                <button className="eval-btn eval-btn--primary" type="button" disabled={saving || !selectedTypeId} onClick={() => void createDraft()}>
                  Crear borrador
                </button>
              </div>

              {typeTemplates.length === 0 ? (
                <div className="empty-state">
                  <p className="empty-state__title">Este tipo aún no tiene plantillas</p>
                  <p className="empty-state__desc">Crea un borrador para configurar el checklist y los anexos.</p>
                </div>
              ) : (
                <div className="review-template-list">
                  {typeTemplates.map((template) => (
                    <article className="review-template-card" key={template.id}>
                      <div>
                        <span className={`badge ${template.status === 'published' ? 'badge--success' : template.status === 'draft' ? 'badge--warning' : 'badge--neutral'}`}>
                          {STATUS_LABEL[template.status]}
                        </span>
                        <h3>{template.name}</h3>
                        <p>Versión {template.version} · {template.checklistSchema?.length ?? 0} secciones</p>
                      </div>
                      <div className="review-template-card__actions">
                        {template.status === 'draft' && (
                          <>
                            <button className="eval-btn eval-btn--outline" type="button" onClick={() => openDraft(template)}>Editar</button>
                            <button className="eval-btn eval-btn--primary" type="button" disabled={saving} onClick={() => void publish(template)}>Publicar</button>
                            <button className="eval-btn eval-btn--ghost" type="button" disabled={saving} onClick={() => void removeDraft(template)}>Eliminar</button>
                          </>
                        )}
                        {template.status !== 'draft' && (
                          <button className="eval-btn eval-btn--outline" type="button" disabled={saving} onClick={() => void createDraft(template)}>
                            Nueva versión
                          </button>
                        )}
                        {template.status === 'published' && (
                          <button className="eval-btn eval-btn--ghost" type="button" disabled={saving} onClick={() => void archive(template)}>Archivar</button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {selectedDraft && (
                <form className="review-template-editor" onSubmit={saveDraft}>
                  <div className="section-heading">
                    <div><p>EDITANDO BORRADOR</p><h2>Versión {selectedDraft.version}</h2></div>
                    <button className="eval-btn eval-btn--ghost" type="button" onClick={() => setSelectedDraft(null)}>Cerrar</button>
                  </div>
                  <label className="annex-form__field">
                    <span>Nombre de la plantilla</span>
                    <input value={draftName} onChange={(event) => setDraftName(event.target.value)} required />
                  </label>

                  <div className="review-checklist">
                    <strong>Criterios oficiales del Anexo 12</strong>
                    {ANNEX_12_SECTIONS.map((section) => (
                      <fieldset key={section.component}>
                        <legend>{section.component}</legend>
                        {section.criteria.map((criterion) => (
                          <label key={criterion.id} className="review-check-item">
                            <input
                              type="checkbox"
                              checked={selectedCriteria.has(criterion.id)}
                              onChange={() => toggleCriterion(criterion.id)}
                            />
                            <span>{criterion.characteristic}</span>
                          </label>
                        ))}
                      </fieldset>
                    ))}
                  </div>

                  <div className="review-requirements">
                    <strong>Anexos de la plantilla</strong>
                    {requirements.map((requirement) => (
                      <div className="review-requirement" key={requirement.annexNumber}>
                        <span>Anexo {requirement.annexNumber}</span>
                        <label>
                          <input
                            type="checkbox"
                            checked={requirement.isRequired}
                            onChange={(event) => updateRequirement(requirement.annexNumber, { isRequired: event.target.checked })}
                            disabled={requirement.annexNumber === 12}
                          />
                          Obligatorio
                        </label>
                        <select
                          className="review-requirement__stage"
                          value={requirement.stage}
                          onChange={(event) => updateRequirement(requirement.annexNumber, {
                            stage: event.target.value as AnnexRequirement['stage'],
                          })}
                          disabled={requirement.annexNumber === 12}
                        >
                          <option value="qualification">Al calificar</option>
                          <option value="closure">Al cerrar</option>
                        </select>
                      </div>
                    ))}
                  </div>

                  <button className="eval-btn eval-btn--primary" type="submit" disabled={saving}>
                    {saving ? 'Guardando...' : 'Guardar borrador'}
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
