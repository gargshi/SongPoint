import { RELEASE_HIGHLIGHTS } from '../data/changelog';

export interface GitHubReleaseUpdateInfo {
  tagName: string;
  releaseName: string;
  publishedAt: string | null;
  releasePageUrl: string;
  apkDownloadUrl: string | null;
  apkAssetName: string | null;
  apkSizeBytes: number | null;
  sha256: string | null;
  body: string;
}

export type UpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'update-available'
  | 'up-to-date'
  | 'offline'
  | 'unconfigured'
  | 'no-releases'
  | 'error';

export interface UpdateCheckResult {
  status: Exclude<UpdateCheckStatus, 'idle' | 'checking'>;
  currentTag: string;
  releasesRepo: string | null;
  checkedAt: number;
  release?: GitHubReleaseUpdateInfo;
  errorMessage?: string;
}

const DISMISSED_UPDATE_TAG_KEY = 'songpoint_dismissed_update_tag';
const REPO_SLUG_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function getConfiguredReleasesRepo(): string | null {
  const raw = (import.meta.env.VITE_RELEASES_REPO ?? '')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '');
  if (!raw || !REPO_SLUG_REGEX.test(raw)) return null;
  return raw;
}

export function getCurrentAppReleaseTag(): string {
  const envTag = (import.meta.env.VITE_APP_RELEASE_TAG ?? '').trim();
  if (envTag) {
    return envTag.startsWith('v') || envTag.startsWith('V') ? envTag : `v${envTag}`;
  }
  return `v${RELEASE_HIGHLIGHTS[0]?.version ?? '1.0.0'}`;
}

export function getCurrentBuildNumber(): string | null {
  const raw = (import.meta.env.VITE_APP_BUILD_NUMBER ?? '').trim();
  return raw || null;
}

export function normalizeVersionTag(tag: string): string {
  return tag.trim().replace(/^[vV]/, '').toLowerCase();
}

export function parseVersionSegments(tag: string): number[] {
  const cleaned = tag.trim().replace(/^[vV]/, '').split(/[-+]/)[0] ?? '';
  if (!cleaned) return [0];
  const parts = cleaned.split('.').map((seg) => {
    const num = Number.parseInt(seg.replace(/[^\d]/g, ''), 10);
    return Number.isFinite(num) ? num : 0;
  });
  return parts.length > 0 ? parts : [0];
}

export function compareVersionTags(candidateTag: string, currentTag: string): number {
  const normCandidate = normalizeVersionTag(candidateTag);
  const normCurrent = normalizeVersionTag(currentTag);
  if (normCandidate === normCurrent) return 0;

  const a = parseVersionSegments(candidateTag);
  const b = parseVersionSegments(currentTag);
  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function sanitizeGitHubUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'github.com' ||
      host.endsWith('.github.com') ||
      host === 'objects.githubusercontent.com' ||
      host.endsWith('.githubusercontent.com')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractSha256(body: string): string | null {
  const m = body.match(/SHA-256[:\s*`]+([a-f0-9]{64})/i);
  return m?.[1]?.toLowerCase() ?? null;
}

export function getDismissedUpdateTag(): string | null {
  try {
    return window.localStorage.getItem(DISMISSED_UPDATE_TAG_KEY);
  } catch {
    return null;
  }
}

export function setDismissedUpdateTag(tag: string | null): void {
  try {
    if (tag) {
      window.localStorage.setItem(DISMISSED_UPDATE_TAG_KEY, normalizeVersionTag(tag));
    } else {
      window.localStorage.removeItem(DISMISSED_UPDATE_TAG_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function isUpdateTagDismissed(tag: string): boolean {
  const dismissed = getDismissedUpdateTag();
  if (!dismissed) return false;
  return normalizeVersionTag(dismissed) === normalizeVersionTag(tag);
}

interface GitHubReleaseAssetPayload {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GitHubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  assets?: GitHubReleaseAssetPayload[];
}

export async function checkForGitHubAppUpdate(): Promise<UpdateCheckResult> {
  const currentTag = getCurrentAppReleaseTag();
  const releasesRepo = getConfiguredReleasesRepo();
  const checkedAt = Date.now();

  if (!releasesRepo) {
    return {
      status: 'unconfigured',
      currentTag,
      releasesRepo: null,
      checkedAt,
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      currentTag,
      releasesRepo,
      checkedAt,
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`https://api.github.com/repos/${releasesRepo}/releases/latest`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });

    if (res.status === 404) {
      return {
        status: 'no-releases',
        currentTag,
        releasesRepo,
        checkedAt,
      };
    }

    if (!res.ok) {
      return {
        status: 'error',
        currentTag,
        releasesRepo,
        checkedAt,
        errorMessage: `GitHub returned ${res.status}`,
      };
    }

    const data = (await res.json()) as GitHubReleasePayload;
    const tagName = (data.tag_name ?? '').trim();
    const releasePageUrl =
      sanitizeGitHubUrl(data.html_url) ?? `https://github.com/${releasesRepo}/releases/latest`;

    if (!tagName) {
      return {
        status: 'no-releases',
        currentTag,
        releasesRepo,
        checkedAt,
      };
    }

    const assets = Array.isArray(data.assets) ? data.assets : [];
    const apkAsset =
      assets.find((a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk')) ??
      null;

    const apkDownloadUrl = apkAsset ? sanitizeGitHubUrl(apkAsset.browser_download_url) : null;
    const body = typeof data.body === 'string' ? data.body : '';

    const release: GitHubReleaseUpdateInfo = {
      tagName: tagName.startsWith('v') || tagName.startsWith('V') ? tagName : `v${tagName}`,
      releaseName: (data.name ?? '').trim() || `SongPoint ${tagName}`,
      publishedAt: typeof data.published_at === 'string' ? data.published_at : null,
      releasePageUrl,
      apkDownloadUrl,
      apkAssetName: typeof apkAsset?.name === 'string' ? apkAsset.name : null,
      apkSizeBytes: typeof apkAsset?.size === 'number' && Number.isFinite(apkAsset.size) ? apkAsset.size : null,
      sha256: extractSha256(body),
      body,
    };

    const isNewer = compareVersionTags(release.tagName, currentTag) > 0;

    return {
      status: isNewer ? 'update-available' : 'up-to-date',
      currentTag,
      releasesRepo,
      checkedAt,
      release,
    };
  } catch (err) {
    const isOfflineNow = typeof navigator !== 'undefined' && navigator.onLine === false;
    return {
      status: isOfflineNow ? 'offline' : 'error',
      currentTag,
      releasesRepo,
      checkedAt,
      errorMessage: err instanceof Error ? err.message : 'Unable to reach GitHub Releases',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
