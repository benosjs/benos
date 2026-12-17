# Release checklist

## Published release state

- Versions `0.2.0` through `0.5.1` are published. Through `0.3.3` this
  covers the original eight packages: `@benosjs/core`, `@benosjs/dom`,
  `@benosjs/compiler`, `@benosjs/vite`, `@benosjs/eslint-plugin`,
  `@benosjs/primitives`, `benos`, and `create-benos`. From `0.4.0`,
  `@benosjs/async` and `@benosjs/router` are also published, for ten
  packages. From `0.5.0`, `@benosjs/query` and `@benosjs/forms` are also
  published, for twelve packages.
- Trusted publishing is configured for `@benosjs/core`, `@benosjs/dom`,
  `@benosjs/query`, and `@benosjs/forms`. The 0.5.1 automated release
  published core and dom and then stopped at `@benosjs/async` with
  `ENEEDAUTH`, so the earlier record that async, router, and the other
  packages were configured was wrong; the remaining ten were published
  manually. Configure the rest before relying on the automated release.
- The optional UI system shipped in 0.2.0: primitives, 19 registry components,
  the `benos` component CLI, and theming.
- `benos@0.2.0` is deprecated. The 0.2.1 release notes document the launcher
  issue and point users to a fixed version.
- The accidental `@benosjs/dom@0.0.0-stage` and
  `@benosjs/vite@0.0.0-stage` versions are deprecated.
- GitHub Releases exist for `v0.2.1` through `v0.2.3`, `v0.3.0` through
  `v0.3.2`, and `v0.4.0`. `v0.2.0` and `v0.3.3` are represented by their
  tags only.

## First publish of `@benosjs/async` and `@benosjs/router` (0.4.0)

**Complete.** This one-time procedure is kept as a record. In practice, the
release workflow published `@benosjs/core` and `@benosjs/dom` with provenance
before stopping, and the other eight packages were published manually. Trusted
publishing is now configured for `@benosjs/async` and `@benosjs/router` as
well as the other eight packages.

`@benosjs/async` and `@benosjs/router` are new in 0.4.0. npm only allows
trusted publishing to be configured on a package that already exists, so the
automated workflow cannot publish their first version. The workflow publishes
sequentially and stops on the first error, so publishing only those two by
hand first would make it fail partway through. Release 0.4.0 this way:

1. Merge the reviewed release change and push the `v0.4.0` tag as usual so
   the verification, browser, and consumer-matrix jobs run.
2. When the `publish` job asks for `release` environment approval, reject it.
3. Publish all ten packages with the manual fallback below, in its order.
4. Configure trusted publishing for `@benosjs/async` and `@benosjs/router`
   with the same settings as the other packages.

From 0.4.1 on, use the automated release for all ten packages.

## First publish of `@benosjs/query` and `@benosjs/forms` (0.5.0)

**Published on 2026-10-27; step 4 is still open.** All twelve packages were
published manually and the `0.5.0` changelog section is dated. Trusted
publishing for `@benosjs/query` and `@benosjs/forms` is not configured yet. `@benosjs/query` and `@benosjs/forms` are new in 0.5.0. As
with async and router in 0.4.0, npm only allows trusted publishing on a
package that already exists, so the automated workflow cannot publish their
first versions, and it publishes sequentially and stops on the first error.
Release 0.5.0 this way:

1. Merge the reviewed release change and push the `v0.5.0` tag so the
   verification, browser, and consumer-matrix jobs run.
2. When the `publish` job asks for `release` environment approval, reject it.
3. Publish all twelve packages with the manual fallback below, in its order.
   `@benosjs/forms` depends on the router and query, so it comes after them.
4. Configure trusted publishing for `@benosjs/query` and `@benosjs/forms` with
   the same settings as the other packages.
5. Set the date of the `0.5.0` section in `CHANGELOG.md`.

From 0.5.1 on, use the automated release for all twelve packages.

## Release 0.5.1

0.5.1 is a CLI and starter patch: the `benos` CLI reads its default registry
index from its own release tag, and the starter template's `happy-dom` is
updated for GHSA-834v-8h66-3h79. The registry stays at release `0.5.0`; no
item or minimum version changes.

Before tagging `v0.5.1`, configure trusted publishing for `@benosjs/query` and
`@benosjs/forms` (step 4 of the 0.5.0 section above). Then follow the
automated release below. If that configuration is not in place, the `publish`
job fails at `@benosjs/query`; reject the approval and use the manual
fallback instead. Published on 2026-10-30: core and dom through the automated release, the other ten manually after the publish job failed at `@benosjs/async` with `ENEEDAUTH`.

