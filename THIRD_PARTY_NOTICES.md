# Third-party notices

The application uses [XCC/WCC](https://github.com/tyfkda/xcc/tree/9e66d65d1a67995bb31cad19f670c67d390ccc20) under [MIT](experiments/browser-c/vendor/LICENSE). The compiler, bundled runtime and two headers are identified in the [compiler notes](experiments/browser-c/README.md). Redistribute the copyright and permission notice with these assets.

[Supplemental license texts](public/THIRD_PARTY_NOTICES.txt) include WCC, the Apache 2.0 terms for the Thru SDK, Connect and Protobuf, the Google BSD notice, and the upstream React Three Fiber and maath MIT notices. The maath 0.10.8 release declares MIT in its manifest and omits a separate license file. Its included notice comes from the upstream project.

Vite generates `dist/dependency-licenses.md` from the installed production graph on each build. Ship that file and `dist/THIRD_PARTY_NOTICES.txt` with the site. These cover React, Three.js, related rendering packages, Inter (SIL OFL 1.1), Lucide (ISC and MIT), the Thru SDK, Connect, Protobuf and other bundled dependencies. The project lockfile pins the package resolutions. Playwright is an optional development tool external to the application.

Thru and Thru Scan belong to their respective owners. The product name identifies the ecosystem covered by these educational materials. No endorsement is implied. The social preview is a screenshot of this project. Public transaction facts and links identify the original Betanet records.

The [project MIT license](LICENSE) applies to Thru Lab’s original code. All third-party components retain their own licenses.
