# Source code review (Firefox / AMO)

This archive contains the complete source of the Firefox build of Youtube Redesign. The submitted extension package is reproduced byte for byte from it with the steps below.

## Requirements

- Linux or macOS
- Node.js 22 or 24 (the release is built with Node.js 22; 22.13 is the minimum)
- pnpm 12.23.0, the version pinned in the `packageManager` field of `package.json`; `corepack enable` selects it automatically

## Build

```bash
npm install -g corepack   # only for Node.js versions that do not bundle Corepack
corepack enable
pnpm install --frozen-lockfile
pnpm zip:firefox
```

`pnpm zip:firefox` runs `wxt zip -b firefox`. It writes the extension package to `.output/yt-redesign-<version>-firefox.zip` and the built files to `.output/firefox-mv3/`. Compare either with the submitted package.

`pnpm build:firefox` builds `.output/firefox-mv3/` only, without the archive.

## Layout

- `wxt.config.ts`: the only source of the manifest.
- `src/entrypoints/`: the content script injected on youtube.com and the background script.
- `src/features/`, `src/components/`, `src/youtube/`, `src/storage/`, `src/utils/`: the extension code.
- `public/`: static assets copied as they are.
- `pnpm-lock.yaml`: exact dependency versions, installed with `--frozen-lockfile`.

## Notes

- The only build tool is WXT (Vite). No code is generated outside `pnpm install` (which runs `wxt prepare`) and the build.
- The extension makes no network request and stores its data in `storage.local` only.
- No environment variable or secret is needed to build.
