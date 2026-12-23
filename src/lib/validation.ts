export interface ParsedPackageInput {
  packageName: string;
  version: string;
  canonicalRegistryUrl: string;
}

export type ValidationResult =
  | { ok: true; data: ParsedPackageInput }
  | { ok: false; error: string; field?: "packageName" | "version" };

const NPM_REGISTRY_ORIGIN = "https://registry.npmjs.org";

// npm package naming rules:
// - max 214 chars
// - lowercase (for new packages; legacy uppercase packages exist on npm, so we allow ASCII letters if valid URL-safe, or canonicalize carefully? Wait: npm package names are case-sensitive for legacy packages, though modern ones are lowercase. Let's allow [a-zA-Z0-9._-] for unscoped/scoped names while rejecting path traversal, control chars, whitespace, %, ?, #, :, /, \).
// - must not start with . or _
// - scoped: @scope/name where both scope and name follow npm segment rules
const UNSCOPED_REGEX = /^(?![._])[a-zA-Z0-9._-]{1,214}$/;
const SCOPED_REGEX = /^@(?![._])[a-zA-Z0-9._-]{1,100}\/(?![._])[a-zA-Z0-9._-]{1,150}$/;

// Strict exact semantic version (MAJOR.MINOR.PATCH with optional prerelease/build metadata).
// Rejects ranges (^, ~, >, <, =, *, x, ||, spaces) and tags (latest, next).
const EXACT_SEMVER_REGEX =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

const CONTROL_CHAR_REGEX = /[\x00-\x1f\x7f]/;
const CONTROL_OR_UNSAFE_REGEX = /[\x00-\x1f\x7f\\?#\s%]/;

export function validatePackageName(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== "string") {
    return { ok: false, error: "Package name must be a string." };
  }

  if (CONTROL_CHAR_REGEX.test(raw)) {
    return { ok: false, error: "Package name contains invalid control characters." };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Enter an npm package name." };
  }

  if (trimmed.length > 214) {
    return { ok: false, error: "Package name exceeds npm's 214-character limit." };
  }

  if (CONTROL_OR_UNSAFE_REGEX.test(trimmed)) {
    return { ok: false, error: "Package name contains invalid or unsafe characters." };
  }

  if (trimmed.includes("..")) {
    return { ok: false, error: "Package name cannot contain '..' sequences." };
  }

  if (trimmed.startsWith("@")) {
    if (!SCOPED_REGEX.test(trimmed)) {
      return {
        ok: false,
        error: "Invalid scoped package name. Expected format: @scope/package-name.",
      };
    }
  } else {
    if (!UNSCOPED_REGEX.test(trimmed)) {
      return {
        ok: false,
        error: "Invalid npm package name. Use letters, numbers, '-', '_', or '.' (cannot start with '.' or '_').",
      };
    }
  }

  return { ok: true, value: trimmed };
}

export function validateExactVersion(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== "string") {
    return { ok: false, error: "Version must be a string." };
  }

  if (CONTROL_CHAR_REGEX.test(raw)) {
    return { ok: false, error: "Version contains invalid control characters." };
  }

  let trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Enter an exact semantic version (for example, 1.2.3)." };
  }

  // Strip a single leading 'v' only if followed by a digit (safe equivalent normalization)
  if (/^v\d/.test(trimmed)) {
    trimmed = trimmed.slice(1);
  }

  if (CONTROL_OR_UNSAFE_REGEX.test(trimmed) || trimmed.includes("/") || trimmed.includes("..")) {
    return { ok: false, error: "Version contains invalid characters." };
  }

  if (!EXACT_SEMVER_REGEX.test(trimmed)) {
    return {
      ok: false,
      error: "Version must be an exact semantic version (e.g. 3.24.1), not a range or tag like 'latest'.",
    };
  }

  return { ok: true, value: trimmed };
}

export function buildCanonicalNpmRegistryUrl(packageName: string, version: string): string {
  // Encode scoped packages as @scope%2Fpackage while keeping unscoped packages clean.
  const encodedPkg = packageName.startsWith("@")
    ? `@${encodeURIComponent(packageName.slice(1))}`
    : encodeURIComponent(packageName);
  const encodedVer = encodeURIComponent(version);

  const candidate = `${NPM_REGISTRY_ORIGIN}/${encodedPkg}/${encodedVer}`;
  const parsed = new URL(candidate);

  if (parsed.origin !== NPM_REGISTRY_ORIGIN || parsed.protocol !== "https:") {
    throw new Error("Constructed URL violated fixed npm registry origin policy.");
  }

  return parsed.toString();
}

export function validateAndCanonicalizeReleaseInput(
  rawPackageName: unknown,
  rawVersion: unknown
): ValidationResult {
  const pkgResult = validatePackageName(rawPackageName);
  if (!pkgResult.ok) {
    return { ok: false, error: pkgResult.error, field: "packageName" };
  }

  const verResult = validateExactVersion(rawVersion);
  if (!verResult.ok) {
    return { ok: false, error: verResult.error, field: "version" };
  }

  const canonicalRegistryUrl = buildCanonicalNpmRegistryUrl(pkgResult.value, verResult.value);

  return {
    ok: true,
    data: {
      packageName: pkgResult.value,
      version: verResult.value,
      canonicalRegistryUrl,
    },
  };
}
