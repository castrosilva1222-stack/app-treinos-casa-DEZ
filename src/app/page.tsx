"use client";

import { useState, useEffect } from "react";
import { Play, Trophy, Target, Calendar, Check, Flame, ChevronRight, Pause, SkipForward, X, Timer } from "lucide-react";
import { 
  getExercises, 
  getTodayWorkout, 
  createWorkout, 
  updateWorkout,
  saveProgress,
  getMonthlyWorkouts,
  getActiveGoals,
  createGoal,
  incrementGoalProgress
} from "@/lib/supabase-actions";
import type { Exercise as DBExercise, Workout, Goal } from "@/lib/supabase";

// Tipos
interface Exercise {
  id: string;
  name: string;
  reps?: number;
  duration?: number;
  rest: number;
  instructions: string;
  imageUrl: string;
}

// Banco de exercícios local (fallback)
const exerciseBankLocal: Exercise[] = [
  {
    id: "pushup",
    name: "Flexão de Braço",
    reps: 15,
    rest: 30,
    instructions: "Mãos na largura dos ombros, corpo reto, desça até o peito quase tocar o chão e suba.",
    imageUrl: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=400&h=300&fit=crop"
  },
  {
    id: "squat",
    name: "Agachamento",
    reps: 20,
    rest: 30,
    instructions: "Pés na largura dos ombros, desça como se fosse sentar, mantenha o peso nos calcanhares.",
    imageUrl: "https://images.unsplash.com/photo-1574680096145-d05b474e2155?w=400&h=300&fit=crop"
  },
  {
    id: "plank",
    name: "Prancha",
    duration: 45,
    rest: 30,
    instructions: "Apoie antebraços e pontas dos pés, mantenha corpo reto como uma tábua, contraia o abdômen.",
    imageUrl: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=300&fit=crop"
  },
  {
    id: "burpee",
    name: "Burpee",
    reps: 10,
    rest: 45,
    instructions: "Agache, apoie as mãos, jogue os pés para trás, faça uma flexão, volte e pule.",
    imageUrl: "https://images.unsplash.com/photo-1601422407692-ec4eeec1d9b3?w=400&h=300&fit=crop"
  },
  {
    id: "jumpingjack",
    name: "Polichinelo",
    reps: 30,
    rest: 20,
    instructions: "Pule abrindo pernas e braços simultaneamente, depois volte à posição inicial.",
    imageUrl: "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&h=300&fit=crop"
  },
  {
    id: "lunge",
    name: "Afundo",
    reps: 12,
    rest: 30,
    instructions: "Dê um passo à frente, desça até o joelho traseiro quase tocar o chão. Alterne as pernas.",
    imageUrl: "https://images.unsplash.com/photo-1611672585731-fa10603fb9e0?w=400&h=300&fit=crop"
  },
  {
    id: "mountainclimber",
    name: "Escalador",
    duration: 30,
    rest: 30,
    instructions: "Posição de flexão, traga alternadamente os joelhos em direção ao peito rapidamente.",
    imageUrl: "https://images.unsplash.com/photo-1599058917212-d750089bc07e?w=400&h=300&fit=crop"
  },
  {
    id: "situp",
    name: "Abdominal",
    reps: 20,
    rest: 25,
    instructions: "Deitado, joelhos dobrados, suba o tronco em direção aos joelhos contraindo o abdômen.",
    imageUrl: "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=300&fit=crop"
  },
  {
    id: "tricep",
    name: "Tríceps no Chão",
    reps: 12,
    rest: 30,
    instructions: "Sentado, mãos atrás do corpo, levante o quadril e flexione os cotovelos para trás.",
    imageUrl: "https://images.unsplash.com/photo-1598971639058-fab3c3109a00?w=400&h=300&fit=crop"
  },
  {
    id: "highknees",
    name: "Joelho Alto",
    duration: 30,
    rest: 25,
    instructions: "Corra no lugar elevando os joelhos até a altura do quadril o mais rápido possível.",
    imageUrl: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=400&h=300&fit=crop"
  }
];

