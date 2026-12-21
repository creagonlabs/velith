# Security Policy

## Supported versions

Velith is in early development (pre-1.0). Only the newest published release
is supported with security fixes. Older releases get no fixes.

## How to report a vulnerability

Do not open a public issue for a security problem.

Report it privately through GitHub Security Advisories:

1. Open https://github.com/creagonlabs/velith/security/advisories/new
2. Describe the problem as clearly as you can.
3. Send the report.

The maintainer (25tonsna) gets a private notice. You can discuss the report
with the maintainer in the advisory until a fix is ready.

## What to include in a report

- A short description of the problem.
- The Velith version or commit, the operating system and the compiler used.
- Steps to reproduce the problem: the smallest program, command or input.
- The result you expected and the result you saw.
- Any idea for a fix, if you have one.

## What to expect

This project is run by volunteers on a best-effort basis. The maintainer aims
to confirm each report within 7 days and to fix confirmed problems as fast as
possible. These are aims, not guarantees.

When a fix is ready, the maintainer publishes a release and, if you agree,
credits you in the advisory and in the release notes.

## Secrets and tokens

Never commit passwords, API keys, access tokens or private keys. Never put
them in issues, pull requests, test output or logs. The CI runs secret
scanning and dependency scanning on every change. If you find a leaked
secret, report it as a vulnerability through the link above.
