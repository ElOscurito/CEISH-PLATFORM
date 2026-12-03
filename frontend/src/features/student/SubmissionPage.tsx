import { InitialSubmissionModal } from '../extensions/dynamic-forms/InitialSubmissionModal';
import { SubmissionFormsPanel } from '../extensions/dynamic-forms/SubmissionFormsPanel';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { submissionsService } from '../../services/submissions';
import type { Annex2Schedule, StudentSubmission } from '../../shared/types/platform.types';
import { SubmissionCard } from './components/SubmissionCard';
import { UploadModal } from './components/UploadModal';
import { CorrectionUploadModal } from './components/CorrectionUploadModal';
import { Annex2ScheduleModal } from './components/Annex2ScheduleModal';
import { workflowService } from '../../services/workflowService';
import './student.css';

type ModalMode = 'create' | 'edit' | null;

export function SubmissionPage() {
  const currentUser = useAuthStore((s) => s.currentUser)!;
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [editingSubmission, setEditingSubmission] = useState<StudentSubmission | null>(null);
  const [correctionSubmission, setCorrectionSubmission] = useState<StudentSubmission | null>(null);
  const [scheduleSubmission, setScheduleSubmission] = useState<StudentSubmission | null>(null);

  const reloadSubmissions = async () => {
    setSubmissions(await submissionsService.getAllForStudent());
  };

  useEffect(() => {
    void submissionsService.getAllForStudent().then((items) => {
      setSubmissions(items);
      setLoading(false);
    });
  }, [currentUser.id]);

  const handleConfirm = async (files: File[], title: string, comment: string, schedule: Annex2Schedule) => {
    try {
      if (modalMode === 'create') {
        const sub = await submissionsService.createWithDocuments(currentUser.id, title, files, comment, schedule);
        setSubmissions((current) => [sub, ...current]);
      } else if (modalMode === 'edit' && editingSubmission) {
        const sub = await submissionsService.updateWithDocuments(editingSubmission.id, title, files, comment, schedule);
        setSubmissions((current) => current.map((item) => item.id === sub.id ? sub : item));
      }
      setModalMode(null);
      setEditingSubmission(null);
    } catch (e) {
      window.alert(`No se pudo enviar la investigación: ${(e as Error).message}`);
    }
  };

  const handleView = async (documentId: string) => {
    try {
      const url = await submissionsService.getResearchDocumentUrl(documentId);
      window.open(url, '_blank', 'noopener');
    } catch (e) {
      window.alert(`No se pudo abrir el documento: ${(e as Error).message}`);
    }
  };

  const handleDelete = async (submission: StudentSubmission) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar tu entrega?')) return;
    await submissionsService.remove(submission.id);
    setSubmissions((current) => current.filter((item) => item.id !== submission.id));
  };

  const handleCorrection = async (file: File) => {
    if (!correctionSubmission?.qualificationId) return;
    await workflowService.submitCorrection(correctionSubmission.qualificationId, file);
    await reloadSubmissions();
    setCorrectionSubmission(null);
  };

  const handleDownloadAnnex2 = async (submission: StudentSubmission, format: 'docx' | 'pdf') => {
    if (!submission.annex2Id) return;
    try {
      const { url } = await workflowService.getAnnexDocumentUrl(submission.annex2Id, format);
      window.open(url, '_blank', 'noopener');
    } catch (e) {
      window.alert(`No se pudo descargar el Anexo 2: ${(e as Error).message}`);
    }
  };

  const handleSaveAnnex2 = async (schedule: Annex2Schedule) => {
    if (!scheduleSubmission) return;
    try {
      await submissionsService.updateAnnex2Schedule(scheduleSubmission.id, schedule);
      setSubmissions((current) => current.map((item) => item.id === scheduleSubmission.id ? { ...item, annex2Schedule: schedule } : item));
      setScheduleSubmission(null);
    } catch (e) {
      window.alert(`No se pudo guardar el cronograma: ${(e as Error).message}`);
    }
  };

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Mis investigaciones</h1>
          <p className="page__subtitle">Envía y da seguimiento independiente a cada investigación</p>
        </div>
        {!loading && (
          <button className="eval-btn eval-btn--primary student-new-research" onClick={() => { setEditingSubmission(null); setModalMode('create'); }}>
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <path d="M7.5 2v11M2 7.5h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            Nueva investigación
          </button>
        )}
      </div>

      <div className="page__body">
        {loading ? (
          <div className="page__loading">
            <div className="pdf-spinner" />
            <span>Cargando...</span>
          </div>
        ) : submissions.length > 0 ? (
          <div className="student-submissions-list">
            {submissions.map((submission) => (
              <section key={submission.id}>
              <SubmissionCard
                submission={submission}
                onView={handleView}
                onEdit={() => { setEditingSubmission(submission); setModalMode('edit'); }}
                onDelete={() => void handleDelete(submission)}
                onSubmitCorrections={() => setCorrectionSubmission(submission)}
                onDownloadAnnex2={(format) => void handleDownloadAnnex2(submission, format)}
                onEditAnnex2={() => setScheduleSubmission(submission)}
              />
              <SubmissionFormsPanel submissionId={submission.id}/>
              </section>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state__icon">
              <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
                <rect width="52" height="52" rx="14" fill="#f1f5f9" />
                <path d="M15 12h22a4 4 0 014 4v20a4 4 0 01-4 4H15a4 4 0 01-4-4V16a4 4 0 014-4z" stroke="#94a3b8" strokeWidth="1.8" fill="none" />
                <path d="M26 21v10M21 26h10" stroke="#94a3b8" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
            <h2 className="empty-state__title">Aún no has enviado investigaciones</h2>
            <p className="empty-state__desc">
              Adjunta uno o varios documentos Word para que un miembro del CEISH revise y estratifique la investigación.
            </p>
            <button className="eval-btn eval-btn--primary" onClick={() => setModalMode('create')}>
              Enviar investigación
            </button>
          </div>
        )}
      </div>

      {modalMode === 'create' && <InitialSubmissionModal onCancel={() => setModalMode(null)} onCreated={() => { setModalMode(null); void reloadSubmissions().catch(e => window.alert((e as Error).message)); }}/>}
      {modalMode === 'edit' && (
        <UploadModal
          mode={modalMode}
          initialTitle={editingSubmission?.title}
          initialComment={editingSubmission?.comment}
          initialSchedule={editingSubmission?.annex2Schedule}
          onConfirm={handleConfirm}
          onCancel={() => setModalMode(null)}
        />
      )}
      {correctionSubmission && (
        <CorrectionUploadModal
          onConfirm={handleCorrection}
          onCancel={() => setCorrectionSubmission(null)}
        />
      )}
      {scheduleSubmission && (
        <Annex2ScheduleModal
          initialSchedule={scheduleSubmission.annex2Schedule}
          onConfirm={(schedule) => void handleSaveAnnex2(schedule)}
          onCancel={() => setScheduleSubmission(null)}
        />
      )}
    </div>
  );
}
