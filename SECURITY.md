# Security Policy

- Every file in this repository passed automated clean-room sanitization (`0` secrets, `0` personal emails, `0` local home paths, `0` private git histories).
- Never commit `.env`, `.env.local`, `*.pem`, `*.key`, `debug.log`, or database dumps.
- Browser extensions under `kits/open-chrome-extensions/` run strictly offline/local-first with zero external paywall or tracking network calls.
- To report a security issue, open a private security advisory on GitHub rather than posting credentials in public issues.
