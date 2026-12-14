export const APP_VERSION = '1.0.0';

function parseSemver(value) {
  const match = String(value ?? '').trim().match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? '',
  };
}

export function compareSemver(a, b) {
  const left = parseSemver(a);
  const right = parseSemver(b);
  if (!left || !right) return 0;
  if (left.major !== right.major) return left.major > right.major ? 1 : -1;
  if (left.minor !== right.minor) return left.minor > right.minor ? 1 : -1;
  if (left.patch !== right.patch) return left.patch > right.patch ? 1 : -1;
  if (left.prerelease === right.prerelease) return 0;
  if (!left.prerelease) return 1;
  if (!right.prerelease) return -1;
  return left.prerelease > right.prerelease ? 1 : -1;
}

export function evaluateReleaseUpdate(currentVersion, release) {
  if (!release?.version) {
    return { updateAvailable: false, updateRequired: false, release: null };
  }
  const updateAvailable = compareSemver(release.version, currentVersion) > 0;
  const belowMinimum = Boolean(release.minimum_version)
    && compareSemver(currentVersion, release.minimum_version) < 0;
  const updateRequired = updateAvailable && (Boolean(release.force_update) || belowMinimum);
  return {
    updateAvailable,
    updateRequired,
    release,
  };
}
