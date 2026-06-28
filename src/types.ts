/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PostureMetrics {
  slouchScore: number;     // 0 to 100 (Forward slump / downward drop)
  tiltScore: number;       // 0 to 100 (Side-to-side shoulder or head tilt)
  neckSlumpScore: number;  // 0 to 100 (Forward neck protrusion)
  overallDeviation: number; // 0 to 100 (Combined calculated deviation)
  isSideMonitorActive?: boolean; // True if head turned to side monitor without slumping
}

export interface CalibrationData {
  isValid: boolean;
  shoulderY: number;            // Average Y coordinate of shoulders (0-1)
  noseY: number;                // Nose Y coordinate (0-1)
  shoulderDistance: number;      // Width between left and right shoulders (0-1)
  headToShoulderDist: number;   // Vertical distance from nose to shoulder line
  earToNoseRatio?: number;      // Ratio to help detect forward head tilt
}

export interface PostureSettings {
  slouchThreshold: number;      // Threshold ratio deviation (default: 20%)
  tiltThreshold: number;        // Threshold shoulder angle deviation (default: 15%)
  neckSlumpThreshold: number;   // Threshold head-to-shoulder ratio (default: 20%)
  sensitivity: number;          // 1 to 5 slider (multiplies deviation)
  audioAlertsEnabled: boolean;  // Audio alert toggle
  audioVolume: number;          // Audio volume (0-100)
  friendlyMessage: string;
  firmMessage: string;
  commandingMessage: string;
  muteNeckAlertsWhileTyping?: boolean;
}

export type AppMode = 'dashboard' | 'zen';

export enum PostureSeverity {
  GOOD = 'good',         // 0 - 15%
  AMBER = 'amber',       // 15 - 50%
  FIRM = 'firm',         // 50 - 80% (Darker amber to orange-red transition)
  RED = 'red',           // 80 - 100% (Severe commanding alert)
}

export interface Landmark2D {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}
