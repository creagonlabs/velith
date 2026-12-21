# Contributing to Velith

Thank you for your interest in Velith. This guide tells you how to set up the
project, run the tests and send a change.

## Before you start

- Read [README.md](README.md) and [docs/spec/README.md](docs/spec/README.md).
- Read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). It applies to all project
  spaces.
- Look in [TASKS.md](TASKS.md) for open work, and in [PROGRESS.md](PROGRESS.md)
  for what is in progress.

## Set up

You need:

- Node.js 24 or later.
- A C compiler: `gcc` or `clang`. The native back end emits C and builds it.

The compiler has zero runtime dependencies, so you can run it and run the
tests without `npm install`:

```sh
git clone https://github.com/creagonlabs/velith.git
cd velith/compiler

# Run all compiler tests (uses the built-in node:test runner)
node --test "tests/*.test.ts"

# Compile and run an example
node src/cli.ts run ../examples/hello.vel
```

For the type check, lint and CI scripts, install the development tools
(`typescript` and `@types/node`, both dev-only):

```sh
cd compiler
npm ci          # or: npm install
npm run typecheck
```

## Coding style

The compiler is written in TypeScript in `compiler/`. Follow these rules:

- Use only erasable TypeScript syntax (type annotations, interfaces, type
  aliases, generics). Node runs the `.ts` files directly and only removes
  types. Do not use `enum`, `namespace` or parameter properties.
- Keep zero runtime dependencies. Do not add a package that the compiler
  needs at run time.
- Keep files small and focused. One job per file.
- Add or update tests for every change in behaviour.
- Write clear error messages. Each error has a code, a location and a hint.

## Commits

Use conventional commit messages:

```
feat: add while loop to the parser
fix: report a clear error on a missing closing brace
docs: describe the type inference rules
chore: update .gitignore
ci: run tests on Windows too
test: add lexer tests for string escapes
```

Keep commits small. One change per commit. Write the message in the
imperative mood ("add", not "added").

## Branches and pull requests

1. Make a branch from `main`, for example `feat/while-loop`.
2. Make small commits on the branch.
3. Push the branch and open a pull request.
4. One topic per pull request. Do not mix a new feature with a refactor.
5. CI must pass. CI builds and tests on Linux, macOS and Windows where it
   can. It also runs lint, secret scanning and dependency scanning.
6. A change is merged only when the tests pass.

Use the pull request template. Link the issue the pull request closes.

## Design decisions and spec changes

- Record every new design decision in [DECISIONS.md](DECISIONS.md). Give it
  the next number (for example `D-0010`), the date, the status and the
  reason.
- To change the language spec, open a pull request that edits the file in
  `docs/spec/` and adds a line to `DECISIONS.md`. Explain the reason and the
  effect on existing programs. Spec changes need a review like code.

## Licence

Velith is released under the [MIT Licence](LICENSE). By sending a pull
request, you agree that your contribution is licensed under the MIT Licence.
A Developer Certificate of Origin is not required, but you may add a
`Signed-off-by:` line to your commit.

## Reporting bugs and security issues

- For bugs, open an issue with the bug report template. Give the program,
  the expected result and the actual result.
- For security problems, do not open a public issue. Follow
  [SECURITY.md](SECURITY.md).
