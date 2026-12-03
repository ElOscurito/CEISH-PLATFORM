// ============================================================================
// platformService — punto único de intercambio mock → API real.
//
// Mantiene exactamente la misma interfaz que consumían los hooks y componentes,
// pero ahora cada método llama a las rutas /api/* (respaldadas por PostgreSQL)
// y mapea las filas de la BD a los tipos que la UI ya espera.
//
// Diferencias BD ↔ UI que se traducen aquí:
//   - rol  'teacher'   (BD) ↔ 'evaluator'    (UI)
//   - estado 'submitted' (BD) ↔ 'under-review' (UI)
// ============================================================================

import type {
  User, UserRole, StudentSubmission, SubmissionStatus,
  Review, ReviewStage, Assignment,
} from '../types/platform.types';
import type { Criterion, CriterionStatus } from '../../features/evaluation/types/evaluation.types';
import { apiRequest } from '../../services/http';

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

async function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path);
}

async function apiSend<T>(method: string, path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

// ─── DTOs (forma cruda que devuelve la API) ──────────────────────────────────

interface UserDTO { id: string; name: string; email: string; role: string }
interface SubmissionDTO {
  id: string; student_id: string; document_name: string; document_path: string | null;
  research_code: string; title: string;
  comment: string; status: string; submitted_at: string;
  reviewed_at: string | null; grade: number | null; final_comment: string | null;
  classification_status: StudentSubmission['classificationStatus'];
  risk_level: StudentSubmission['riskLevel'] | null;
  classified_at: string | null;
  qualification_id: string | null;
  qualification_status: StudentSubmission['qualificationStatus'] | null;
  qualification_cycle: number | null;
  qualification_observations: string | null;
  correction_due_at: string | null;
  documents: Array<{
    id: string; document_name: string; mime_type: string;
    size_bytes: number | string; uploaded_at: string;
  }>;
  annex_11_status: string | null;
  annex_2_schedule: StudentSubmission['annex2Schedule'];
  annex_2_id: string | null;
  annex_2_status: 'draft' | 'completed';
}
interface AssignmentDTO {
  id: string; teacher_id: string; student_id: string; created_at: string;
}
interface AnnotationDTO { page_number: number }
interface CriterionDTO { id: string; criterion: string; status: string; comment: string; annotations: AnnotationDTO[] }
interface StageDTO { id: string; stage_number: number; status: string; criteria: CriterionDTO[] }
interface ReviewDTO {
  id: string; submission_id: string; student_id: string; reviewer_id: string;
  comment: string; grade: number | null; status: string; created_at: string; stages: StageDTO[];
}

// ─── Mapeos BD → UI ──────────────────────────────────────────────────────────

const STAGE_NAMES = ['Estructura', 'Metodología', 'Resultados', 'Formato'];

const num = (v: number | string | null): number | undefined =>
  v == null ? undefined : Number(v);

function mapRole(dbRole: string): UserRole {
  const normalized = dbRole.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ['teacher', 'evaluator', 'member', 'miembro', 'ceish', 'ceish_member', 'miembro_ceish'].includes(normalized)
    ? 'evaluator'
    : (normalized as UserRole);
}

function mapSubStatus(dbStatus: string): SubmissionStatus {
  return dbStatus === 'submitted' ? 'under-review' : (dbStatus as SubmissionStatus);
}

function mapUser(d: UserDTO): User {
  return { id: d.id, name: d.name, email: d.email, role: mapRole(d.role) };
}

function mapSubmission(d: SubmissionDTO): StudentSubmission {
  return {
    id: d.id,
    studentId: d.student_id,
    researchCode: d.research_code,
    title: d.title,
    documentName: d.document_name,
    documents: d.documents.map((document) => ({
      id: document.id,
      name: document.document_name,
      mimeType: document.mime_type,
      sizeBytes: Number(document.size_bytes),
      uploadedAt: document.uploaded_at,
    })),
    annex11Status: d.annex_11_status ?? undefined,
    comment: d.comment,
    status: mapSubStatus(d.status),
    submittedAt: d.submitted_at,
    reviewedAt: d.reviewed_at ?? undefined,
    grade: num(d.grade),
    finalComment: d.final_comment ?? undefined,
    classificationStatus: d.classification_status,
    riskLevel: d.risk_level ?? undefined,
    classifiedAt: d.classified_at ?? undefined,
    qualificationId: d.qualification_id ?? undefined,
    qualificationStatus: d.qualification_status ?? undefined,
    qualificationCycle: d.qualification_cycle ?? undefined,
    qualificationObservations: d.qualification_observations ?? undefined,
    correctionDueAt: d.correction_due_at ?? undefined,
    annex2Schedule: d.annex_2_schedule ?? { items: [] },
    annex2Id: d.annex_2_id ?? undefined,
    annex2Status: d.annex_2_status ?? 'draft',
  };
}

function mapAssignment(d: AssignmentDTO): Assignment {
  return { id: d.id, evaluatorId: d.teacher_id, studentId: d.student_id, createdAt: d.created_at };
}

function mapReview(d: ReviewDTO): Review {
  const stages: ReviewStage[] = d.stages
    .slice()
    .sort((a, b) => a.stage_number - b.stage_number)
    .map((s) => {
      const name = STAGE_NAMES[s.stage_number - 1] ?? `Etapa ${s.stage_number}`;
      const criteria: Criterion[] = s.criteria.map((c) => ({
        id: c.id,
        label: c.criterion,
        category: name,
        status: c.status as CriterionStatus,
        observation: c.comment,
        pageReference: c.annotations[0] ? Number(c.annotations[0].page_number) : undefined,
      }));
      return { id: s.id, name, order: s.stage_number, status: s.status as ReviewStage['status'], criteria };
    });

  // currentStageIndex se deriva del estado de las etapas (la BD no lo almacena)
  let currentStageIndex = stages.findIndex((s) => s.status === 'in-progress');
  if (currentStageIndex === -1) {
    currentStageIndex = stages.every((s) => s.status === 'completed') ? stages.length - 1 : 0;
  }

  return {
    id: d.id,
    submissionId: d.submission_id,
    evaluatorId: d.reviewer_id,
    studentId: d.student_id,
    stages,
    currentStageIndex,
    finalComment: d.comment || undefined,
    completedAt: d.status === 'completed' ? d.created_at : undefined,
    grade: num(d.grade),
  };
}

// ─── Mapeo UI → BD (para guardar la revisión) ────────────────────────────────

function toSaveReviewPayload(review: Review) {
  return {
    reviewId: review.id,
    submissionId: review.submissionId,
    status: review.completedAt ? 'completed' : 'in-progress',
    comment: review.finalComment ?? '',
    grade: review.grade ?? null,
    stages: review.stages.map((s) => ({
      id: s.id,
      stage_number: s.order,
      status: s.status,
      completedAt: s.status === 'completed' ? new Date().toISOString() : null,
      criteria: s.criteria.map((c) => ({
        id: c.id,
        status: c.status,
        comment: c.observation ?? '',
        pageNumber: c.pageReference ?? null,
      })),
    })),
  };
}

// ─── Service ──────────────────────────────────────────────────────────────────

export const platformService = {
  // Users
  async getUsers(): Promise<User[]> {
    const data = await apiGet<UserDTO[]>('/api/users');
    return data.map(mapUser);
  },

  // Submissions
  async getSubmissionForStudent(studentId: string): Promise<StudentSubmission | null> {
    const data = await apiGet<SubmissionDTO | null>(`/api/submissions?studentId=${studentId}`);
    return data ? mapSubmission(data) : null;
  },

  async getSubmissionsForStudent(): Promise<StudentSubmission[]> {
    const data = await apiGet<SubmissionDTO[]>('/api/submissions?all=true');
    return data.map(mapSubmission);
  },

  async getAllSubmissions(): Promise<StudentSubmission[]> {
    const data = await apiGet<SubmissionDTO[]>('/api/submissions');
    return data.map(mapSubmission);
  },

  async createSubmission(
    studentId: string,
    title: string,
    comment: string,
    documents: Array<{
      documentName: string;
      documentPath: string;
      mimeType: string;
      sizeBytes: number;
    }>,
    annex2Schedule: StudentSubmission['annex2Schedule'],
  ): Promise<StudentSubmission> {
    const data = await apiSend<SubmissionDTO>('POST', '/api/submissions', {
      studentId, title, comment, documents, annex2Schedule,
    });
    return mapSubmission(data);
  },

  async updateSubmission(
    id: string,
    patch: {
      title?: string;
      comment?: string;
      documents?: Array<{
        documentName: string;
        documentPath: string;
        mimeType: string;
        sizeBytes: number;
      }>;
    },
  ): Promise<StudentSubmission> {
    const data = await apiSend<SubmissionDTO>('PATCH', `/api/submissions/${id}`, {
      title: patch.title,
      comment: patch.comment,
      documents: patch.documents,
    });
    return mapSubmission(data);
  },

  async deleteSubmission(id: string): Promise<void> {
    await apiSend('DELETE', `/api/submissions/${id}`);
  },

  async updateAnnex2Schedule(id: string, schedule: StudentSubmission['annex2Schedule']): Promise<void> {
    await apiSend('PATCH', `/api/submissions/${id}/annex-2-schedule`, { schedule });
  },

  // Assignments
  async getAssignments(): Promise<Assignment[]> {
    const data = await apiGet<AssignmentDTO[]>('/api/assignments');
    return data.map(mapAssignment);
  },

  async getAssignmentsForEvaluator(evaluatorId: string): Promise<Assignment[]> {
    const data = await apiGet<AssignmentDTO[]>(`/api/assignments?teacherId=${evaluatorId}`);
    return data.map(mapAssignment);
  },

  async createAssignment(evaluatorId: string, studentId: string): Promise<Assignment> {
    const data = await apiSend<AssignmentDTO>('POST', '/api/assignments', {
      teacherId: evaluatorId, studentId,
    });
    return mapAssignment(data);
  },

  async deleteAssignment(id: string): Promise<void> {
    await apiSend('DELETE', `/api/assignments/${id}`);
  },

  // Reviews
  async getReview(submissionId: string): Promise<Review> { return mapReview(await apiGet<ReviewDTO>(`/api/reviews/${submissionId}`)); },
  async getOrCreateReview(submissionId: string, evaluatorId: string): Promise<Review> {
    const data = await apiSend<ReviewDTO>('POST', '/api/reviews', { submissionId, evaluatorId });
    return mapReview(data);
  },

  async saveReview(review: Review, expectedStageId: string): Promise<void> {
    await apiSend('PUT', `/api/reviews/${review.id}`, { ...toSaveReviewPayload(review), expectedStageId });
  },
};