## First publish of `@benosjs/server` (0.6.0)

**Done on 2026-10-30.** `@benosjs/server` was new in 0.6.0, so, as with query
and forms, npm could not trust-publish its first version. All thirteen
packages were published manually in the fallback order. The `v0.6.0` release
run never reached the publish gate: its verify job failed because the
release workflow ran the browser suite without building the dashboard, fixed
afterwards on `main` by building the dashboard client and SSR bundles before
the suite (the order CI already used). The steps were:

1. Merge the reviewed release change and push the `v0.6.0` tag so the
   verification, browser, and consumer-matrix jobs run.
2. When the `publish` job asks for `release` environment approval, reject it.
3. Publish all thirteen packages with the manual fallback below, in its order.
   `@benosjs/server` depends on core and DOM only, so it comes after forms.
4. Configure trusted publishing for `@benosjs/server` with the same settings
   as the other packages.
5. Set the date of the `0.6.0` section in `CHANGELOG.md`.

From 0.6.1 on, use the automated release for all thirteen packages. Trusted
publishing was configured for every package on 2026-10-31, so 0.7.0 is the
first release expected to run end to end through the workflow: tag, verify,
approve the `publish` job, done. It did, on 2026-10-31: every verification
and consumer job passed and the `publish` job released all thirteen packages
with provenance and no manual step. 0.7.1 (2026-11-03), 0.7.2 (2026-11-09),
0.7.3 (2026-11-28) and 0.8.0 (2026-12-05) released the same way.

## First publish of `@benosjs/pixel` (0.8.0)

`@benosjs/pixel` was in the repository for 0.8.0 but marked private, so the
0.8.0 release did not publish it. Its code is unchanged since the `v0.8.0`
tag; only the `private` flag is removed. As with the other new packages, npm
can only trust-publish a package that already exists, so its first version is
published by hand, alone, outside a release:

1. Merge the change that makes it public and adds it to the release lists.
2. From the merged `main` commit, log in and publish 0.8.0:

   ```sh
   npm login
   pnpm build
   pnpm --filter @benosjs/pixel publish --dry-run --access public --publish-branch main
   pnpm --filter @benosjs/pixel publish --access public --publish-branch main
   npm view @benosjs/pixel@0.8.0 version
   ```

3. Configure trusted publishing for `@benosjs/pixel` with the same settings
   as the other packages.

From the next release on, the workflow publishes all fourteen packages.

## First publish of `@benosjs/react`, `@benosjs/elements` and `@benosjs/codemod` (0.8.1)

Phase 16 adds three packages at the monorepo version, 0.8.1, and lists them
in the release workflow. npm can only trust-publish a package that already
exists, and the workflow's publish of 0.8.1 would fail if 0.8.1 were
published by hand first. So each package is created once by hand with a
placeholder prerelease, and the release workflow publishes 0.8.1 itself,
with provenance:

1. Merge the Phase 16 pull request.
2. From the merged `main` commit, publish a placeholder of each package,
   then restore the manifests:

   ```sh
   npm login
   pnpm build
   for name in react elements codemod; do
     node -e "const f='packages/$name/package.json',fs=require('fs'),j=JSON.parse(fs.readFileSync(f));j.version='0.8.1-init.0';fs.writeFileSync(f,JSON.stringify(j,null,2)+'\\n')"
     pnpm --filter @benosjs/$name publish --access public --tag init --no-git-checks
   done
   git checkout -- packages/react/package.json packages/elements/package.json packages/codemod/package.json
   npm view @benosjs/react versions
   ```

   npm also points `latest` at a package's first version; the workflow's
   0.8.1 publish moves it. The placeholders can be deprecated afterwards
   (`npm deprecate @benosjs/react@0.8.1-init.0 "Placeholder"`).

3. Configure trusted publishing for the three packages with the same
   settings as the other packages.

From then on, the workflow publishes all seventeen packages.

## Automated release (default for future versions)

The `.github/workflows/release.yml` workflow runs when a `v*` tag is pushed.
It checks that the tag version matches every package manifest (thirteen from 0.6.0, fourteen once `@benosjs/pixel` is published, seventeen from 0.8.1), runs the
full verification suite and OS/package-manager consumer matrices, and checks
the registry item URLs from that tag. Only after those jobs pass does the
`publish` job wait for approval in the GitHub `release` environment. It then
publishes in the order below with npm trusted publishing (GitHub OIDC),
without an npm token, and verifies every version with `npm view`.
Trusted publishing automatically creates npm provenance for these public
packages from this public GitHub repository.

Before the first automated release, configure each package's
settings on npmjs.com under **Package → Settings → Trusted publishing**:

