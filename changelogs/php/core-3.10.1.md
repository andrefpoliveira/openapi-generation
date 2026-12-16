## core: 3.10.1 - 2026-12-16
### :bug: Bug Fixes
- isolate configuration and hooks for each SDK instance so subsequent builder changes no longer affect previously built SDKs. Hooks registered manually on the builder's configuration are still applied to every SDK it builds. *(commit by [@2ynn](https://github.com/2ynn))*
