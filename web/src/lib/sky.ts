/**
 * Maps a pass condition band to a CloudShader sky palette.
 *
 * Default (no band yet) is a crisp winter mountain sky — icy blue with
 * bright white clouds. As conditions worsen the sky shifts to match:
 * Go → clear alpine blue, Chains → overcast steel, Hold → snow-grey,
 * Closed → whiteout blizzard.
 */
import type { PassBand } from "./pass";

export type SkyPalette = {
  skyTopColor: string;
  skyBottomColor: string;
  cloudColor: string;
  count: number;
  speed: number;
};

/** Default: crisp icy winter mountain sky shown before any advisory loads. */
const ICE: SkyPalette = {
  skyTopColor: "#1a4f8a",
  skyBottomColor: "#a8cfe8",
  cloudColor: "#f0f6ff",
  count: 5,
  speed: 0.4,
};

export function skyForPassBand(band: PassBand | null): SkyPalette {
  if (band == null) return ICE;

  switch (band) {
    case "go":
      // Clear alpine blue — good crossing conditions
      return {
        skyTopColor: "#1a4f8a",
        skyBottomColor: "#a8cfe8",
        cloudColor: "#f0f6ff",
        count: 5,
        speed: 0.4,
      };

    case "chains":
      // Steel-blue overcast — caution, clouds building
      return {
        skyTopColor: "#3d5a78",
        skyBottomColor: "#b8c8d8",
        cloudColor: "#e8eef4",
        count: 5,
        speed: 0.6,
      };

    case "hold":
      // Snow-grey — heavy cloud, snowfall beginning
      return {
        skyTopColor: "#4a5260",
        skyBottomColor: "#c4c8cc",
        cloudColor: "#e4e8ec",
        count: 4,
        speed: 0.8,
      };

    case "closed":
      // Whiteout — near-blizzard, sky merges with snow
      return {
        skyTopColor: "#6a6e74",
        skyBottomColor: "#d4d6d8",
        cloudColor: "#eceef0",
        count: 3,
        speed: 1.2,
      };
  }
}
