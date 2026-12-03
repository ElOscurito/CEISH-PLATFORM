import { AnnotatedDocument } from '../../extensions/visual-annotations/AnnotatedDocument';
import { useState, useEffect, useCallback } from 'react';
import { SubmissionFormsPanel } from '../../extensions/dynamic-forms/SubmissionFormsPanel';
import { useParams, useNavigate } from 'react-router-dom';
import { useReview } from '../hooks/useReview';
import { usePDFViewer } from '../../../features/evaluation/hooks/usePDFViewer';
import { PDFViewer } from '../../../features/evaluation/components/PDFViewer/PDFViewer';
import { CriteriaPanel } from '../../../features/evaluation/components/CriteriaPanel/CriteriaPanel';
import { DocxViewer } from '../../../features/evaluation/components/DocxViewer';
import { StageNav } from './StageNav';
import { platformService } from '../../../shared/services/platformService';
import { storageService } from '../../../services/storage';
import type { StudentSubmission } from '../../../shared/types/platform.types';
import type { EvaluationSession } from '../../../features/evaluation/types/evaluation.types';
import { useAuthStore } from '../../../store/authStore';
import { useReviewStore } from '../../../store/reviewStore';
import { ConsultantPickerModal } from '../../extensions/consultants/components/ConsultantPickerModal';
import { ConsultationMergePanel } from '../../extensions/consultants/components/ConsultationMergePanel';
import { consultantService } from '../../extensions/consultants/services/consultantService';
import type { ConsultationRequest, ConsultationFeedback } from '../../extensions/consultants/types/consultant.types';
import '../../../features/evaluation/evaluation.css';
import '../evaluator.css';

interface FinalizeModalProps {
  onConfirm: (comment: string, grade: number) => void;
  onCancel: () => void;
}

