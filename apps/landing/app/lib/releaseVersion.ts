// Releases count in decimals (0.6, 0.7 ... 1.0), so a release without a hotfix number is shown
// short: "0.6.0" reads "0.6". Hotfixes and test builds keep their full version.
export function formatReleaseVersion(version: string): string {
  return /^\d+\.\d+\.0$/u.test(version) ? version.slice(0, -2) : version;
}
