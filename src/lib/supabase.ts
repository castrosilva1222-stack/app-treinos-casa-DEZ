import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Tipos do banco de dados
export interface User {
  id: string;
  email: string;
  name?: string;
  created_at: string;
  updated_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  description?: string;
  category?: string;
  difficulty?: string;
  video_url?: string;
  created_at: string;
}

export interface Workout {
  id: string;
  user_id?: string;
  date: string;
  exercises_completed: number;
  total_exercises: number;
  duration_minutes?: number;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Progress {
  id: string;
  user_id?: string;
  workout_id?: string;
  exercise_id?: string;
  completed: boolean;
  reps?: number;
  notes?: string;
  completed_at?: string;
  created_at: string;
}

export interface Goal {
  id: string;
  user_id?: string;
  title: string;
  description?: string;
  target_days?: number;
  current_days: number;
  completed: boolean;
  start_date: string;
  end_date?: string;
  created_at: string;
  updated_at: string;
}
