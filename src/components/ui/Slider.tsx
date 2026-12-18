import React from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  formatValue?: (v: number) => string;
  onChange: (value: number) => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  disabled?: boolean;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  formatValue,
  onChange,
  onDragStart,
  onDragEnd,
  disabled = false,
}) => {
  const pct = max === min ? 0 : Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const display = formatValue ? formatValue(value) : String(Math.round(value * 100) / 100);
  const canReset = defaultValue !== undefined && Math.abs(value - defaultValue) > (step || 0.01) * 0.5;

  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[var(--text-secondary)]">{label}</span>
        <button
          type="button"
          onClick={() => {
            if (canReset && defaultValue !== undefined) {
              onDragStart?.();
              onChange(defaultValue);
              onDragEnd?.();
            }
          }}
          title={canReset ? 'Click to reset to default' : undefined}
          className={`font-mono text-[11px] tabular-nums transition-colors ${
            canReset
              ? 'text-[var(--accent-text)] hover:underline cursor-pointer'
              : 'text-[var(--text-muted)] cursor-default'
          }`}
        >
          {display}
        </button>
      </div>
      <input
        type="range"
        className="edtr-range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{
          background: `linear-gradient(to right, var(--accent) 0%, var(--accent) ${pct}%, var(--bg-surface-hover) ${pct}%, var(--bg-surface-hover) 100%)`,
        }}
        onPointerDown={onDragStart}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onDoubleClick={() => {
          if (defaultValue !== undefined) {
            onDragStart?.();
            onChange(defaultValue);
            onDragEnd?.();
          }
        }}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  );
};
