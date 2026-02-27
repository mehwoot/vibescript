# VibeScript Dependency Manager

## Core Philosophy
"Chill first, strict later." Prioritizes developer experience over perfect resolution.

## Architecture

**1. Manifest Parser**
- Reads `vibe.json` (like package.json but more relaxed)
- Supports ranges, wildcards, git branches, local paths
- Opinionated defaults (no version conflicts = auto-upgrade)

**2. Resolver Engine**
- Fetches latest matching version from registry (npm, GitHub, custom URLs)
- Builds dependency graph
- Detects circular deps but allows them (warns, continues)
- Caches aggressively

**3. Install Pipeline**
- Download → Hash verify → Extract → Link
- No sudo required (user-local by default)
- Symlinks over copying (faster iteration)

**4. Lockfile** 
- Human-readable YAML (not binary)
- Records exact versions + git commits
- Auto-regenerates if missing

**5. CLI**
```
vibe add package              # Add + save
vibe update                   # Refresh deps
vibe check                    # Audit versions
vibe clean                    # Nuke node_modules
```

## Vibe Principles
- Fast to get started
- Transparent (you can read everything)
- Opinionated but overrideable
- Works offline with cache

Start with manifest parser + simple npm registry fetch?