function FinalizeModal({ onConfirm, onCancel }: FinalizeModalProps) {
  const [comment, setComment] = useState('');
  const [grade, setGrade] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="modal">
        <div className="modal__header">
          <h2 className="modal__title">Finalizar revisión</h2>
          <button className="modal__close" onClick={onCancel}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="modal__body">
          <div className="modal__field">
            <label className="modal__label">Calificación (0 – 10)</label>
            <input
              type="number"
              className="modal__input"
              placeholder="Ej: 8.5"
              min={0}
              max={10}
              step={0.5}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
            />
          </div>
          <div className="modal__field">
            <label className="modal__label">Comentario final para el estudiante</label>
            <textarea
              className="modal__textarea"
              placeholder="Ej: El documento cumple con los criterios establecidos..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
            />
          </div>
        </div>
        {error && <p role="alert">{error}</p>}<div className="modal__footer">
          <button className="eval-btn eval-btn--outline" onClick={onCancel}>Cancelar</button>
          <button
            className="eval-btn eval-btn--primary"
            disabled={saving || !comment.trim() || grade === '' || Number(grade)<0 || Number(grade)>10}
            onClick={async () => { setSaving(true); try { await onConfirm(comment, Number(grade)); } catch (e) {setError(e instanceof Error ? e.message : 'No se pudo finalizar la revisión');} finally {setSaving(false);} }}
          >
            Confirmar y finalizar
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReviewPage() {
  const { submissionId = '' } = useParams<{ submissionId: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const [submission, setSubmission] = useState<StudentSubmission | null>(null);
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [activeCriterionId, setActiveCriterionId] = useState<string | null>(null);
  const [consultations, setConsultations] = useState<ConsultationRequest[]>([]);
  const [showPickerModal, setShowPickerModal] = useState(false);

  const {
    error, busy,
    review,
    currentStage,
    stageStats,
    isLastStage,
    isComplete,
    handleAdvance,
    handleComplete,
    handleSave,
    updateStatus,
    updateObservation,
    updatePageRef,
  } = useReview(submissionId);

  const [pendingAnnotation, setPendingAnnotation] = useState(false);
  const pdf = usePDFViewer();
  const { loadFile } = pdf;

  useEffect(() => {
    platformService.getAllSubmissions().then((subs) => {
      setSubmission(subs.find((s) => s.id === submissionId) ?? null);
    });
    // Clear previous review on unmount
    return () => { useReviewStore.getState().setReview(null); };
  }, [submissionId]);

  // Cargar automáticamente el documento subido por el estudiante (desde MinIO)
  useEffect(() => {
    if (submissionId) loadFile(storageService.getRawUrl(submissionId));
  }, [submissionId, loadFile]);

  const loadConsultations = useCallback(() => {
    if (!submissionId) return;
    consultantService
      .getRequestsForSubmission(submissionId)
      .then(setConsultations)
      .catch(() => {});
  }, [submissionId]);

  useEffect(() => {
    loadConsultations();
  }, [loadConsultations]);

  const handleAdoptAll = (feedbacks: ConsultationFeedback[]) => {
    feedbacks.forEach((fb, idx) => {
      if (currentStage?.criteria[idx]) {
        const criterionId = currentStage.criteria[idx].id;
        updateObservation(criterionId, fb.technicalComments);
        if (fb.suggestedStatus === 'approved' || fb.suggestedStatus === 'rejected') {
          updateStatus(criterionId, fb.suggestedStatus);
        }
      }
    });
  };

  const handleAdoptSingle = (fb: ConsultationFeedback) => {
    const match =
      currentStage?.criteria.find(
        (c) =>
          c.label.toLowerCase().includes(fb.criteriaLabel.toLowerCase()) ||
          fb.criteriaLabel.toLowerCase().includes(c.label.toLowerCase()),
      ) ?? currentStage?.criteria[0];
    if (match) {
      updateObservation(match.id, fb.technicalComments);
      if (fb.suggestedStatus === 'approved' || fb.suggestedStatus === 'rejected') {
        updateStatus(match.id, fb.suggestedStatus);
      }
    }
  };

  if (!review || !currentStage || !stageStats) {
    return (
      <div className="eval-loading">
        <div className="pdf-spinner" />
        <span role={error ? "alert" : "status"}>{error || "Cargando revisión..."}</span>
      </div>
    );
  }

  // Build a fake EvaluationSession to reuse CriteriaPanel unchanged
  const stageAsSession: EvaluationSession = {
    id: review.id,
    documentName: submission?.documentName ?? 'Documento',
    evaluator: currentUser?.name ?? '',
    matrix: {
      id: currentStage.id,
      name: currentStage.name,
      version: '1.0',
      criteria: currentStage.criteria,
    },
    status: 'in-progress',
    createdAt: review.id,
    updatedAt: new Date().toISOString(),
  };

  return (
    <div className="eval-layout">
      {/* ── Review header ── */}
      <header className="eval-header review-header">
        <div className="eval-header__left">
          <button className="review-header__back" onClick={() => navigate(-1)} title="Volver">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="eval-header__divider" />
          <div className="eval-header__doc-info">
            <p className="eval-header__doc-name">{submission?.documentName ?? 'Documento'}</p>
            <div className="eval-header__meta">
              <span className="eval-header__evaluator">
                {submission ? (
                  <>Revisando a: {review.studentId}</>
                ) : 'Cargando...'}
              </span>
              {isComplete && (
                <span className="eval-header__status eval-header__status--completed">Completado</span>
              )}
            </div>
          </div>
        </div>

        <div className="review-header__stages">
          <StageNav stages={review.stages} currentIndex={review.currentStageIndex} />
        </div>

        <div className="eval-header__right">
          <button
            type="button"
            className="eval-btn eval-btn--outline"
            style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => setShowPickerModal(true)}
            title="Solicitar criterio técnico a un docente de Odontología"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            Interconsulta Odontología
            {consultations.length > 0 && (
              <span className="consultants-badge" style={{ padding: '1px 6px', fontSize: 10 }}>
                {consultations.length}
              </span>
            )}
          </button>

          {!isComplete && (
            <>
              <button className="eval-btn eval-btn--ghost" disabled={busy} onClick={() => void handleSave()}>Guardar</button>
              {isLastStage ? (
                <button className="eval-btn eval-btn--primary" disabled={busy || pendingAnnotation} onClick={() => setShowFinalizeModal(true)}>
                  Finalizar entrega
                </button>
              ) : (
                <button className="eval-btn eval-btn--primary" disabled={busy} onClick={() => void handleAdvance()}>
                  Siguiente etapa
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M5 3l4 3.5L5 10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {error && <p role="alert" className="dynamic-error">{error}</p>}
      {/* ── Two-panel body (reuses existing components) ── */}
      <div className="eval-body">
        <main className="eval-pdf-panel">
          {submission && !submission.documentName.toLowerCase().endsWith('.pdf') ? (
            submission.documentName.toLowerCase().endsWith('.docx') ? <AnnotatedDocument key={submissionId} url={storageService.getRawUrl(submissionId)} id={submissionId} closed={isComplete} onPending={setPendingAnnotation}/> : <DocxViewer key={submissionId} url={storageService.getRawUrl(submissionId)} />
          ) : (
            <PDFViewer
              file={pdf.pdfFile}
              currentPage={pdf.currentPage}
              totalPages={pdf.totalPages}
              zoom={pdf.zoom}
              isLoading={pdf.isLoading}
              onLoadSuccess={pdf.setTotalPages}
              onLoadError={pdf.onLoadError}
              onLoadFile={pdf.loadFile}
              onPrevPage={pdf.prevPage}
              onNextPage={pdf.nextPage}
              onZoomIn={pdf.zoomIn}
              onZoomOut={pdf.zoomOut}
              onResetZoom={pdf.resetZoom}
              onPageChange={pdf.goToPage}
            />
          )}
        </main>
        <aside className="dynamic-review-panel">
        {currentStage.criteria.length > 0 && <CriteriaPanel
          session={stageAsSession}
          stats={stageStats}
          activeCriterionId={activeCriterionId}
          currentPdfPage={pdf.currentPage}
          onActivateCriterion={setActiveCriterionId}
          onStatusChange={isComplete || busy ? () => {} : updateStatus}
          onObservationChange={isComplete || busy ? () => {} : updateObservation}
          onPageRefChange={isComplete || busy ? () => {} : updatePageRef}
        />}
        <SubmissionFormsPanel key={`${submissionId}-${currentStage.id}`} submissionId={submissionId}/>
          {consultations.length > 0 && (
            <div style={{ padding: '0 16px 20px 16px' }}>
              <ConsultationMergePanel
                requests={consultations}
                onRefresh={loadConsultations}
                onAdoptAll={handleAdoptAll}
                onAdoptSingle={handleAdoptSingle}
              />
            </div>
          )}
        </aside>
      </div>

      <ConsultantPickerModal
        submissionId={submissionId}
        isOpen={showPickerModal}
        onClose={() => setShowPickerModal(false)}
        onSuccess={() => {
          loadConsultations();
        }}
      />

      {showFinalizeModal && (
        <FinalizeModal
          onConfirm={async (comment, grade) => {
            if(await handleComplete(comment, grade)) setShowFinalizeModal(false);
          }}
          onCancel={() => setShowFinalizeModal(false)}
        />
      )}
    </div>
  );
}
