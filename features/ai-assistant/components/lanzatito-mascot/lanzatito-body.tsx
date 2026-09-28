/**
 * LanzatitoBody — Static SVG Rocket Body
 *
 * sleeping: tiny flickering flame
 * error:    jagged red flame
 * ready:    large celebratory flame
 * default:  normal flame (thinking / searching)
 */

import { MASCOT_STROKE_COLOR } from '@/features/ai-assistant/constants/ai-assistant.constants';
import type { LanzatitoBodyProps } from '@/features/ai-assistant/types/ai-assistant.types';

export function LanzatitoBody({ state }: LanzatitoBodyProps) {
  return (
    <>
      <path d="M30,84 L14,106 L30,106 Z" fill="none" stroke={MASCOT_STROKE_COLOR} strokeWidth="2" strokeLinejoin="round" />
      <path d="M70,84 L86,106 L70,106 Z" fill="none" stroke={MASCOT_STROKE_COLOR} strokeWidth="2" strokeLinejoin="round" />

      {state === 'sleeping' ? (
        <path d="M47,116 Q50,120 53,116 Z" fill="#fb923c" opacity="0.5" />
      ) : state === 'error' ? (
        <path d="M41,116 L47,128 L50,118 L53,128 L59,116 Z" fill="#ef4444" />
      ) : state === 'ready' ? (
        <path d="M39,116 Q46,134 50,126 Q54,134 61,116 Z" fill="#fb923c" />
      ) : (
        <path d="M43,116 Q48,128 50,122 Q52,128 57,116 Z" fill="#fb923c" />
      )}

      <path
        d="M50,18 C64,40 70,62 70,84 L70,106 Q70,116 60,116 L40,116 Q30,116 30,106 L30,84 C30,62 36,40 50,18 Z"
        fill="white"
        stroke={MASCOT_STROKE_COLOR}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </>
  );
}
