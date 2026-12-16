## core: 3.10.0 - 2026-12-15
### :bug: Bug Fixes
- add fixFlags.encodePathParams to percent-encode path parameters and reject dot segments. Enabled by default for new SDKs and disabled for existing SDKs. Use x-speakeasy-param-encoding-override: allowReserved to preserve supported reserved characters. *(commit by [@2ynn](https://github.com/2ynn))*
