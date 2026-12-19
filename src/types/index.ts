export type DataStatus = 'REAL' | 'DEMO' | 'SYNTHETIC' | 'TEST';
export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT' | 'SCHOOL_ADMIN' | 'DEMO_VIEWER';
export type GradeLevel = '5-6' | '7-8';

export type ActivityCompletionStatus =
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'COMPLETED_WITHOUT_NEW_QUESTION'
  | 'TEACHER_REVIEW_REQUIRED';

export type CycleStage =
  | 'KESFET'
  | 'SOR'
  | 'TAHMIN_ET'
  | 'OLC_DENE'
  | 'KAYDET'
  | 'KARSILASTIR'
  | 'YORUMLA'
  | 'HARITALA'
  | 'PAYLAS'
  | 'YENI_SORU';

export interface School {
  id: string;
  name: string;
  city: string;
  country: string;
  ecological_region: string;
  latitude: number;
  longitude: number;
  data_status: DataStatus;
  created_at?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  school_id: string;
  grade_level?: GradeLevel;
  data_status: DataStatus;
  created_at?: string;
}

export interface ProjectGroup {
  id: string;
  school_id: string;
  teacher_id: string;
  name: string;
  grade_level: GradeLevel;
  data_status: DataStatus;
}

export interface Student {
  id: string;
  user_id?: string;
  group_id: string;
  display_name: string;
  grade_level: GradeLevel;
  demo_flag: boolean;
  data_status: DataStatus;
}

export interface Teacher {
  id: string;
  user_id: string;
  branch: string;
  role: string;
  data_status: DataStatus;
}

export interface Core {
  id: string;
  code: string;
  name: string;
  description: string;
  central_question: string;
  icon_name: string;
}

export interface LearningDimension {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface Activity {
  id: string;
  code: string;
  core_id: string;
  name: string;
  description: string;
  objective: string;
  level: GradeLevel;
  duration_minutes: number;
  location: string;
  initial_curiosity: string;
  safety_notes: string;
  nature_ethics: string;
  backpack_items: string[];
  day_number: number;
  active: boolean;
  completion_status?: ActivityCompletionStatus;
  data_status: DataStatus;
}

export interface ActivityDimension {
  activity_id: string;
  dimension_id: string;
}

export interface ActivityStep {
  id: string;
  activity_id: string;
  step_order: number;
  title: string;
  description: string;
  cycle_stage: CycleStage;
}

export interface ResearchQuestion {
  id: string;
  student_id: string;
  student_name?: string;
  activity_id?: string;
  core_id: string;
  question_text: string;
  is_open: boolean;
  is_researchable: boolean;
  is_measurable: boolean;
  teacher_score?: number; // 1-4 rubric
  teacher_feedback?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_REVISION' | 'TRANSFERRED';
  transferred_to_next_research: boolean;
  day_number: number;
  data_status: DataStatus;
  created_at: string;
}

export interface Prediction {
  id: string;
  student_id: string;
  activity_id: string;
  question_id?: string;
  prediction_text: string;
  data_status: DataStatus;
  created_at: string;
}

export interface Observation {
  id: string;
  student_id: string;
  activity_id: string;
  core_id: string;
  observation_text: string;
  photo_url?: string;
  latitude?: number;
  longitude?: number;
  observed_at: string;
  data_status: DataStatus;
}

export interface Measurement {
  id: string;
  observation_id: string;
  variable_name: string;
  value: number;
  unit: string;
  method: string;
  measured_at: string;
  data_status: DataStatus;
}

export interface Experiment {
  id: string;
  activity_id: string;
  group_id: string;
  question: string;
  hypothesis: string;
  independent_variable: string;
  dependent_variable: string;
  control_variables: string;
  method: string;
  conclusion?: string;
  data_status: DataStatus;
  created_at: string;
}

export interface ExperimentResult {
  id: string;
  experiment_id: string;
  variable_name: string;
  value: number;
  unit: string;
  condition: string;
}

export interface Evidence {
  id: string;
  student_id: string;
  activity_id: string;
  evidence_type: 'PHOTO' | 'DATA_TABLE' | 'DRAWING' | 'NOTES';
  file_url: string;
  auto_verified: boolean;
  teacher_verified: boolean;
  data_status: DataStatus;
  created_at: string;
}

export interface RubricScore {
  id: string;
  student_id: string;
  activity_id: string;
  dimension_id: string;
  score: number; // 1: Başlangıç, 2: Gelişiyor, 3: Yeterli, 4: İleri
  teacher_id: string;
  feedback?: string;
  source?: 'LEGACY' | 'TEACHER' | 'AUTOMATED';
  evaluated_at?: string;
  created_at: string;
}

export interface Reflection {
  id: string;
  student_id: string;
  activity_id: string;
  learned: string;
  uncertain: string;
  new_question?: string;
  created_at: string;
}

export interface MapPoint {
  id: string;
  school_id: string;
  activity_id?: string;
  core_id: string;
  title: string;
  layer_type: 'TREE' | 'QUADRAT' | 'SOIL' | 'WATER' | 'LIGHT';
  latitude: number;
  longitude: number;
  details: Record<string, any>;
  data_status: DataStatus;
}

export interface SisterSchoolComparison {
  id: string;
  source_school_id: string;
  source_school_name: string;
  target_school_id: string;
  target_school_name: string;
  activity_id: string;
  variable: string;
  source_value: string;
  target_value: string;
  notes: string;
  data_status: DataStatus;
}

export interface InstructorObservation {
  id: string;
  student_id: string;
  teacher_id: string;
  activity_id: string;
  day_number: number;
  participation_score: number; // 1-4
  observation_notes: string;
  pedagogical_flags: string[];
  data_status: DataStatus;
  created_at: string;
}
