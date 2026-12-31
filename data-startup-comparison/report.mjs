// Bin i holds startup times rounded up to i * 50 ms. Reconstruct only bin
// numbers in the worker, never individual view records.
function distribution({ version, counts, missing }) {
  if (!Array.isArray(counts) || counts.length !== 12001 ||
      !counts.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 100_000)) {
    throw new Error("Invalid startup histogram");
  }
  const views = counts.reduce((a, b) => a + b, 0);
  if (views < 100 || views > 100_000) throw new Error("Unexpected group size");

  const bins = new Uint16Array(views);
  let offset = 0;
  counts.forEach((count, i) => {
    bins.fill(i, offset, offset + count);
    offset += count;
  });
  const rank = Math.ceil(views * 95 / 100);
  const summary = { version, views, missing, p95Ms: bins[rank - 1] * 50 };
  const draws = new Uint32Array(counts.length);

  function resample(random) {
    draws.fill(0);
    for (let i = 0; i < views; i++) {
      const bin = bins[Math.floor(random() * views)];
      draws[bin]++;
    }
    let seen = 0;
    for (let i = 0; i < draws.length; i++) {
      seen += draws[i];
      if (seen >= rank) return i * 50;
    }
    throw new Error("Incomplete resample");
  }
  return { summary, resample };
}

export function compare({ player, groups }) {
  if (!Array.isArray(groups) || groups.length !== 2 || groups[0].version === groups[1].version) {
    throw new Error("Expected two distinct versions");
  }
  const [before, after] = groups.map(distribution);
  // Fixed xorshift32 seed makes repeating an interrupted calculation reproducible.
  let seed = 42;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 2 ** 32;
  }

  const changes = [];
  for (let i = 0; i < 1000; i++) {
    changes.push(after.resample(random) - before.resample(random));
  }
  changes.sort((a, b) => a - b);
  return {
    player,
    before: before.summary,
    after: after.summary,
    changeMs: after.summary.p95Ms - before.summary.p95Ms,
    // Nearest-rank 2.5th and 97.5th percentiles of the simulated differences.
    resampledRangeMs: [changes[24], changes[974]],
  };
}
