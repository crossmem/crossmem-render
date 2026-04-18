/**
 * Spring-mass-damper physics for smooth zoom transitions.
 * Inspired by Cap.so's zoom.rs spring physics.
 *
 * Parameters tuned for Screen Studio-quality smooth zoom:
 * - stiffness: how snappy the spring is (higher = faster)
 * - damping: how quickly oscillation dies (higher = less bounce)
 * - mass: inertia (higher = slower response)
 */
export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

export const SMOOTH_ZOOM: SpringConfig = {
  stiffness: 120,
  damping: 20,
  mass: 1,
};

export const SNAPPY_ZOOM: SpringConfig = {
  stiffness: 200,
  damping: 26,
  mass: 1,
};

/**
 * Compute spring value at time t (0..1 progress).
 * Returns a value that starts at 0 and settles to 1.
 */
export function springValue(
  progress: number,
  config: SpringConfig = SMOOTH_ZOOM
): number {
  const { stiffness, damping, mass } = config;
  const omega = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));

  if (zeta < 1) {
    // Underdamped — slight overshoot then settle
    const omegaD = omega * Math.sqrt(1 - zeta * zeta);
    const t = progress * 4; // scale time for visible motion
    return (
      1 -
      Math.exp(-zeta * omega * t) *
        (Math.cos(omegaD * t) +
          ((zeta * omega) / omegaD) * Math.sin(omegaD * t))
    );
  } else {
    // Critically/overdamped — no overshoot
    const t = progress * 4;
    return 1 - (1 + omega * t) * Math.exp(-omega * t);
  }
}

/**
 * Interpolate between two values using spring physics.
 */
export function springInterpolate(
  from: number,
  to: number,
  progress: number,
  config?: SpringConfig
): number {
  const s = springValue(Math.max(0, Math.min(1, progress)), config);
  return from + (to - from) * s;
}
