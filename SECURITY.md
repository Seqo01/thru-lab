# Security policy

## Reporting privately

Please use **Security → Report a vulnerability** on the project’s GitHub page when private reporting is enabled. If that option is unavailable, request a private contact channel from a maintainer without posting exploit details. Until the repository is published, contact the project owner privately. Do not include credentials, recovery phrases, raw browser profiles or personal data.

Describe the affected revision, browser, steps with synthetic input, expected behavior and impact. Avoid testing against other users, hosted production services or the public RPC. The v1.0 line is the initial maintenance target.

## Trust boundaries

- The learning app is static. No sign-in, signing interface, API proxy or wallet is needed. Progress flags use local storage. The app does not persist the C editor buffer. Browsers may independently retain form content. Avoid pasting secrets.
- Live issues public QueryService reads to rpc.betanet.thru.org. The network operator sees the visitor’s IP and query. Signatures in links can enter browser history and host logs. A no-referrer policy limits onward disclosure. Public RPC data and errors are untrusted.
- The editor accepts a restricted Add fragment only after explicit Run. It does not import source from a URL or run shared code on load. The page renders text through React. A compiler Worker checks the pinned WCC digest and provides an in-memory subset of WASI. The emitted module runs in a separate disposable Worker with zero imports.
- The compilation watchdog is 5 seconds. Execution has 1.5 seconds. The limits are 1,024 ASCII characters of input, 4 KiB diagnostics, 32 KiB emitted WASM, 16 MiB compiler linear memory and 64 KiB program linear memory. The loader rejects extra module sections including start functions and tables, as well as imports, unexpected exports and initialized data segments. A fixed ABI carries the 25-byte state.
- These limits do not cap total browser memory, JIT compilation or GPU use. Background throttling can delay timers. Untrusted C may contain undefined behavior or return misleading numbers. The editor is a learning tool. Do not rely on it for financial or deployment decisions.
- Keep browser sandboxing enabled. Review compiler provenance before replacing its binary, verify a fresh build with [the reproduction script](experiments/browser-c/reproduce.sh), update the digest and retest both browsers. The digest checks a pinned asset. It cannot protect a compromised application origin.

## Outside the web app

The historical `program/betanet` scripts include deployment and transaction tools. They are excluded from the web bundle. Do not run them for local development, previews or CI. The offline test files exercise test doubles. Local build outputs, environment files, credentials, wallet data and backups must stay outside commits and site uploads.

Follow the [repository security checklist](docs/release.md#repository-security) before and after any visibility change. Enable private vulnerability reporting once the repository is public. If sensitive information is suspected, stop distribution and contact the owner privately.
