# Task rules

To add a rule: one line, phrased as an instruction, with the reason if it is not obvious. Put code style rules in `.cursor/rules` instead.

## Approval

- Never commit, push, open or merge a pull request without explicit approval from the user.
- Never push directly to `dev` or `main`.

## Tests

- Every change to behaviour comes with tests. If something cannot be tested automatically, say why and describe the manual check.
- Tests must not call real services: Telegram, Web3Forms, Booksy or the production database.
- Do not delete, skip or weaken a test to make it pass.

## Database and environment

- Never run `npm run dev` or Payload commands against the production database. In development Payload pushes schema changes automatically.
- For any change to collections, globals or the Payload version, check whether the database schema changes and describe the production steps in the pull request.
- Never print, commit or send values from `.env*`. Add new variables to `.env.example` without values.

## Security and privacy

- Validate all external input on the server. Never execute downloaded content.
- Do not write personal data from the contact form to logs or analytics.
- The repository is public. Do not describe an unfixed vulnerability in an issue, commit or pull request.

## Quality

- New user-facing text goes to translations or the CMS, in both `pl` and `ua`.
- Interactive elements work with a keyboard and have an accessible name. Text contrast meets WCAG AA.
- Add a dependency only when it is clearly needed, and explain why.
