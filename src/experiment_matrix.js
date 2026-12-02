/**
 * Multi-Method Experimentation Matrix
 * Categorizes videos across 4 experimental vectors to scientifically measure "What Sticks":
 * 1. Archetype Concept (Tribal Royale vs Survival Gauntlet vs ASMR Shredder vs Precision Maze)
 * 2. Hook & Narrative Framing (Stakes Challenge vs Tribal Vote vs Hypnotic ASMR vs Impossible Odds)
 * 3. Audio Aesthetic (ASMR Pentatonic Chime vs Heavy Physics Bass vs Suspense Riser)
 * 4. Pacing & Duration (30s Rapid vs 48s Suspense Journey)
 */

export const EXPERIMENTAL_METHODS = {
  archetypes: {
    stair_tumbler_doom: {
      category: 'SURVIVAL_GAUNTLET',
      hypothesis: 'High mass physics + cascading steps creates extreme tension and watch-through rate.',
      targetMetric: 'Retention / Completion Rate'
    },
    country_flag_royale: {
      category: 'TRIBAL_ROYALE',
      hypothesis: 'National identity triggers fierce rooting interest and explosive comment volume.',
      targetMetric: 'Comment Velocity & Shareability'
    },
    industrial_shredder_asmr: {
      category: 'DESTRUCTION_ASMR',
      hypothesis: 'Hypnotic voxel crunching captures instant 3-second hook and repeat looping.',
      targetMetric: 'Initial Swiped-Away Rate & Repeat Loops'
    },
    zero_g_containment_ring: {
      category: 'PRECISION_MAZE',
      hypothesis: 'Shrinking boundaries and near-miss physics generate suspense.',
      targetMetric: 'Average View Percentage'
    }
  },

  hooks: {
    STAKES_CHALLENGE: {
      pattern: /can .* survive/i,
      label: 'Stakes / Survival Challenge'
    },
    TRIBAL_VOTE: {
      pattern: /countries|country|who wins|enter/i,
      label: 'Tribal Identity & Ballot'
    },
    HYPNOTIC_ASMR: {
      pattern: /asmr|shredder|crushing|satisfying/i,
      label: 'Oddly Satisfying ASMR'
    },
    IMPOSSIBLE_ODDS: {
      pattern: /impossible|0\.1%|gauntlet|doom/i,
      label: 'Impossible Odds'
    }
  },

  audio: {
    ASMR_PENTATONIC: {
      label: 'ASMR Pentatonic Chime',
      description: 'Warm kalimba and marimba tuned to C-Major Pentatonic'
    },
    HEAVY_BASS: {
      label: 'Heavy Physics Bass',
      description: 'Sub-bass risers and resonant physical thuds'
    }
  }
};

/**
 * Classifies a video into its experimental cohorts based on its archetype, title, and config
 */
export function classifyVideo(video) {
  const archetypeInfo = EXPERIMENTAL_METHODS.archetypes[video.archetype] || {
    category: 'EXPERIMENTAL_OTHER',
    targetMetric: 'General'
  };

  let detectedHook = 'OTHER';
  for (const [key, hook] of Object.entries(EXPERIMENTAL_METHODS.hooks)) {
    if (hook.pattern.test(video.title || '')) {
      detectedHook = key;
      break;
    }
  }

  const durationCategory = (video.durationSec || 48) <= 35 ? '30S_RAPID' : '48S_JOURNEY';

  return {
    archetypeCategory: archetypeInfo.category,
    hookCategory: detectedHook,
    durationCategory
  };
}

/**
 * Analyzes video performance telemetry across cohorts to identify what sticks
 */
