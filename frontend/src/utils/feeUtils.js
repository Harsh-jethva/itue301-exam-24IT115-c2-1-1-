import { VISIT_TYPES } from './constants';

/**
 * Calculate payable consultation fee.
 * - In-person: full consultationFee
 * - Video: 80% of consultationFee, rounded to nearest rupee
 */
export function calculatePayableFee(consultationFee, visitType) {
  const baseFee = Number(consultationFee);
  if (!Number.isFinite(baseFee) || baseFee <= 0) {
    return 0;
  }

  if (visitType === VISIT_TYPES.VIDEO) {
    return Math.round(baseFee * 0.8);
  }

  return Math.round(baseFee);
}
