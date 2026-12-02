# Dependency security overrides

## minimatch

The dependency graph currently pins `minimatch` through the root `overrides` field in `package.json`.

- Required override: `minimatch@11.0.8`.
- The earlier `11.0.4` pin was covered by upstream advisories for wildcard compilation cost, escaping correctness and global pattern-cache memory retention.
- Patched release references:
  - [GHSA-cf2h-pxjq-68xw](https://github.com/advisories/GHSA-cf2h-pxjq-68xw)
  - [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4)
  - [GHSA-hqmv-qgp3-jx75](https://github.com/advisories/GHSA-hqmv-qgp3-jx75)
- The CI workflow's first automatic audit remediation still reported 14 high-severity findings while the override was at `11.0.4`. We did not use `npm audit fix --force`, because npm proposed a breaking ESLint configuration upgrade.
- After updating the existing override to `11.0.8`, the workflow reported `found 0 vulnerabilities`; the generated lockfile records `minimatch@11.0.8` and `@isaacs/nonrecursive-glob-match@1.1.0`.

## Maintenance rule

Keep this override until the dependency graph no longer resolves a vulnerable minimatch release. When changing it, review the npm audit report and lockfile, then run the complete CI pipeline. Do not use force upgrades solely to silence an audit finding without separately reviewing the compatibility impact.
