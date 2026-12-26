import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { type Hsv, toHex } from '../lib/color';

interface Props {
  value: Hsv;
  onChange: (value: Hsv) => void;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-0.05, 0],
  ArrowRight: [0.05, 0],
  ArrowUp: [0, 0.05],
  ArrowDown: [0, -0.05],
};

/** Any color without the system picker: a plane of the shades of one hue, and a bar for the hue. */
export function ColorField({ value, onChange }: Props) {
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onChange({ ...value, s: clamp((e.clientX - box.left) / box.width), v: clamp(1 - (e.clientY - box.top) / box.height) });
  };
  const step = (e: KeyboardEvent) => {
    const move = STEPS[e.key];
    if (!move) return;
    e.preventDefault();
    onChange({ ...value, s: clamp(value.s + move[0]), v: clamp(value.v + move[1]) });
  };
  const saturation = Math.round(value.s * 100);

  return (
    <div className="color" style={{ '--hue': value.h, '--picked': toHex(value) } as CSSProperties}>
      <div
        className="color__plane"
        role="slider"
        tabIndex={0}
        aria-label="Nuance"
        aria-valuenow={saturation}
        aria-valuetext={`Saturation ${saturation} %, luminosité ${Math.round(value.v * 100)} %`}
        onPointerDown={(e) => {
          // Captured: the finger can leave the plane without letting go of the shade.
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e);
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && pick(e)}
        onKeyDown={step}
      >
        <span className="color__thumb" style={{ left: `${value.s * 100}%`, top: `${(1 - value.v) * 100}%` }} />
      </div>
      <input
        type="range"
        className="color__hue"
        aria-label="Teinte"
        min={0}
        max={360}
        value={Math.round(value.h)}
        onChange={(e) => onChange({ ...value, h: Number(e.target.value) })}
      />
    </div>
  );
}
