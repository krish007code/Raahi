// Raahi — known high-altitude mountain pass database.
// Source: government records, BRO reports, geographic databases (Dec 2024).
// Fuzzy matching uses Levenshtein distance — no external dependency.

export type PassRoute = {
  /** Official government-recorded name. */
  name: string;
  /** All alternate spellings accepted for fuzzy matching. */
  aliases: string[];
  state: string;
  highway: string;
  lat: number;
  lon: number;
  /** Elevation in metres. */
  elevationM: number;
  /** Human-readable open season. */
  openSeason: string;
  /** Agency responsible for snow clearance. */
  agency: string;
};

export const KNOWN_ROUTES: PassRoute[] = [
  {
    name: "Zojila",
    aliases: ["Zoji La", "Zojila Pass", "Zoji Pass", "Zojla", "Zohila", "Zohilla"],
    state: "Ladakh / J&K",
    highway: "NH-1 (Srinagar–Leh Highway)",
    lat: 34.27889,
    lon: 75.47194,
    elevationM: 3528,
    openSeason: "Closed most of winter; BRO winter operations occasional",
    agency: "BRO (Projects Beacon & Vijayak)",
  },
  {
    name: "Rohtang Pass",
    aliases: ["Rohtang", "Rohtang Jot", "Rohtang La", "Rohtan Pass", "Rotang Pass"],
    state: "Himachal Pradesh",
    highway: "NH-3 (Manali–Leh Highway)",
    lat: 32.37100,
    lon: 77.24627,
    elevationM: 3978,
    openSeason: "Late spring to autumn (approx. May–November)",
    agency: "BRO (Project Deepak)",
  },
  {
    name: "Baralacha La",
    aliases: ["Bara-lacha La", "Baralacha Pass", "Barlacha La", "Baralacha", "Bara Lacha"],
    state: "Himachal Pradesh / Ladakh",
    highway: "NH-3 (Manali–Leh Highway)",
    lat: 32.75858,
    lon: 77.42020,
    elevationM: 4890,
    openSeason: "Mid-May to mid-October",
    agency: "BRO (Projects Deepak & Himank)",
  },
  {
    name: "Khardung La",
    aliases: ["Khardungla", "Khardung Pass", "Khardong La", "Kardung La", "Khardungla Pass"],
    state: "Ladakh",
    highway: "Leh–Nubra Valley Strategic Road",
    lat: 34.27833,
    lon: 77.60417,
    elevationM: 5359,
    openSeason: "Year-round with temporary restrictions during heavy snowfall",
    agency: "BRO",
  },
  {
    name: "Tanglang La",
    aliases: ["Taglang La", "Tanglang Pass", "Taglong La", "Tanglang"],
    state: "Ladakh",
    highway: "NH-3 (Leh–Manali Highway)",
    lat: 33.50778,
    lon: 77.77000,
    elevationM: 5328,
    openSeason: "Summer to autumn (vulnerable to winter closures)",
    agency: "BRO",
  },
  {
    name: "Sach Pass",
    aliases: ["Sachche Jot", "Sach Jot", "Saach Pass", "Sach Pass Chamba"],
    state: "Himachal Pradesh",
    highway: "Tissa–Bairagarh–Killar Road",
    lat: 33.00600,
    lon: 76.24000,
    elevationM: 4414,
    openSeason: "July to late November",
    agency: "PWD (Pangi & Churah divisions)",
  },
  {
    name: "Umling La",
    aliases: ["Umlingla", "Umlung La", "Umling Pass"],
    state: "Ladakh",
    highway: "Chisumle–Demchok Road",
    lat: 32.69310,
    lon: 79.27150,
    elevationM: 5799,
    openSeason: "Closed in winter; reopens after early-summer BRO clearance",
    agency: "BRO",
  },
  {
    name: "Nathu La",
    aliases: ["Nathula", "Nathu-La Pass", "Nathu-la", "Nathula Pass"],
    state: "Sikkim",
    highway: "NH-310 (Gangtok–Nathu La)",
    lat: 27.38681,
    lon: 88.83095,
    elevationM: 4310,
    openSeason: "Permit-controlled; warmer months (temporary closures in snowfall)",
    agency: "BRO",
  },
  {
    name: "Sela Pass",
    aliases: ["Se La", "Sela La", "Sela Pass Arunachal", "Sela"],
    state: "Arunachal Pradesh",
    highway: "NH-13 (Balipara–Charduar–Tawang Road)",
    lat: 27.50481,
    lon: 92.10470,
    elevationM: 4170,
    openSeason: "Year-round; temporary closures during heavy snowfall or landslides",
    agency: "BRO (Project Vartak)",
  },
];

// ---------------------------------------------------------------------------
// Fuzzy matching
// ---------------------------------------------------------------------------

/** Levenshtein distance between two lowercase strings. */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

export type MatchResult = {
  route: PassRoute;
  /** 0 = exact, higher = further away. */
  score: number;
  /** true if the input directly matched an alias. */
  aliasMatch: boolean;
};

/**
 * Match a user-typed string against the known pass database.
 * Returns up to `maxResults` candidates sorted by score (best first).
 *
 * Score breakdown:
 *   0        exact name match
 *   1–3      very close (typo tolerance)
 *   4–6      plausible (soft suggestion)
 *   > 6      unlikely match — not returned
 */
export function matchRoute(
  input: string,
  maxResults = 5
): MatchResult[] {
  const q = input.trim().toLowerCase();
  if (q.length < 2) return [];

  const results: MatchResult[] = [];

  for (const route of KNOWN_ROUTES) {
    const candidates = [route.name, ...route.aliases].map((s) =>
      s.toLowerCase()
    );

    let best = Infinity;
    let aliasMatch = false;

    for (const candidate of candidates) {
      // Exact substring — treat as very close match
      if (candidate.includes(q) || q.includes(candidate)) {
        const score = Math.abs(candidate.length - q.length);
        if (score < best) {
          best = score;
          aliasMatch = candidate !== route.name.toLowerCase();
        }
        continue;
      }
      const dist = levenshtein(q, candidate);
      if (dist < best) {
        best = dist;
        aliasMatch = candidate !== route.name.toLowerCase();
      }
    }

    if (best <= 6) {
      results.push({ route, score: best, aliasMatch });
    }
  }

  return results
    .sort((a, b) => a.score - b.score)
    .slice(0, maxResults);
}

/**
 * Confidence classification for a match result.
 *   "exact"      — user typed the route name correctly
 *   "suggestion" — close match, show "Did you mean X?"
 *   "warning"    — weak match, show soft-lock warning
 *   "none"       — no match at all
 */
export function matchConfidence(
  results: MatchResult[]
): "exact" | "suggestion" | "warning" | "none" {
  if (results.length === 0) return "none";
  const best = results[0].score;
  if (best <= 1) return "exact";
  if (best <= 4) return "suggestion";
  return "warning";
}
