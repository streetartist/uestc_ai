export type User = {
  id: string;
  email: string;
  name: string;
  role: "member" | "reviewer" | "editor" | "organizer" | "admin";
  email_verified: boolean;
  student_number?: string | null;
};

export type RegistrationInvite = {
  id: string;
  code_prefix: string;
  note: string;
  status: "active" | "used" | "expired" | "revoked";
  created_by: string;
  created_by_name: string | null;
  expires_at: string;
  used_at: string | null;
  used_by: string | null;
  used_by_email: string | null;
  created_at: string;
};

export type PerformanceScoring = {
  preset: string;
  criterion: string;
  reference?: { baseline_accuracy: number; gain_span_pp: number; latency_ms: number };
};

export type Problem = {
  cover_url?: string | null;
  difficulty?: number;
  id: string;
  track_id: string;
  code: string;
  slug: string;
  title: string;
  summary: string;
  status: string;
  statement_md?: string;
  compute_note: string;
  source_url?: string | null;
  submission_schema: SubmissionSchema;
  judging_schema: { rubric?: Record<string, number> };
  scoring_config: { final_evaluation_required?: boolean; code_review_mode?: "pass_fail"; external_weight_percent?: number; review_score_mode?: "sum" | "weighted"; external_score_label?: string; online_score_label?: string; performance_scoring?: PerformanceScoring; pending_performance_scoring?: PerformanceScoring; evaluation_pending_reason?: string };
  evaluation_config: EvaluationConfig;
};

export type CheckpointEntry = {
  id: string; problem_id: string; team_id: string; problem_title: string; team_name: string;
  checkpoint_id: string; revision: number; content_md: string; repository: string;
  evaluation_run_id: string | null; package_name: string | null; package_sha256: string | null;
  package_url: string | null; feedback_md: string; created_at: string; updated_at: string;
};

export type SubmissionFieldDefinition = {
  label?: string;
  type?: "text" | "url" | "textarea";
  required?: boolean;
  help?: string;
  placeholder?: string;
};

export type SubmissionSchema = {
  fields?: string[];
  field_definitions?: Record<string, SubmissionFieldDefinition>;
  readme_required?: boolean;
  readme_template?: string;
  attachments?: Array<{ key: string; label: string; extensions: string[]; min_count: number; max_count: number; required_files?: string[] }>;
};

export type ProblemTemplate = {
  id: string;
  name: string;
  description: string;
  problem: Omit<Problem, "id" | "track_id" | "status"> & { status: "draft" };
};

export type EvaluationConfig = {
  adapter: string;
  task: string;
  resources: { cpus: number; memory_mb: number; gpu: boolean; time_seconds: number; episodes: number };
  api: { enabled: boolean; max_calls: number; model?: string };
  metrics: string[];
  max_team_runs?: number;
  methods?: Array<"automatic" | "import">;
} | { adapter?: undefined; task?: undefined; resources?: undefined; api?: undefined; metrics?: undefined; max_team_runs?: undefined; methods?: undefined };

export type EvaluationBudget = {
  problem_id: string;
  team_id: string;
  enabled: boolean;
  time_seconds: number | null;
  max_team_runs: number | null;
  used_runs: number;
  remaining_runs: number | null;
};

export type EvaluationAdapter = {
  id: string;
  name: string;
  available: boolean;
  submission: { extension: string; label: string };
  tasks: string[];
  metrics: { key: string; label: string; unit: string; direction: "min" | "max"; min: number; max: number }[];
};

