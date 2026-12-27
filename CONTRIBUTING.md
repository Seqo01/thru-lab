# Contributing to Thru Lab

Try a lesson first. A good change makes a specific idea easier to test, fixes a reproducible problem, or improves accessibility. Discuss larger changes with the maintainers before implementation.

## Work locally

Use Node.js 24 and npm. Start with `npm ci` and `npm run dev`. Keep package-lock.json in sync. Run `npm test` and `npm run build` before submitting. The [README](README.md) covers the optional browser and native tests.

- Use a branch for one change. Explain the problem, the approach, the tests you actually ran and remaining gaps. Include desktop and narrow-screen captures for visual changes.
- Keep the interface in English. Check keyboard navigation, zoom, reduced motion and error states. Maintain the existing dark theme.
- Keep IDs in [the curriculum](src/lab/curriculum.ts) stable. Completion and correct answers are independent. Explain why a wrong answer fails and link technical claims to an official reference.
- Label local simulations, portable WASM calculations and archived Betanet data. Never replace missing chain data with a synthetic success. Record the source, signature and slot when proposing a change to a verified record.
- Keep compiler edits restricted to the selected exercise. Test malformed code, a loop timeout, recovery and import rejection. Include changes to any applicable notices.
- Use offline tests and public read-only queries. No credentials, transactions, program deployments or wallet files are required. Never add private data or machine-specific setup to a patch.

## Pull requests

Describe any new dependencies, their licenses and their effect on browser downloads. Submit only work you are authorized to contribute. Third-party licenses remain applicable. See [security reporting](SECURITY.md) for sensitive issues.
