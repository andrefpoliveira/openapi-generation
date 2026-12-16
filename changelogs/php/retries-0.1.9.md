## retries: 0.1.9 - 2026-12-16
### :bug: Bug Fixes
- honor retryConnectionErrors when retrying connection failures. Connection errors are retried only when the flag is true, which is the default for retries configured in the OpenAPI document and false for a RetryConfigBackoff created in code. Other exceptions are no longer retried, and status code retries are unchanged. *(commit by [@2ynn](https://github.com/2ynn))*