export type EvaluationRun = {
  quota_refunded?: boolean;
  dispatch?: { state: string; label: string; detail: string | null; ahead?: number | null } | null;
  id: string;
  submission_id: string;
  purpose: "trial" | "submission" | "import" | "final";
  result_scope?: "development" | "final" | "submission";
  scene_set_version?: string | null;
  scene_set_sha256?: string | null;
  frozen_at?: string | null;
  results_published_at?: string | null;
  source?: "platform" | "import";
  package_name: string | null;
  package_sha256: string | null;
  adapter: string;
  status: "queued" | "running" | "completed" | "failed" | "superseded" | "importing" | "partial";
  attempts: number;
  api_calls_used: number;
  api_calls_limit?: number;
  time_seconds: number;
  metrics: Record<string, number>;
  metric_definitions: EvaluationAdapter["metrics"];
  performance?: (PerformanceScoring & { score: number; components?: { baseline: number; improvement: number; macro_f1: number; efficiency: number } }) | null;
    artifacts?: Array<{ id: string; name: string; size: number; url: string }>;
  episodes: Array<Record<string, number> | {
    scenario: { id: string; label: string; difficulty?: "beginner" | "intermediate" | "challenge" };
    metrics: Record<string, number>;
    objectives?: Array<{ id: string; label: string; completed: boolean }>;
  }>;
  budget_termination_reason?: "evaluation_time_limit" | "api_call_limit" | null;
  partial_results?: {
    episodes: Array<{ scenario: { id: string; label: string; difficulty?: "beginner" | "intermediate" | "challenge" }; metrics: Record<string, number> }>;
    planned_episodes: number;
    interrupted_scene: { id: string; label: string;  } | null;
    reason: "evaluation_time_limit" | "execution_error";
  } | null;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type Track = {
  id: string;
  competition_id: string;
  slug: string;
  name: string;
  description: string;
  position: number;
  config: { accent?: string; short?: string };
  problems?: Problem[];
  competition?: Competition;
};

export type Competition = {
  cover_url?: string | null;
  id: string;
  slug: string;
  name: string;
  summary: string;
  status: string;
  registration_opens_at?: string | null;
  registration_closes_at?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  config: {
    overview_md?: string;
    checkpoints?: Array<{ id: string; label: string; due_at: string | null }>;
    team_size?: { min: number; max: number };
    max_tracks?: number | null;
    submission_limit?: number;
    leaderboard?: { visible: boolean; rank_scope?: "track" };
  };
  tracks?: Track[];
};

export type Team = {
  benefits?: import("@/app/components/TeamBenefits").TeamBenefit[];
  id: string;
  competition_id: string;
  name: string;
  invite_code: string;
  captain_id: string;
  members?: User[];
};

export type Registration = {
  id: string;
  competition_id: string;
  competition_name: string;
  track_id: string | null;
  track_name: string;
  track_slug: string | null;
  team_id: string;
  team_name: string;
  status: string;
  fields: Record<string, unknown>;
};

export type SubmissionVersion = {
  id: string;
  submission_id: string;
  version: number;
  readme_md: string;
  fields: Record<string, string>;
  snapshot: Record<string, unknown>;
  status: string;
  created_by: string;
  created_at: string;
  assets?: SubmissionAsset[];
};

export type SubmissionAsset = {
  id: string;
  original_name: string;
  content_type: string;
  size: number;
  visibility: string;
};

export type Submission = {
  id: string;
  problem_id: string;
  problem_slug: string;
  problem_code: string;
  team_id: string;
  team_name: string;
  title: string;
  status: string;
  current_version: number;
  latest_version_status?: string | null;
  latest_submitted_version?: number | null;
  version?: SubmissionVersion;
  versions?: SubmissionVersion[];
  assets?: SubmissionAsset[];
};

export type WorkPublication = {
  published?: boolean;
  version_id?: string;
  title?: string;
  description_md?: string;
  asset_ids?: string[];
  metrics_public?: boolean;
  published_at?: string;
};

export type PublicWork = Submission & {
  view?: "review" | "public";
  public_metrics?: { metrics: Record<string, number>; definitions: Array<{ key: string; label: string; unit?: string }> };
  track_name: string;
  track_slug: string;
  competition_name: string;
  competition_slug: string;
  team_members: Array<{ id: string; name: string }>;
  problem: Pick<Problem, "id" | "code" | "slug" | "title">;
  track: Pick<Track, "id" | "slug" | "name">;
  competition: Pick<Competition, "id" | "slug" | "name">;
  version: SubmissionVersion;
  evaluation?: EvaluationRun | null;
  development_evaluation?: EvaluationRun | null;
  final_evaluation_required?: boolean;
  final_evaluation_status?: "pending" | "queued" | "running" | "importing" | "partial" | "failed" | "awaiting_publication" | "completed";
  evaluation_config?: EvaluationConfig;
};

export type StagedSubmissionAsset = {
  id: string;
  original_name: string;
  content_type: string;
  size: number;
  created_at: string;
};

export type ContentItem = {
  cover_url?: string | null;
  id: string;
  kind: string;
  slug: string;
  title: string;
  excerpt: string;
  body_md?: string;
  cover_image_url?: string;
  is_home_pinned?: boolean;
  status: string;
  author: string | null;
  author_id?: string | null;
  review_note?: string;
  published_at: string | null;
};

export type LeaderboardRow = {
  rank: number | null;
  total_score: number | null;
  metrics: Record<string, number>;
  source: string;
  batch: string;
  submission_id: string;
  version: number;
  team: string;
  team_members?: { id: string; name: string }[];
  work: string;
  problem: string;
  track: string;
};

export type ReviewQueueItem = SubmissionVersion & {
  submission: Submission;
  team: Team;
  problem: Problem;
  track: Track;
  competition: Competition;
  reviewer_weight_percent?: number | null;
  weighted_review?: { total_score: number | null; reviewer_count: number; reviewed_count: number };
  review_locked: boolean;
  evaluation?: EvaluationRun | null;
  development_evaluation?: EvaluationRun | null;
  final_evaluation_required?: boolean;
  final_evaluation_status?: "pending" | "queued" | "running" | "importing" | "partial" | "failed" | "awaiting_publication" | "completed";
  my_review: null | {
    revision?: string;
    code_review_passed?: boolean | null;
    missing?: string[];
    id: string;
    scores: Record<string, number>;
    total_score: number | null;
    feedback_md: string;
    status: string;
  };
};

export type ReviewerWeightCandidate = Pick<User, "id" | "name" | "email"> & {
  selected: boolean;
  weight_percent: number | null;
  effective_weight_percent: number | null;
};

export type ReviewerWeightConfiguration = {
  competition_id: string;
  locked: boolean;
  weighted: boolean;
  reviewers: ReviewerWeightCandidate[];
};

export type ManagedSubmission = Submission & {
  publication?: WorkPublication;
  competition_ended?: boolean;
  track_id: string;
  track_name: string;
  competition_id: string;
  competition_name: string;
  version_id?: string;
  version_number?: number;
  version_status?: string;
  version_title?: string;
  version_created_at?: string;
  latest_version_id: string | null;
  updated_at: string;
};

export type ScoreBatch = {
  id: string;
  competition_id: string;
  problem_id: string | null;
  problem_code?: string | null;
  problem_title?: string | null;
  track_name?: string | null;
  source: string;
  label: string;
  status: "draft" | "confirmed" | "withdrawn";
  score_count: number;
  created_at: string;
};

export type AuditEntry = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  actor_id: string | null;
  actor_name: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

export type ProblemDetail = Problem & { track: Track; competition: Competition };
export type DeletionBlocker = { code: string; message: string };
export type CompetitionDeletionImpact = {
  competition: { id: string; slug: string; name: string; status: string };
  confirm_text: string;
  has_participation: boolean;
  can_delete: boolean;
  blockers: DeletionBlocker[];
  archive: { available: boolean; current_status: string };
  counts: Record<string, number>;
};
export type UserDeletionImpact = {
  user: { id: string; email: string; name: string; role: string };
  confirm_text: string;
  guards: { is_self: boolean; is_last_admin: boolean };
  can_delete: boolean;
  blockers: DeletionBlocker[];
  recommendation: string;
  counts: Record<string, number>;
};

export type MailTestResult = {
  recipient: string;
  sender: string;
  provider: string;
  fallback_used: boolean;
  ok: boolean;
  reason: string;
  detail: string;
  elapsed_ms: number;
  at: string;
};

export type MailSettings = {
  source: "database" | "environment" | "none";
  provider: "resend" | "smtp";
  sender: string;
  fallback: boolean;
  resend: { secret_saved: boolean; configured: boolean };
  smtp: {
    secret_saved: boolean;
    configured: boolean;
    host: string;
    port: number | null;
    security: "ssl" | "starttls" | "";
    username: string;
  };
  updated_at: string | null;
  last_test: MailTestResult | null;
};
