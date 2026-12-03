import { AdminFormBuilderView } from '../../features/extensions/dynamic-forms/AdminFormBuilderView';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuthStore } from '../../store/authStore';
import { EvaluationPage } from '../../features/evaluation/EvaluationPage';
import { LoginPage } from '../../features/auth/LoginPage';
import { RegistrationPage } from '../../features/auth/RegistrationPage';
import { AppShell } from '../../shared/components/AppShell';
import { SubmissionPage } from '../../features/student/SubmissionPage';
import { EvaluatorDashboard } from '../../features/evaluator/EvaluatorDashboard';
import { ReviewPage } from '../../features/evaluator/components/ReviewPage';
import { MemberPerformanceDashboard } from '../../features/extensions/performance/MemberPerformanceDashboard';
import { AdminDashboard } from '../../features/admin/AdminDashboard';
import { RegistrationRequestsPanel } from '../../features/admin/components/RegistrationRequestsPanel';
import { ResearchManagementPanel } from '../../features/admin/components/ResearchManagementPanel';
import { ResearchDetailPage } from '../../features/admin/components/ResearchDetailPage';
import { StratificationDashboard } from '../../features/evaluator/StratificationDashboard';
import { QualificationDashboard } from '../../features/evaluator/QualificationDashboard';
import { ConsultantRequestsPage } from '../../features/extensions/consultants/pages/ConsultantRequestsPage';
import { ConsultantFeedbackView } from '../../features/extensions/consultants/components/ConsultantFeedbackView';
import { ExternalRegistrationPage } from '../../features/extensions/external-researchers/ExternalRegistrationPage';
import { ExternalDossiersPanel } from '../../features/extensions/external-researchers/ExternalDossiersPanel';
import { AdminMetricsDashboard } from '../../features/extensions/admin-metrics/AdminMetricsDashboard';

function RootRedirect() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const isRestored = useAuthStore((s) => s.isRestored);
  if (!isRestored) return null;
  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role === 'student') return <Navigate to="/estudiante" replace />;
  if (currentUser.role === 'evaluator') return <Navigate to="/evaluador/estratificacion" replace />;
  return <Navigate to="/admin" replace />;
}

function RequireRole({ role, children }: { role: 'student' | 'evaluator' | 'admin'; children: ReactNode }) {
  const currentUser = useAuthStore((s) => s.currentUser);
  const isRestored = useAuthStore((s) => s.isRestored);
  if (!isRestored) return null;
  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role !== role) return <RootRedirect />;
  return children;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Auth */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegistrationPage />} />
        <Route path="/registro-externo" element={<ExternalRegistrationPage />} />

        {/* Full-screen evaluation routes (existing + review) */}
        <Route path="/evaluacion" element={<RequireRole role="evaluator"><EvaluationPage /></RequireRole>} />
        <Route path="/evaluacion/:id" element={<RequireRole role="evaluator"><EvaluationPage /></RequireRole>} />
        <Route path="/evaluador/revision/:submissionId" element={<RequireRole role="evaluator"><ReviewPage /></RequireRole>} />
        <Route path="/evaluador/interconsultas/:requestId" element={<RequireRole role="evaluator"><ConsultantFeedbackView /></RequireRole>} />

        {/* Dashboard routes wrapped in AppShell */}
        <Route element={<AppShell />}>
          <Route path="/estudiante" element={<RequireRole role="student"><SubmissionPage /></RequireRole>} />
          <Route path="/evaluador" element={<RequireRole role="evaluator"><EvaluatorDashboard /></RequireRole>} />
          <Route path="/evaluador/estratificacion" element={<RequireRole role="evaluator"><StratificationDashboard /></RequireRole>} />
          <Route path="/evaluador/calificacion" element={<RequireRole role="evaluator"><QualificationDashboard /></RequireRole>} />
          <Route path="/evaluador/interconsultas" element={<RequireRole role="evaluator"><ConsultantRequestsPage /></RequireRole>} />
          <Route path="/admin/formularios" element={<RequireRole role="admin"><AdminFormBuilderView /></RequireRole>} />
          <Route path="/admin/desempeno" element={<RequireRole role="admin"><MemberPerformanceDashboard /></RequireRole>} />
          <Route path="/admin" element={<RequireRole role="admin"><AdminDashboard /></RequireRole>} />
          <Route path="/admin/solicitudes" element={<RequireRole role="admin"><RegistrationRequestsPanel /></RequireRole>} />
          <Route path="/admin/expedientes-externos" element={<RequireRole role="admin"><ExternalDossiersPanel /></RequireRole>} />
          <Route path="/admin/investigaciones" element={<RequireRole role="admin"><ResearchManagementPanel /></RequireRole>} />
          <Route path="/admin/investigaciones/:submissionId" element={<RequireRole role="admin"><ResearchDetailPage /></RequireRole>} />
          <Route path="/admin/estadisticas" element={<RequireRole role="admin"><AdminMetricsDashboard /></RequireRole>} />
        </Route>

        {/* Root redirect */}
        <Route path="/" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