| Field                | Value                |
| -------------------- | -------------------- |
| Provider             | GitHub Actions       |
| Organization or user | `benosjs`            |
| Repository           | `benos`              |
| Workflow filename    | `release.yml`        |
| Environment name     | `release`            |
| Allowed action       | Direct `npm publish` |

Repeat this configuration for every package. On GitHub, open the
repository **Settings → Environments → New environment**, create an environment
named `release`, add `ahomsi0` as a required reviewer, and save it. The release
job uses this environment, so publishing remains blocked until that reviewer
approves the deployment.

For a release:

1. Update every package version, registry minimums, and `CHANGELOG.md`.
2. Merge the reviewed release change to `main` after CI is green.
3. Create and push an annotated `vX.Y.Z` tag from the reviewed `main` commit.
   The workflow rejects the tag if its version differs from any package.
4. Confirm the verification, browser, three-OS create-benos, and
   three-OS/four-package-manager UI CLI jobs pass. The workflow verifies the
   versioned registry index and every immutable item URL before the publish
   job becomes available.
5. Review and approve the `release` environment deployment. The workflow
   publishes each package sequentially and stops on the first error.
6. Confirm every `npm view <package>@<version> version` check matches the
   tag. If a CLI version must be deprecated, run and verify that separately.
7. From 0.5.1, the `benos` CLI reads the registry from its own tag, so new
   CLIs are unaffected by merges to `main`. CLIs up to 0.5.0 still read
   `main`. Publish promptly after tagging, then run **Actions → Published
   starter health → Run workflow** and confirm it passes.

The workflow uses `pnpm publish --provenance`; it does not read or store an
npm token. See [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/)
for npm-side configuration details.

## Manual publish fallback

Use this only when the automated workflow cannot be used. First confirm the
reviewed `main` commit is clean and green in CI, package versions all match,
and registry URLs resolve from the release tag. Log in interactively, then
run the dry-run and `check:packed` before publishing. Stop after any failed
command and inspect registry state before retrying.

```sh
npm login
npm whoami
pnpm --filter @benosjs/core publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/dom publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/async publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/query publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/router publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/forms publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/server publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/compiler publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/vite publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/eslint-plugin publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/primitives publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/pixel publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/react publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/elements publish --dry-run --access public --publish-branch main
pnpm --filter @benosjs/codemod publish --dry-run --access public --publish-branch main
pnpm --filter benos publish --dry-run --access public --publish-branch main
pnpm --filter create-benos publish --dry-run --access public --publish-branch main
pnpm check:packed
```

After the dry-runs pass, publish each package in this exact order, checking
the command's success line before starting the next one:

```sh
pnpm --filter @benosjs/core publish --access public --publish-branch main
pnpm --filter @benosjs/dom publish --access public --publish-branch main
pnpm --filter @benosjs/async publish --access public --publish-branch main
pnpm --filter @benosjs/query publish --access public --publish-branch main
pnpm --filter @benosjs/router publish --access public --publish-branch main
pnpm --filter @benosjs/forms publish --access public --publish-branch main
pnpm --filter @benosjs/server publish --access public --publish-branch main
pnpm --filter @benosjs/compiler publish --access public --publish-branch main
pnpm --filter @benosjs/vite publish --access public --publish-branch main
pnpm --filter @benosjs/eslint-plugin publish --access public --publish-branch main
pnpm --filter @benosjs/primitives publish --access public --publish-branch main
pnpm --filter @benosjs/pixel publish --access public --publish-branch main
pnpm --filter @benosjs/react publish --access public --publish-branch main
pnpm --filter @benosjs/elements publish --access public --publish-branch main
pnpm --filter @benosjs/codemod publish --access public --publish-branch main
pnpm --filter benos publish --access public --publish-branch main
pnpm --filter create-benos publish --access public --publish-branch main
```

Then verify the exact version for every package:

```sh
npm view @benosjs/core version
npm view @benosjs/dom version
npm view @benosjs/async version
npm view @benosjs/query version
npm view @benosjs/router version
npm view @benosjs/forms version
npm view @benosjs/server version
npm view @benosjs/compiler version
npm view @benosjs/vite version
npm view @benosjs/eslint-plugin version
npm view @benosjs/primitives version
npm view @benosjs/pixel version
npm view @benosjs/react version
npm view @benosjs/elements version
npm view @benosjs/codemod version
npm view benos version
npm view create-benos version
```

The deprecation for `benos@0.2.0` is already in place. If an accidental
`0.0.0-stage` version is ever published, deprecate that exact package version
with a message pointing to the intended stable release.
