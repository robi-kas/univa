# Security test, 2026-12-18

## Clothing store version (current)
| Step | Result |
|---|---|
| Attack suite, 32 tests | All pass |
| Do the tests work? Broke 6 defences one at a time | Each one was caught |
| Full purchase in a real browser, order to confirmation | Works |
| Payment flow: broke 10 protections one at a time | 9 caught; the tenth has a second guard behind it |
| Pay, prove and confirm in a real browser | Works. Found that `no-referrer` made browsers send `Origin: null`, so the origin check blocked the proof form; now `same-origin` |
| Shannon (sechac) | NOT RUN |

Everything below is about the earlier marketplace version, kept for the record. Headers, sessions, photos and limits are still the same code.

# Earlier marketplace version

Target: our own build, on this machine. Nothing was run against jiji.com.et.

| Step | How | Result |
|---|---|---|
| Architecture review | STRIDE, before code (seckira: threat-modeling) | 18 threats, 4 design changes. See ARCHITECTURE.md |
| White-box read | Input to sink, by hand (secartex: codeaudit) | 4 fixes, below |
| Attack suite | 23 tests against a running server (secartex: api-security) | All pass |
| Do the tests work? | Broke 6 defences one at a time | Each one was caught |
| Dependencies | npm audit, npm audit signatures | 0 known vulnerabilities |
| Production mode | Started with production settings, and in Docker | Secure `__Host-` cookie, HSTS, refuses a non-HTTPS address, runs as a normal user |
| Shannon (sechac) | NOT RUN | Needs the owner's confirmation and a paid model account |

Semgrep, CodeQL and nuclei are not installed here and were not run.

## Fixed
1. Slow uploads could hold all upload slots. Now one per person, twelve in total, others are told to retry.
2. The password reset page lost its `no-referrer` header, and could be cached.
3. The home query took 180 ms with 50,000 ads and blocked other visitors. Now 17 ms.
4. Static files depended on the folder the server was started from.

## Still open by choice
See "Accepted for now" in ARCHITECTURE.md. Passing tests do not prove there are no holes: get an outside review before real users.
