# MallowTube

A lightweight Windows desktop front end for YouTube, built with Rust + Tauri.

## What it is
MallowTube provides a cleaner desktop interface while using YouTube's official embedded player and YouTube Data API. It is not a replacement video-hosting service.

**Advertising limitation:** YouTube controls ads in its player. MallowTube cannot promise or force ad-free playback. Ad-free viewing requires an eligible YouTube Premium account. The app does not modify, intercept, or strip YouTube ads.

## Current scaffold
- Rust/Tauri 2 desktop shell
- Search UI (requires a YouTube Data API v3 key)
- Official YouTube embedded playback
- Responsive dark interface

Google sign-in, subscriptions, history, and personalized recommendations require a properly configured OAuth client and YouTube Data API scopes. They are not enabled until credentials and the external-browser OAuth callback flow are configured.

## Development
Install Rust, Node.js, and the Tauri v2 Windows prerequisites (Microsoft C++ Build Tools and WebView2 Runtime).

```powershell
npm install
npm run tauri dev
```

Build a Windows installer/bundle:

```powershell
npm run tauri build
```

Set `VITE_YOUTUBE_API_KEY` in a local `.env` file for search. Do not commit API keys or OAuth client secrets.

## Project status
Initial scaffold. See GitHub issues/commits for implementation progress.
