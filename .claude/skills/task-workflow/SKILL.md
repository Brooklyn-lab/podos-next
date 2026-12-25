---
name: task-workflow
description: Workflow and rules for any task in the podos-next repo. Use it when starting, planning, implementing, checking, committing or finishing a GitHub issue, when creating a new issue, branch or pull request, and when adding or changing a project rule.
---

# Task workflow for podos-next

Project rules live in two places. Follow both:

- [rules.md](rules.md): rules for working on tasks. New rules are added here.
- `.cursor/rules/*.mdc`: code, structure, SCSS, HTML, Payload and git standards. They are the source of truth, so do not copy them here.

If two rules conflict, or a request conflicts with a rule, say so and ask. Do not pick one silently.

## 1. Start

1. Read the issue with its comments. No issue yet: draft one (context, tasks, acceptance criteria) and create it after the user approves the text.
2. Read `rules.md`, plus the `.cursor/rules` files that match what you will touch. `git-standards`, `general-structure` and `project-conventions` always apply.
3. Check that the working tree is clean. If it is not, ask what to do with the changes.
4. Run `git fetch` and branch from `origin/dev`: `type/<issue-number>-<short-issue-title>`. One issue, one branch.

## 2. Advise before coding

Give the user a short proposal:

- the approach you recommend and why, plus an alternative if there is a real choice
- risks: production data, SEO, performance, accessibility, privacy
- what is missing or questionable in the issue
- which tests you will write

Wait for an answer only if the choice changes the result noticeably. Otherwise state the decision and continue. Offer unrelated findings as separate issues and keep them out of the current branch.

## 3. Implement

- Write tests with the change. For a bug, first write a test that fails because of it.
- Keep the diff limited to the issue.
- Update both `pl` and `ua` whenever user-facing text changes.

## 4. Check before saying it is done

1. `npm test`
2. `npm run lint`
3. `npm run type-check`
4. `npm run build`
5. For visual changes: look at the page on mobile and desktop widths, in both locales.
6. Go through the acceptance criteria one by one.
7. Reread the full diff against `rules.md` and the relevant `.cursor/rules` files. Fix violations.

Then report: what changed, the result of each check, what was not checked, remaining risks, and a proposed commit message. **Stop here and ask for approval.**

## 5. After approval

Do not commit, push or open a pull request before the user explicitly approves. Approval covers the diff that was shown. If the code changes afterwards, show the change and ask again.

1. Run tests, lint and type-check again.
2. Commit using Conventional Commits. Stage files by name.
3. Let the Husky hooks run (`pre-commit`: lint-staged, `pre-push`: lint and type-check). Never use `--no-verify`. If a hook fails, fix the cause. If a hook changes files, check the result.
4. Push the branch and open a pull request to `dev` with a summary, how it was tested, risks and `Closes #N`.
5. Give the user the link. Do not merge.
