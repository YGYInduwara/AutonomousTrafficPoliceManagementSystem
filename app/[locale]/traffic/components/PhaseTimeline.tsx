"use client";

interface Phase {
  phaseId: string;
  name: string;
  duration: number;
  greenDirections: { direction: string; movements: string[] }[];
}

interface PhaseTimelineProps {
  phases: Phase[];
  currentPhaseIndex: number;
  timeInCurrentPhase?: number;
  className?: string;
}

export function PhaseTimeline({
  phases,
  currentPhaseIndex,
  timeInCurrentPhase = 0,
  className = ""
}: PhaseTimelineProps) {
  const totalDuration = phases.reduce((sum, p) => sum + p.duration, 0);
  const progressPercent = Math.min(100, (timeInCurrentPhase / (phases[currentPhaseIndex]?.duration || 1)) * 100);

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {phases.map((phase, idx) => (
          <div
            key={phase.phaseId}
            className={`flex-shrink-0 p-3 rounded-lg transition-all ${
              idx === currentPhaseIndex
                ? "bg-[#0ea5e9] text-white shadow-lg shadow-[#0ea5e9]/50"
                : idx < currentPhaseIndex
                ? "bg-[#1a3a5c] text-[#94a3b8]"
                : "bg-[#1a3a5c] text-[#94a3b8]"
            }`}
          >
            <p className="font-semibold text-sm">{phase.name}</p>
            <p className="text-xs">{phase.duration}s</p>
            <div className="flex gap-1 mt-1">
              {phase.greenDirections.map((dir) => (
                <span key={dir.direction} className="text-xs bg-green-600 px-2 py-0.5 rounded">
                  {dir.direction}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Progress Bar for Current Phase */}
      {phases[currentPhaseIndex] && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-[#94a3b8]">
            <span>{phases[currentPhaseIndex].name}</span>
            <span>{Math.round(timeInCurrentPhase)}s / {phases[currentPhaseIndex].duration}s</span>
          </div>
          <div className="w-full bg-[#1a3a5c] rounded-full h-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-[#0ea5e9] to-[#06b6d4] h-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Cycle Time */}
      <div className="text-center text-[#94a3b8] text-xs">
        Cycle Time: <span className="text-[#f0f4f8] font-semibold">{totalDuration}s</span>
      </div>
    </div>
  );
}
