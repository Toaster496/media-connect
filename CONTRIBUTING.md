# Contributing to MediaConnect

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## Code of Conduct

- Be respectful and constructive in discussions
- Welcome newcomers and help them get started
- Focus on the code, not the person
- Accept constructive criticism gracefully

## How to Contribute

### Reporting Bugs

1. Check if the issue already exists in the issue tracker
2. Include steps to reproduce, expected vs actual behavior
3. Include Chrome version, OS, and extension version
4. Attach console errors if available

### Suggesting Features

1. Open an issue describing the feature
2. Explain the use case and expected behavior
3. Be open to discussion about implementation approach

### Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes
4. Write or update tests for your changes
5. Run the full test suite: `npm run test`
6. Run lint: `npm run lint`
7. Build: `npm run build`
8. Submit a pull request with a clear description

## Development Setup

```bash
git clone https://github.com/your-username/media-connect.git
cd media-connect
npm install
npm run build
```

## Code Style

- **ES2022** with ES modules (`import`/`export`)
- **No semicolons** (Prettier default)
- **Descriptive variable names** — `mediaState` not `ms`
- **JSDoc** for public functions
- **Comments** for "why", not "what"
- **Consistent formatting** — Run `npm run lint` before committing

## Commit Messages

Follow conventional commits:

```
feat: add support for Vimeo detection
fix: correct YouTube ad detection selector
docs: update architecture diagram
test: add tests for new parsing edge cases
refactor: simplify storage validation logic
chore: update esbuild to v0.22
```

Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `perf`

## Pull Request Guidelines

- Keep PRs focused — one feature or fix per PR
- Include tests for new functionality
- Update documentation if behavior changes
- Ensure all tests pass
- Ensure lint passes
- Ensure build succeeds
- Write a clear PR description explaining the change

## Project Structure

```
src/
├── lib/          # Shared utilities (always loaded)
├── content/      # Content scripts (injected into pages)
├── background/   # Service worker (core logic)
├── popup/        # Popup UI
├── options/      # Options page
└── icons/        # Extension icons
```

## Testing Requirements

- New features must include tests
- Bug fixes should include a regression test
- Tests must pass before merge
- Aim for meaningful coverage of new code

## Review Process

1. Maintainer reviews the PR
2. Automated CI runs (lint, test, build)
3. Feedback is discussed and addressed
4. PR is merged when approved

## Recognition

Contributors will be acknowledged in the project documentation and release notes.

## Questions?

Open an issue with the "question" label, or reach out to the maintainers.