// Gera treino do dia baseado na data
function generateDailyWorkout(date: Date, exerciseBank: Exercise[]): Exercise[] {
  const dayOfYear = Math.floor((date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86400000);
  let seed = dayOfYear;
  
  // Shuffle baseado no seed
  const shuffled = [...exerciseBank].sort(() => {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x) - 0.5;
  });
  
  return shuffled.slice(0, 6);
}

export default function PowerHit15() {
  const [currentView, setCurrentView] = useState<"home" | "workout" | "rest">("home");
  const [todayWorkout, setTodayWorkout] = useState<Exercise[]>([]);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [completedDays, setCompletedDays] = useState<number[]>([]);
  const [monthlyGoal, setMonthlyGoal] = useState(20);
  const [isWorkoutComplete, setIsWorkoutComplete] = useState(false);
  
  // Estados do Supabase
  const [currentWorkoutId, setCurrentWorkoutId] = useState<string | null>(null);
  const [activeGoal, setActiveGoal] = useState<Goal | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  
  // Estados do cronômetro
  const [timer, setTimer] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<"exercise" | "rest">("exercise");

  // Carrega dados iniciais
  useEffect(() => {
    loadInitialData();
  }, []);

  async function loadInitialData() {
    try {
      setIsLoading(true);
      
      // Carrega exercícios do banco
      const dbExercises = await getExercises();
      
      // Converte exercícios do banco para formato local
      const exerciseBank: Exercise[] = dbExercises.map(ex => ({
        id: ex.id,
        name: ex.name,
        reps: 15, // Padrão
        rest: 30,
        instructions: ex.description || "Execute o exercício conforme orientação.",
        imageUrl: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=400&h=300&fit=crop"
      }));

      // Se não houver exercícios no banco, usa o local
      const finalExerciseBank = exerciseBank.length > 0 ? exerciseBank : exerciseBankLocal;
      
      // Gera treino do dia
      const dailyWorkout = generateDailyWorkout(new Date(), finalExerciseBank);
      setTodayWorkout(dailyWorkout);

      // Carrega treino de hoje
      const todayWorkoutData = await getTodayWorkout();
      if (todayWorkoutData) {
        setCurrentWorkoutId(todayWorkoutData.id);
      }

      // Carrega treinos do mês
      const monthlyWorkouts = await getMonthlyWorkouts();
      const completedDates = monthlyWorkouts
        .filter(w => w.completed)
        .map(w => new Date(w.date).getDate());
      setCompletedDays(completedDates);

      // Carrega meta ativa
      const goals = await getActiveGoals();
      if (goals.length > 0) {
        setActiveGoal(goals[0]);
        setMonthlyGoal(goals[0].target_days || 20);
      } else {
        // Cria meta padrão se não existir
        const newGoal = await createGoal({
          title: "Meta Mensal",
          description: "Complete seus treinos diários",
          targetDays: 20
        });
        setActiveGoal(newGoal);
      }

    } catch (error) {
      console.error("Erro ao carregar dados:", error);
      // Fallback para dados locais
      setTodayWorkout(generateDailyWorkout(new Date(), exerciseBankLocal));
      
      // Carrega do localStorage como fallback
      const saved = localStorage.getItem("powerhit15-data");
      if (saved) {
        const data = JSON.parse(saved);
        setCompletedDays(data.completedDays || []);
        setMonthlyGoal(data.monthlyGoal || 20);
      }
    } finally {
      setIsLoading(false);
    }
  }

  // Salva dados localmente também (backup)
  useEffect(() => {
    localStorage.setItem("powerhit15-data", JSON.stringify({
      completedDays,
      monthlyGoal
    }));
  }, [completedDays, monthlyGoal]);

  // Cronômetro
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isTimerRunning && timer > 0) {
      interval = setInterval(() => {
        setTimer(prev => {
          if (prev <= 1) {
            setIsTimerRunning(false);
            if (timerMode === "exercise") {
              startRestTimer();
            } else {
              goToNextExercise();
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [isTimerRunning, timer, timerMode]);

  const markDayComplete = async () => {
    const today = new Date().getDate();
    if (!completedDays.includes(today)) {
      setCompletedDays([...completedDays, today]);
    }
    setIsWorkoutComplete(true);

    try {
      // Atualiza ou cria treino no banco
      if (currentWorkoutId) {
        await updateWorkout(currentWorkoutId, {
          completed: true,
          exercises_completed: todayWorkout.length,
          duration_minutes: 15
        });
      } else {
        const newWorkout = await createWorkout();
        await updateWorkout(newWorkout.id, {
          completed: true,
          exercises_completed: todayWorkout.length,
          duration_minutes: 15
        });
      }

      // Incrementa progresso da meta
      if (activeGoal) {
        const updatedGoal = await incrementGoalProgress(activeGoal.id);
        setActiveGoal(updatedGoal);
      }
    } catch (error) {
      console.error("Erro ao salvar progresso:", error);
    }
  };

  const startWorkout = async () => {
    setCurrentView("workout");
    setCurrentExerciseIndex(0);
    setIsWorkoutComplete(false);
    setTimerMode("exercise");
    
    try {
      // Cria treino se não existir
      if (!currentWorkoutId) {
        const newWorkout = await createWorkout();
        setCurrentWorkoutId(newWorkout.id);
      }
    } catch (error) {
      console.error("Erro ao iniciar treino:", error);
    }
    
    const firstExercise = todayWorkout[0];
    if (firstExercise?.duration) {
      setTimer(firstExercise.duration);
      setIsTimerRunning(true);
    } else {
      setTimer(0);
      setIsTimerRunning(false);
    }
  };

  const startRestTimer = () => {
    setTimerMode("rest");
    setCurrentView("rest");
    const currentExercise = todayWorkout[currentExerciseIndex];
    setTimer(currentExercise.rest);
    setIsTimerRunning(true);
  };

  const goToNextExercise = async () => {
    // Salva progresso do exercício atual
    if (currentWorkoutId) {
      try {
        await saveProgress({
          workoutId: currentWorkoutId,
          exerciseId: todayWorkout[currentExerciseIndex].id,
          completed: true,
          reps: todayWorkout[currentExerciseIndex].reps
        });
      } catch (error) {
        console.error("Erro ao salvar progresso:", error);
      }
    }

    if (currentExerciseIndex < todayWorkout.length - 1) {
      const nextIndex = currentExerciseIndex + 1;
      setCurrentExerciseIndex(nextIndex);
      setCurrentView("workout");
      setTimerMode("exercise");
      
      const nextExercise = todayWorkout[nextIndex];
      if (nextExercise?.duration) {
        setTimer(nextExercise.duration);
        setIsTimerRunning(true);
      } else {
        setTimer(0);
        setIsTimerRunning(false);
      }
    } else {
      // Finaliza treino
      markDayComplete();
      setCurrentView("home");
      setTimer(0);
      setIsTimerRunning(false);
    }
  };

  const skipExercise = () => {
    setIsTimerRunning(false);
    if (timerMode === "exercise") {
      startRestTimer();
    } else {
      goToNextExercise();
    }
  };

  const togglePause = () => {
    setIsTimerRunning(!isTimerRunning);
  };

  const stopWorkout = () => {
    setIsTimerRunning(false);
    setTimer(0);
    setCurrentView("home");
    setCurrentExerciseIndex(0);
  };

  const currentExercise = todayWorkout[currentExerciseIndex];
  const progressPercentage = activeGoal 
    ? (activeGoal.current_days / (activeGoal.target_days || 1)) * 100
    : (completedDays.length / monthlyGoal) * 100;
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400">Carregando...</p>
        </div>
      </div>
    );
  }

  // HOME VIEW
  if (currentView === "home") {
    return (
      <div className="min-h-screen bg-black text-white font-sans">
        {/* Header */}
        <div className="bg-gradient-to-b from-purple-900/40 to-black px-6 pt-8 pb-6">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                Power<span className="text-purple-500">Hit15</span>
              </h1>
              <p className="text-gray-400 text-sm mt-1">15 minutos. Corpo completo.</p>
            </div>
            <div className="relative">
              <div className="w-16 h-16 rounded-full bg-purple-900/30 border-4 border-purple-500 flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.4)]">
                <Flame className="w-8 h-8 text-purple-400" />
              </div>
              <div className="absolute -bottom-1 -right-1 bg-purple-600 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold shadow-[0_0_15px_rgba(168,85,247,0.6)]">
                {activeGoal?.current_days || completedDays.length}
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="bg-gray-900/50 rounded-2xl p-5 border border-purple-900/30 backdrop-blur-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-purple-400" />
                <span className="text-sm font-medium text-gray-300">
                  {activeGoal?.title || "Progresso do Mês"}
                </span>
              </div>
              <span className="text-sm font-bold text-purple-400">
                {activeGoal?.current_days || completedDays.length}/{activeGoal?.target_days || monthlyGoal} dias
              </span>
            </div>
            <div className="relative h-3 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-purple-600 to-purple-400 rounded-full transition-all duration-500 shadow-[0_0_15px_rgba(168,85,247,0.6)]"
                style={{ width: `${Math.min(progressPercentage, 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {(activeGoal?.target_days || monthlyGoal) - (activeGoal?.current_days || completedDays.length) > 0 
                ? `Faltam ${(activeGoal?.target_days || monthlyGoal) - (activeGoal?.current_days || completedDays.length)} dias para sua meta!` 
                : "🎉 Meta atingida! Continue assim!"}
            </p>
          </div>
        </div>

        {/* Treino do Dia */}
        <div className="px-6 py-6">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-purple-400" />
            <h2 className="text-xl font-bold">Treino de Hoje</h2>
          </div>

          <div className="bg-gradient-to-br from-purple-900/20 to-purple-950/20 rounded-2xl p-6 border border-purple-800/30 mb-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-gray-400 text-sm mb-1">Duração estimada</p>
                <p className="text-2xl font-bold text-purple-400">~15 min</p>
              </div>
              <div className="bg-purple-600/20 rounded-full px-4 py-2 border border-purple-500/30">
                <p className="text-xs text-purple-300 font-medium">{todayWorkout.length} exercícios</p>
              </div>
            </div>

            {/* Lista de exercícios */}
            <div className="space-y-2 mb-6">
              {todayWorkout.map((exercise, index) => (
                <div key={exercise.id} className="flex items-center gap-3 bg-black/30 rounded-lg p-3 border border-purple-900/20">
                  <div className="w-8 h-8 rounded-full bg-purple-900/40 flex items-center justify-center text-sm font-bold text-purple-400 border border-purple-700/30">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-white">{exercise.name}</p>
                    <p className="text-xs text-gray-500">
                      {exercise.reps ? `${exercise.reps} repetições` : `${exercise.duration}s`}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-600" />
                </div>
              ))}
            </div>

            <button
              onClick={startWorkout}
              className="w-full bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all duration-300 shadow-[0_0_30px_rgba(168,85,247,0.5)] hover:shadow-[0_0_40px_rgba(168,85,247,0.7)] hover:scale-[1.02]"
            >
              <Play className="w-6 h-6" fill="white" />
              <span className="text-lg">Iniciar Treino</span>
            </button>
          </div>

          {/* Meta */}
          <div className="bg-gray-900/50 rounded-xl p-4 border border-gray-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Target className="w-5 h-5 text-purple-400" />
                <div>
                  <p className="text-sm font-medium text-white">Meta Mensal</p>
                  <p className="text-xs text-gray-500">Dias de treino</p>
                </div>
              </div>
              <select
                value={monthlyGoal}
                onChange={(e) => setMonthlyGoal(Number(e.target.value))}
                className="bg-purple-900/30 border border-purple-700/30 rounded-lg px-3 py-2 text-sm font-bold text-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                {[12, 15, 20, 25, daysInMonth].map(days => (
                  <option key={days} value={days}>{days} dias</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // REST VIEW (Descanso)
  if (currentView === "rest") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-black via-purple-950/20 to-black text-white font-sans flex flex-col items-center justify-center px-6">
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-purple-900/30 border-4 border-purple-500/50 mb-6 shadow-[0_0_40px_rgba(168,85,247,0.4)]">
            <Timer className="w-12 h-12 text-purple-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-300 mb-2">Descanso</h2>
          <p className="text-gray-500 text-sm">Prepare-se para o próximo</p>
        </div>

        {/* Cronômetro grande */}
        <div className="relative mb-12">
          <div className="w-64 h-64 rounded-full bg-gradient-to-br from-purple-900/40 to-purple-950/40 border-8 border-purple-600/30 flex items-center justify-center shadow-[0_0_60px_rgba(168,85,247,0.3)]">
            <div className="text-center">
              <div className="text-7xl font-bold text-purple-400 mb-2 tabular-nums">
                {timer}
              </div>
              <div className="text-sm text-gray-400 uppercase tracking-wider">segundos</div>
            </div>
          </div>
          {/* Anel de progresso */}
          <svg className="absolute inset-0 w-64 h-64 -rotate-90">
            <circle
              cx="128"
              cy="128"
              r="120"
              stroke="rgba(168,85,247,0.2)"
              strokeWidth="8"
              fill="none"
            />
            <circle
              cx="128"
              cy="128"
              r="120"
              stroke="url(#gradient)"
              strokeWidth="8"
              fill="none"
              strokeDasharray={`${2 * Math.PI * 120}`}
              strokeDashoffset={`${2 * Math.PI * 120 * (1 - timer / todayWorkout[currentExerciseIndex].rest)}`}
              className="transition-all duration-1000 ease-linear"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#7c3aed" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Próximo exercício */}
        {currentExerciseIndex < todayWorkout.length - 1 && (
          <div className="bg-gray-900/50 rounded-xl p-4 border border-purple-800/30 mb-8 w-full max-w-sm">
            <p className="text-xs text-gray-500 mb-2 uppercase tracking-wide">Próximo</p>
            <p className="text-lg font-bold text-white">{todayWorkout[currentExerciseIndex + 1].name}</p>
          </div>
        )}

        {/* Controles */}
        <div className="flex gap-4 w-full max-w-sm">
          <button
            onClick={stopWorkout}
            className="flex-1 bg-red-600/20 hover:bg-red-600/30 border border-red-600/50 text-red-400 font-semibold py-4 rounded-xl flex items-center justify-center gap-2 transition-all duration-300"
          >
            <X className="w-5 h-5" />
            Parar
          </button>
          <button
            onClick={togglePause}
            className="flex-1 bg-purple-900/30 hover:bg-purple-900/50 border border-purple-600/50 text-purple-300 font-semibold py-4 rounded-xl flex items-center justify-center gap-2 transition-all duration-300"
          >
            {isTimerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            {isTimerRunning ? "Pausar" : "Continuar"}
          </button>
          <button
            onClick={skipExercise}
            className="flex-1 bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/50 text-purple-300 font-semibold py-4 rounded-xl flex items-center justify-center gap-2 transition-all duration-300"
          >
            <SkipForward className="w-5 h-5" />
            Pular
          </button>
        </div>
      </div>
    );
  }

  // WORKOUT VIEW (Exercício)
  if (currentView === "workout" && currentExercise) {
    return (
      <div className="min-h-screen bg-black text-white font-sans flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-b from-purple-900/40 to-transparent px-6 py-6">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={stopWorkout}
              className="text-gray-400 hover:text-white transition-colors flex items-center gap-2"
            >
              <X className="w-5 h-5" />
              <span className="text-sm font-medium">Sair</span>
            </button>
            <div className="text-sm font-medium text-purple-400">
              {currentExerciseIndex + 1} / {todayWorkout.length}
            </div>
          </div>

          {/* Progress */}
          <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-purple-600 to-purple-400 transition-all duration-300 shadow-[0_0_10px_rgba(168,85,247,0.6)]"
              style={{ width: `${((currentExerciseIndex + 1) / todayWorkout.length) * 100}%` }}
            />
          </div>
        </div>

        {/* Exercise Content */}
        <div className="flex-1 px-6 py-4 flex flex-col">
          {/* Image */}
          <div className="relative rounded-2xl overflow-hidden mb-6 border-2 border-purple-800/30 shadow-[0_0_30px_rgba(168,85,247,0.2)]">
            <img 
              src={currentExercise.imageUrl} 
              alt={currentExercise.name}
              className="w-full h-56 object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent" />
            
            {/* Cronômetro sobreposto na imagem (apenas para exercícios com duração) */}
            {currentExercise.duration && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative">
                  <div className="w-32 h-32 rounded-full bg-black/60 backdrop-blur-sm border-4 border-purple-500/50 flex items-center justify-center shadow-[0_0_40px_rgba(168,85,247,0.5)]">
                    <div className="text-center">
                      <div className="text-5xl font-bold text-purple-400 tabular-nums">
                        {timer}
                      </div>
                      <div className="text-xs text-gray-400">seg</div>
                    </div>
                  </div>
                  {/* Anel de progresso */}
                  <svg className="absolute inset-0 w-32 h-32 -rotate-90">
                    <circle
                      cx="64"
                      cy="64"
                      r="58"
                      stroke="rgba(168,85,247,0.2)"
                      strokeWidth="4"
                      fill="none"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r="58"
                      stroke="#a855f7"
                      strokeWidth="4"
                      fill="none"
                      strokeDasharray={`${2 * Math.PI * 58}`}
                      strokeDashoffset={`${2 * Math.PI * 58 * (1 - timer / currentExercise.duration)}`}
                      className="transition-all duration-1000 ease-linear"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            )}
          </div>

          {/* Exercise Info */}
          <div className="flex-1">
            <h2 className="text-3xl font-bold mb-4 text-white">{currentExercise.name}</h2>
            
            <div className="flex gap-3 mb-5">
              <div className="flex-1 bg-purple-900/20 rounded-xl p-4 border border-purple-800/30">
                <p className="text-xs text-gray-400 mb-1">
                  {currentExercise.reps ? "Repetições" : "Duração"}
                </p>
                <p className="text-2xl font-bold text-purple-400">
                  {currentExercise.reps ? currentExercise.reps : `${currentExercise.duration}s`}
                </p>
              </div>
              <div className="flex-1 bg-purple-900/20 rounded-xl p-4 border border-purple-800/30">
                <p className="text-xs text-gray-400 mb-1">Descanso</p>
                <p className="text-2xl font-bold text-purple-400">{currentExercise.rest}s</p>
              </div>
            </div>

            {/* Instructions */}
            <div className="bg-gray-900/50 rounded-xl p-5 border border-gray-800 mb-5">
              <p className="text-xs text-purple-400 font-semibold mb-2 uppercase tracking-wide">Como fazer</p>
              <p className="text-sm text-gray-300 leading-relaxed">{currentExercise.instructions}</p>
            </div>
          </div>

          {/* Controles */}
          <div className="space-y-3">
            {/* Botões de controle do cronômetro (apenas para exercícios com duração) */}
            {currentExercise.duration && (
              <div className="flex gap-3">
                <button
                  onClick={togglePause}
                  className="flex-1 bg-purple-900/30 hover:bg-purple-900/50 border border-purple-600/50 text-purple-300 font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-all duration-300"
                >
                  {isTimerRunning ? (
                    <>
                      <Pause className="w-5 h-5" />
                      Pausar
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5" />
                      Continuar
                    </>
                  )}
                </button>
                <button
                  onClick={skipExercise}
                  className="flex-1 bg-gray-800/50 hover:bg-gray-800/70 border border-gray-700/50 text-gray-300 font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-all duration-300"
                >
                  <SkipForward className="w-5 h-5" />
                  Pular
                </button>
              </div>
            )}

            {/* Botão principal */}
            <button
              onClick={() => {
                setIsTimerRunning(false);
                startRestTimer();
              }}
              className="w-full bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 text-white font-bold py-5 rounded-xl flex items-center justify-center gap-3 transition-all duration-300 shadow-[0_0_30px_rgba(168,85,247,0.5)] hover:shadow-[0_0_40px_rgba(168,85,247,0.7)] hover:scale-[1.02]"
            >
              <Check className="w-6 h-6" />
              <span className="text-lg">Concluído</span>
            </button>

            {/* Botão parar treino */}
            <button
              onClick={stopWorkout}
              className="w-full bg-red-600/10 hover:bg-red-600/20 border border-red-600/30 text-red-400 font-semibold py-3 rounded-xl flex items-center justify-center gap-2 transition-all duration-300"
            >
              <X className="w-5 h-5" />
              Parar Treino
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
