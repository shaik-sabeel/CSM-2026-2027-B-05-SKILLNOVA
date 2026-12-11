---
title: Git: Commits, Branches, Merge vs Rebase & Pull Requests
domain: DevOps, Git & Cloud
source: Pro Git Book (git-scm.com)
url: https://git-scm.com/book/en/v2
keywords: git commit branch merge rebase pull request conflict stash reset revert fetch pull push
---

# Git: Commits, Branches, Merge vs Rebase & Pull Requests

## Everyday commands

```bash
git switch -c feature/login      # new branch
git add -p && git commit -m "Add login form"
git push -u origin feature/login # then open a pull request
git fetch && git rebase origin/main   # bring your branch up to date
```

## Merge vs rebase

- **Merge** joins two histories with a merge commit; history shows what really happened. Safe on shared branches.
- **Rebase** replays your commits on top of another branch; gives a straight history. Do not rebase commits others already use.

## Undoing

- `git revert <commit>`: new commit that undoes an old one (safe on shared branches).
- `git reset --soft HEAD~1`: undo the last commit, keep the changes.
- `git stash`: put unfinished work aside.

## Conflicts

Git marks conflicting lines with `<<<<<<<`, `=======`, `>>>>>>>`. Edit to the right result, `git add` the file, then continue the merge or rebase.

## Pull requests

A PR asks to merge a branch; teammates review, CI runs tests, then it is merged. Small PRs are reviewed faster and better.

## Interview tip

Explain your team's workflow: feature branches, PR review, CI checks, and how you resolved a real merge conflict.
