# Contributing to TunedFeed

Thank you for helping improve TunedFeed. This project is intended to be a polished, professional open source application, so contributions must follow the rules below.

## Required rules

### 1. Keep the product direction intact

- Preserve the dark, red, premium recommendation-lab visual identity.
- Do not replace the core training flow: swipe, save, skip, dislike, seed from YouTube links, manually tune preferences, then view For You recommendations.
- Do not add unrelated features that dilute the product focus.

### 2. Protect user privacy

- Taste profiles must remain local-first unless a maintainer explicitly approves a sync feature.
- Do not introduce tracking, analytics, telemetry, cookies, or third-party scripts without maintainer approval.
- Never commit secrets, API keys, tokens, `.env.local`, or private credentials.

### 3. Keep YouTube integration optional

- The app must continue to work without `YOUTUBE_API_KEY`.
- Demo fallback data must remain available for local development.
- YouTube API failures, quota errors, missing thumbnails, and incomplete metadata must be handled gracefully.

### 4. Maintain code quality

- Use TypeScript and keep types explicit for public component props, API payloads, and recommendation data structures.
- Keep components focused and readable.
- Avoid large, unrelated rewrites in a single pull request.
- Do not add dependencies unless they are necessary and justified in the PR description.
- Follow the existing project structure under `app/`, `components/`, and `lib/`.

### 5. Preserve accessibility and responsive behavior

- Interactive controls must be keyboard accessible.
- Buttons and form fields must have accessible labels where needed.
- Color changes must preserve readable contrast on the dark theme.
- Layouts must work on mobile, tablet, and desktop.

### 6. Verify before opening a pull request

Run these commands before submitting:

```bash
npm run lint
npm run build
```

Both commands must pass. If a command cannot be run, explain why in the pull request.

### 7. Update documentation when behavior changes

Update `README.md`, inline comments, or other documentation when you change:

- Setup steps
- Environment variables
- API route behavior
- Recommendation scoring logic
- User-facing workflows
- Privacy or data handling behavior

## Pull request rules

Every pull request must include:

- A clear summary of what changed
- Why the change is needed
- Screenshots or screen recordings for UI changes
- Testing notes, including lint/build results
- Any new environment variables or operational concerns

## Branch and commit guidance

Use descriptive branch names:

```bash
feat/improve-ranking-explanations
fix/youtube-lookup-fallback
ui/refine-swipe-deck
```

Write concise commit messages that explain the change:

```bash
Improve recommendation confidence copy
Fix missing YouTube thumbnail fallback
Refine mobile swipe deck spacing
```

## Security issues

Do not open a public issue for a security vulnerability. Contact the maintainer privately or open a minimal private disclosure if GitHub security advisories are enabled.

## Maintainer discretion

Maintainers may close pull requests that do not follow these rules, are out of scope, reduce quality, or make the app harder to maintain.
