CREATE TABLE IF NOT EXISTS ext_visual_annotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  document_id UUID REFERENCES submission_documents(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL CHECK (page_number >= 1),
  bounding_box JSONB NOT NULL,
  highlight_color VARCHAR(20) NOT NULL DEFAULT 'yellow',
  annotation_text TEXT NOT NULL,
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('minor','medium','major')),
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ext_visual_ann_doc ON ext_visual_annotations(submission_id,page_number);
CREATE TABLE IF NOT EXISTS ext_visual_reports (
  submission_id UUID PRIMARY KEY REFERENCES submissions(id) ON DELETE CASCADE,
  content BYTEA NOT NULL
);
