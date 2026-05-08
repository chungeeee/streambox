import path from "path";

const MEDIA_ROOT = process.env.MEDIA_ROOT || "/data/media";

/** Validate that a file path is contained within MEDIA_ROOT */
export function isValidMediaPath(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  const root = path.resolve(MEDIA_ROOT);
  const normalizedRoot = root.endsWith("/") || root.endsWith("\\") ? root : root + path.sep;
  return resolved === root || resolved.startsWith(normalizedRoot);
}

export function getMediaRoot(): string {
  return MEDIA_ROOT;
}