export function analyzeWhatSticks(videosTelemetry) {
  const cohortStats = {
    byArchetype: {},
    byHook: {},
    byDuration: {}
  };

  const initStats = () => ({ views: 0, likes: 0, comments: 0, count: 0, totalVelocity: 0 });

  videosTelemetry.forEach(v => {
    const classification = classifyVideo(v);

    // 1. Archetype Cohort
    const archCat = classification.archetypeCategory;
    if (!cohortStats.byArchetype[archCat]) cohortStats.byArchetype[archCat] = initStats();
    cohortStats.byArchetype[archCat].views += v.views;
    cohortStats.byArchetype[archCat].likes += v.likes;
    cohortStats.byArchetype[archCat].comments += v.comments;
    cohortStats.byArchetype[archCat].totalVelocity += v.velocity;
    cohortStats.byArchetype[archCat].count += 1;

    // 2. Hook Cohort
    const hookCat = classification.hookCategory;
    if (!cohortStats.byHook[hookCat]) cohortStats.byHook[hookCat] = initStats();
    cohortStats.byHook[hookCat].views += v.views;
    cohortStats.byHook[hookCat].likes += v.likes;
    cohortStats.byHook[hookCat].comments += v.comments;
    cohortStats.byHook[hookCat].totalVelocity += v.velocity;
    cohortStats.byHook[hookCat].count += 1;

    // 3. Duration Cohort
    const durCat = classification.durationCategory;
    if (!cohortStats.byDuration[durCat]) cohortStats.byDuration[durCat] = initStats();
    cohortStats.byDuration[durCat].views += v.views;
    cohortStats.byDuration[durCat].likes += v.likes;
    cohortStats.byDuration[durCat].comments += v.comments;
    cohortStats.byDuration[durCat].totalVelocity += v.velocity;
    cohortStats.byDuration[durCat].count += 1;
  });

  // Calculate engagement score & average velocity per cohort
  const rankCohort = (cohortObj) => {
    return Object.entries(cohortObj).map(([name, data]) => {
      const avgVelocity = data.count > 0 ? (data.totalVelocity / data.count) : 0;
      const likeRate = data.views > 0 ? ((data.likes / data.views) * 100) : 0;
      const commentRate = data.views > 0 ? ((data.comments / data.views) * 100) : 0;
      const engagementScore = data.views + (data.likes * 12) + (data.comments * 25);

      return {
        cohort: name,
        videosTested: data.count,
        totalViews: data.views,
        avgVelocity: Math.round(avgVelocity * 10) / 10,
        likeRate: Math.round(likeRate * 100) / 100,
        commentRate: Math.round(commentRate * 100) / 100,
        engagementScore: Math.round(engagementScore)
      };
    }).sort((a, b) => b.engagementScore - a.engagementScore);
  };

  return {
    archetypeRanking: rankCohort(cohortStats.byArchetype),
    hookRanking: rankCohort(cohortStats.byHook),
    durationRanking: rankCohort(cohortStats.byDuration)
  };
}

/**
 * YouTube Shorts View Jail Diagnostic Classifier
 * Classifies videos into 1K Seed Jail, 10K Niche Jail, 30K Pacing Jail, or Escaped
 */
export function diagnoseViewJail(video) {
  const views = video.views || 0;
  const hoursAgo = video.hoursAgo || 24;
  const avd = video.avd;

  // 1. Hook Failure: Audience swiping within the first 0-4s
  if ((avd !== null && avd !== undefined && avd < 4.0) || (video.vvsa && video.vvsa < 60) || (views < 200 && hoursAgo >= 12)) {
    return {
      tier: 'HOOK_FAILURE',
      badge: '🚨 HOOK FAILURE (AVD < 4.0s)',
      diagnosis: 'Severe swipe-away in the 0.0s-4.0s window. Viewers swipe before hook establishes curiosity.',
      escapeRoute: 'Mutate frame0Velocity (-22.0), hookCardColor, and cameraPunchIn (2.2x).'
    };
  }

  // 2. Mid-Game Drop-Off: Audience stays past the hook, but drops off between 8s and 18s
  if (avd !== null && avd !== undefined && avd >= 8.0 && avd <= 18.0) {
    return {
      tier: 'MID_GAME_DROPOFF',
      badge: '⚠️ MID-GAME DROP-OFF (AVD 8s–18s)',
      diagnosis: 'Initial hook succeeded, but viewer engagement stalled mid-simulation before the climax.',
      escapeRoute: 'Mutate overdriveTwistTime (10s vs 14s), obstacleDensity (1.4x), and contenderCount.'
    };
  }

  if (views < 150 && hoursAgo >= 6) {
    return {
      tier: 'AI_SLOP_FILTER',
      badge: '🚫 SLOP FILTER (<150)',
      diagnosis: 'Low-trust/mass-produced signal. Zero organic click-through in initial seed.',
      escapeRoute: 'Inject distinct visual personality, human creative curation, and unique colorway.'
    };
  }
  if (views <= 1500) {
    return {
      tier: '1K_SEED_JAIL',
      badge: '🔒 1K SEED JAIL (300-1.5K)',
      diagnosis: 'Seed audience swipe-away. Frame 0 lacks instant velocity or screen is visually static.',
      escapeRoute: 'Boost initial physics velocity x1.6; enforce instant high-velocity motion at frame 0.'
    };
  }
  if (views <= 12000) {
    return {
      tier: '10K_NICHE_JAIL',
      badge: '🔒 10K NICHE JAIL (1.5K-12K)',
      diagnosis: 'Niche ceiling hit. Hook requires pre-existing insider interest; casual viewers swipe away.',
      escapeRoute: 'Reframe hook with Universal Curiosity / High Stakes ("Can Anything Survive?", "Only 1% Can...").'
    };
  }
  if (views <= 45000) {
    return {
      tier: '30K_PACING_JAIL',
      badge: '🔒 30K MAX SECURITY (12K-45K)',
      diagnosis: 'Micro-pacing leak or dragging outro celebration (viewers swipe before final frame).',
      escapeRoute: 'Snap cut ending (0.4s climax post-frames), tighten duration to 28-36s, enable seamless loop.'
    };
  }
  return {
    tier: 'ESCAPED_VIRAL',
    badge: '🚀 ESCAPED (>45K+)',
    diagnosis: 'Algorithmic breakthrough. Broad audience velocity unlocked.',
    escapeRoute: 'Breed immediate generation variations of this exact archetype and hook structure.'
  };
}
