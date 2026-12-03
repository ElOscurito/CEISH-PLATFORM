import { apiGet, apiRequest } from './http';
import type { Annex12SectionDefinition } from '../shared/annex12';

export type ReviewTemplateStatus = 'draft' | 'published' | 'archived';
export type AnnexRequirementStage = 'qualification' | 'closure';

export interface ProjectType {
  id: string;
  code: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProjectTypeSelection {
  id: string;
  code: string;
  name: string;
  description: string;
  template_id: string | null;
  template_version: number | null;
}

export interface AnnexRequirement {
  id?: string;
  annexNumber: number;
  stage: AnnexRequirementStage;
  isRequired: boolean;
}

export interface ReviewTemplate {
  id: string;
  projectTypeId: string;
  name: string;
  version: number;
  status: ReviewTemplateStatus;
  checklistSchema: Annex12SectionDefinition[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  projectType: ProjectType;
  requirements: AnnexRequirement[];
}

export interface ProjectTypeInput {
  code?: string;
  name: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateReviewTemplateInput {
  name?: string;
  checklist?: Array<{ component: string; criterionIds: string[] }>;
  annexRequirements?: AnnexRequirement[];
}

export const reviewTemplateService = {
  getAvailableProjectTypes(): Promise<ProjectTypeSelection[]> {
    return apiGet('/api/project-types');
  },

  getProjectTypes(): Promise<ProjectType[]> {
    return apiGet('/api/admin/project-types');
  },

  createProjectType(input: ProjectTypeInput): Promise<ProjectType> {
    return apiRequest<ProjectType>('/api/admin/project-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  },

  updateProjectType(id: string, input: Partial<ProjectTypeInput>): Promise<ProjectType> {
    return apiRequest<ProjectType>(`/api/admin/project-types/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  },

  getTemplates(projectTypeId?: string): Promise<ReviewTemplate[]> {
    const query = projectTypeId ? `?projectTypeId=${encodeURIComponent(projectTypeId)}` : '';
    return apiGet(`/api/admin/review-templates${query}`);
  },

  getTemplate(id: string): Promise<ReviewTemplate> {
    return apiGet(`/api/admin/review-templates/${id}`);
  },

  createDraftTemplate(input: {
    projectTypeId: string;
    sourceTemplateId?: string;
    name?: string;
  }): Promise<ReviewTemplate> {
    return apiRequest<ReviewTemplate>('/api/admin/review-templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  },

  updateDraftTemplate(id: string, input: UpdateReviewTemplateInput): Promise<ReviewTemplate> {
    return apiRequest<ReviewTemplate>(`/api/admin/review-templates/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  },

  publishTemplate(id: string): Promise<ReviewTemplate> {
    return apiRequest<ReviewTemplate>(`/api/admin/review-templates/${id}/publish`, { method: 'POST' });
  },

  archiveTemplate(id: string): Promise<ReviewTemplate> {
    return apiRequest<ReviewTemplate>(`/api/admin/review-templates/${id}/archive`, { method: 'POST' });
  },

  deleteDraftTemplate(id: string): Promise<{ message: string }> {
    return apiRequest<{ message: string }>(`/api/admin/review-templates/${id}`, { method: 'DELETE' });
  },
};
