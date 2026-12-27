# Release checklist for Thru Lab v1.0

The app is a static Vite build. No blockchain action is part of this process. Keep the working directory private. Only the reviewed Git tree should be sent to GitHub. Only the built `dist/` directory should become web content.

## Before uploading

1. Preserve the [MIT license](../LICENSE) and copyright notice for Thru Lab’s original code. Keep the [third-party notices](../THIRD_PARTY_NOTICES.md) intact.
2. Run the [clean install, build and browser checks](../README.md#local-development-and-checks) with Firefox and a sandbox-capable Chromium. Try a real phone as well as narrow desktop windows. Test keyboard focus, editor scrolling and zoom. Do not weaken OS or browser protections to launch automation.
3. Check all pages and the Live error state. Verify a real receipt when the public endpoint is available. Confirm that lessons and Replay still work when that endpoint is unavailable.
4. Review the project history if importing an existing repository. Check the files, screenshots, commit identity and contact details for personal information. No secrets, wallet material, build output, local QA installations or backups belong in Git. Configure a GitHub no-reply commit address if appropriate. Avoid adding local archives or an existing Git history to a fresh repository.

## GitHub

The local repository already has a reviewed initial commit on `main`. When authorized, create an empty **private** personal repository called `thru-lab` on [GitHub](https://github.com/new). Leave the README, ignore file and license options unchecked.

Review the commit in the local project root. Check the author, the private email alias, the full list of files and the absence of unintended changes.

```bash
git status --short --branch
git log -1 --format=fuller
git ls-tree -r --name-only HEAD
git show --check HEAD
git remote -v
```

If no remote is configured, use the following commands in Bash. Never put a token in the remote URL.

```bash
read -rp 'GitHub username: ' owner
git remote add origin "https://github.com/$owner/thru-lab.git"
git remote -v
```

Check the remote against the empty private repository. Only then upload with `git push -u origin main`. Review the files on GitHub. Keep visibility private until the owner separately approves public release. Configure vulnerability reporting and dependency alerts where available. See [GitHub's import guide](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github).

## Vercel

The [Hobby plan](https://vercel.com/docs/plans/hobby) is intended for personal, non-commercial use within its limits. Confirm eligibility before importing. Use an individual account and a personal repository. A private GitHub repository does not guarantee a private website. **Deploy creates a hosted site.** Wait for explicit hosting approval.

1. Select **Add New → Project** in the personal Hobby workspace. Import only the reviewed GitHub repository. Check the production branch is `main`.
2. Use **Vite**, root `./`, Node.js **24.x**, install `npm ci`, build `npm run build`, output `dist`. Keep development dependencies available to the build. No functions, database, analytics or paid services are needed.
3. Leave custom environment variables empty. Never configure a Thru API key or wallet. Keep Vercel system variables available. The build uses `VERCEL_PROJECT_PRODUCTION_URL` to construct the absolute social image URL. Without it the HTML uses a root-relative path. Check the final image URL on the actual domain.
4. Review [the static routes and headers](../vercel.json). After approval select **Deploy**. Future pushes may trigger automatic deployments. Review Git integration and access settings before sharing.
5. In a clean browser session refresh deep links to `/learn/first-transaction`, `/challenges`, `/playground`, `/replay?step=6`, `/lab` and `/live`. A fresh tab should download the compiler only when running Edit C. Check the two Worker scripts return JavaScript and the two WASM assets return `application/wasm`. Check CSP, immutable caching of hashed assets, the favicon, `/social.png`, `/LICENSE.txt`, `/dependency-licenses.md` and `/THIRD_PARTY_NOTICES.txt`. Confirm that assets never return the SPA HTML.
6. Repeat the double-input check (12 versus 15) and an invalid edit. Inspect the console for CSP or Worker errors. Verify Live or an explicit unavailable message. Confirm public visibility, owner approval and [security reporting](../SECURITY.md) before changing GitHub visibility. If a check fails, stop sharing, restrict access or roll back to a known good deployment.

[Vercel Vite guide](https://vercel.com/docs/frameworks/frontend/vite) · [System environment variables](https://vercel.com/docs/environment-variables/system-environment-variables)
