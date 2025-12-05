import { supabase } from './supabase';
import type { Exercise, Workout, Progress, Goal } from './supabase';

// ========== EXERCÍCIOS ==========

export async function getExercises() {
  const { data, error } = await supabase
    .from('exercises')
    .select('*')
    .order('name');
  
  if (error) throw error;
  return data as Exercise[];
}

export async function getExerciseById(id: string) {
  const { data, error } = await supabase
    .from('exercises')
    .select('*')
    .eq('id', id)
    .single();
  
  if (error) throw error;
  return data as Exercise;
}

// ========== TREINOS ==========

export async function getTodayWorkout(userId?: string) {
  const today = new Date().toISOString().split('T')[0];
  
  let query = supabase
    .from('workouts')
    .select('*')
    .eq('date', today);
  
  // Só adiciona filtro de user_id se userId for fornecido
  if (userId) {
    query = query.eq('user_id', userId);
  } else {
    query = query.is('user_id', null);
  }
  
  const { data, error } = await query.single();
  
  if (error && error.code !== 'PGRST116') throw error; // PGRST116 = not found
  return data as Workout | null;
}

export async function createWorkout(userId?: string) {
  const today = new Date().toISOString().split('T')[0];
  
  const { data, error } = await supabase
    .from('workouts')
    .insert({
      user_id: userId || null,
      date: today,
      exercises_completed: 0,
      total_exercises: 15,
      completed: false
    })
    .select()
    .single();
  
  if (error) throw error;
  return data as Workout;
}

export async function updateWorkout(workoutId: string, updates: Partial<Workout>) {
  const { data, error } = await supabase
    .from('workouts')
    .update(updates)
    .eq('id', workoutId)
    .select()
    .single();
  
  if (error) throw error;
  return data as Workout;
}

export async function getMonthlyWorkouts(userId?: string, year?: number, month?: number) {
  const now = new Date();
  const targetYear = year || now.getFullYear();
  const targetMonth = month || now.getMonth() + 1;
  
  const startDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`;
  const endDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-31`;
  
  let query = supabase
    .from('workouts')
    .select('*')
    .gte('date', startDate)
    .lte('date', endDate)
    .order('date');
  
  // Só adiciona filtro de user_id se userId for fornecido
  if (userId) {
    query = query.eq('user_id', userId);
  } else {
    query = query.is('user_id', null);
  }
  
  const { data, error } = await query;
  
  if (error) throw error;
  return data as Workout[];
}

// ========== PROGRESSO ==========

export async function saveProgress(progressData: {
  userId?: string;
  workoutId: string;
  exerciseId: string;
  completed: boolean;
  reps?: number;
  notes?: string;
}) {
  const { data, error } = await supabase
    .from('progress')
    .insert({
      user_id: progressData.userId || null,
      workout_id: progressData.workoutId,
      exercise_id: progressData.exerciseId,
      completed: progressData.completed,
      reps: progressData.reps,
      notes: progressData.notes,
      completed_at: progressData.completed ? new Date().toISOString() : null
    })
    .select()
    .single();
  
  if (error) throw error;
  return data as Progress;
}

export async function getWorkoutProgress(workoutId: string) {
  const { data, error } = await supabase
    .from('progress')
    .select('*, exercises(*)')
    .eq('workout_id', workoutId);
  
  if (error) throw error;
  return data;
}

// ========== METAS ==========

export async function getActiveGoals(userId?: string) {
  let query = supabase
    .from('goals')
    .select('*')
    .eq('completed', false)
    .order('created_at', { ascending: false });
  
  // Só adiciona filtro de user_id se userId for fornecido
  if (userId) {
    query = query.eq('user_id', userId);
  } else {
    query = query.is('user_id', null);
  }
  
  const { data, error } = await query;
  
  if (error) throw error;
  return data as Goal[];
}

export async function createGoal(goalData: {
  userId?: string;
  title: string;
  description?: string;
  targetDays: number;
}) {
  const { data, error } = await supabase
    .from('goals')
    .insert({
      user_id: goalData.userId || null,
      title: goalData.title,
      description: goalData.description,
      target_days: goalData.targetDays,
      current_days: 0,
      completed: false
    })
    .select()
    .single();
  
  if (error) throw error;
  return data as Goal;
}

export async function updateGoal(goalId: string, updates: Partial<Goal>) {
  const { data, error } = await supabase
    .from('goals')
    .update(updates)
    .eq('id', goalId)
    .select()
    .single();
  
  if (error) throw error;
  return data as Goal;
}

export async function incrementGoalProgress(goalId: string) {
  // Busca a meta atual
  const { data: goal, error: fetchError } = await supabase
    .from('goals')
    .select('*')
    .eq('id', goalId)
    .single();
  
  if (fetchError) throw fetchError;
  
  const newCurrentDays = (goal.current_days || 0) + 1;
  const completed = newCurrentDays >= (goal.target_days || 0);
  
  // Atualiza a meta
  const { data, error } = await supabase
    .from('goals')
    .update({
      current_days: newCurrentDays,
      completed: completed,
      updated_at: new Date().toISOString()
    })
    .eq('id', goalId)
    .select()
    .single();
  
  if (error) throw error;
  return data as Goal;
}

// ========== ESTATÍSTICAS ==========

export async function getUserStats(userId?: string) {
  let workoutsQuery = supabase
    .from('workouts')
    .select('*')
    .eq('completed', true);
  
  let goalsQuery = supabase
    .from('goals')
    .select('*');
  
  // Só adiciona filtro de user_id se userId for fornecido
  if (userId) {
    workoutsQuery = workoutsQuery.eq('user_id', userId);
    goalsQuery = goalsQuery.eq('user_id', userId);
  } else {
    workoutsQuery = workoutsQuery.is('user_id', null);
    goalsQuery = goalsQuery.is('user_id', null);
  }
  
  const { data: workouts, error: workoutsError } = await workoutsQuery;
  const { data: goals, error: goalsError } = await goalsQuery;
  
  if (workoutsError) throw workoutsError;
  if (goalsError) throw goalsError;
  
  return {
    totalWorkouts: workouts?.length || 0,
    totalGoals: goals?.length || 0,
    completedGoals: goals?.filter(g => g.completed).length || 0,
    activeGoals: goals?.filter(g => !g.completed).length || 0
  };
}
