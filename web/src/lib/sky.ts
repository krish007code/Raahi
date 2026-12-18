/**
 * Maps a pass condition band to a CloudShader sky palette.
 * Default (null) = crisp icy winter blue shown before any advisory loads.
 * As conditions worsen the sky shifts to match the band.
 */
import type { PassBand } from "./pass";

export type SkyPalette = {
  skyTopColor: string;
  skyBottomColor: string;
  cloudColor: string;
  count: number;
  speed: number;
};

export function skyForPassBand(band: PassBand | null): SkyPalette {
  switch (band) {
    case "chains":
      return { skyTopColor: "#3d5a78", skyBottomColor: "#b8c8d8", cloudColor: "#e8eef4", count: 5, speed: 0.6 };
    case "hold":
      return { skyTopColor: "#4a5260", skyBottomColor: "#c4c8cc", cloudColor: "#e4e8ec", count: 4, speed: 0.8 };
    case "closed":
      return { skyTopColor: "#6a6e74", skyBottomColor: "#d4d6d8", cloudColor: "#eceef0", count: 3, speed: 1.2 };
    default:
      // "go" or null — crisp icy alpine blue
      return { skyTopColor: "#1a4f8a", skyBottomColor: "#a8cfe8", cloudColor: "#f0f6ff", count: 5, speed: 0.4 };
  }
}
