# Android Application Security Lab — DIVA & AllSafe

A hands-on, beginner-friendly Android application security learning project. This repository documents practical exercises using intentionally vulnerable Android apps to understand how insecure implementations appear in source code, on-device storage, logs, and runtime behavior—and how to remediate them.


> **Lab-only notice:** DIVA and AllSafe are intentionally vulnerable training applications. Perform testing only on your own emulator/device and within an authorized lab. Do not use these techniques against apps, accounts, devices, or systems you do not own or have explicit permission to assess.


## Learning Goals

- Practice static analysis and source/resource inspection with JADX.
- Use ADB, `run-as`, `logcat`, and SQLite tools to inspect lab evidence.
- Recognize insecure storage, sensitive logging, hardcoded secrets, and cloud database misconfiguration.
- Understand how input validation and client-side checks can fail.
- Record evidence, explain impact, and recommend secure fixes.
- Build a repeatable Android app-security assessment workflow.

## Lab Targets

| Target | Package / project | Purpose |
|---|---|---|
| DIVA | `jakhar.aseem.diva` | Practice common Android security weaknesses in a deliberately vulnerable app. |
| AllSafe | AllSafe cybersecurity training app | Explore additional security challenge modules and modern Android app patterns. |

## Lab Environment & Tools

- Ubuntu workstation
- Android emulator (example used in this lab: `emu64x`)
- Android Debug Bridge (ADB)
- JADX (APK decompilation and source/resource review)
- `sqlite3` (SQLite inspection)
- `logcat` (runtime log inspection)
- Browser (for reviewing lab cloud configuration evidence)
- Frida (used only in the dedicated, authorized PIN-validation lab)

## Suggested Workflow

1. Install the intentionally vulnerable app in your lab emulator.
2. Identify the app/package and relevant challenge screen.
3. Review the APK with JADX; inspect only the relevant classes, manifest, and resources.
4. Observe runtime behavior using ADB/logcat.
5. Inspect app-owned data in the lab environment where permitted.
6. Capture screenshots and command output as evidence.
7. Explain the security impact and propose a fix.
8. Retest after applying a fix (where a remediation build is available).

## Findings & Exercises

The following items are documented from the exercises completed so far. Status is intentionally kept honest—some modules are still in progress.

| # | Exercise | Target | Severity (lab assessment) | Status |
|---|---|---|---|---|
| 1 | Insecure Logging | DIVA | High | Demonstrated |
| 2 | Hardcoded Secret | DIVA | High | Demonstrated |
| 3 | Insecure Shared Preferences | DIVA | Medium | Demonstrated |
| 4 | Insecure SQLite Storage | DIVA | Medium | Demonstrated |
| 5 | Insecure Temporary-File Storage | DIVA | Medium | Demonstrated |
| 6 | Firebase Database Misconfiguration | AllSafe | Critical | Demonstrated in lab |
| 7 | SQL Injection | AllSafe | In progress / challenge evidence captured |
| 8 | PIN Validation Bypass | AllSafe | In progress / lab script and evidence captured |

Severity labels above are **educational assessment ratings for this lab**, not universal severity scores. Real-world severity depends on exploitability, affected data, privileges, exposure, and business impact.

---

## 1. Insecure Logging — DIVA

**What was observed:** The checkout flow writes a credit-card-like value to application logs. Filtering the device log for the relevant text exposes the value in the lab.

**Why it matters:** Sensitive information in logs may be accessible to debugging tools, diagnostic collection, or other parties with log access. Logs can become an unintended data-leak path.

**Evidence:**

![Insecure logging evidence](screenshots/04-a-insecure-logging.png)

![Logcat showing sensitive value](screenshots/04-b-insecure-logging-logcat.png)`

**Remediation:** Do not log secrets, payment data, authentication tokens, or personal information. Remove or redact sensitive logging and verify release builds do not emit it.

## 2. Hardcoded Secret — DIVA

**What was observed:** Static analysis with JADX reveals a credential/key value embedded in the app code. The challenge accepts the value and displays an access-success message.

**Why it matters:** APK contents can be inspected. Any secret shipped in client-side code should be treated as recoverable and cannot safely protect a server-side resource by itself.

**Evidence:**

![Hardcoded secret evidence](screenshots/05-hardcoded-secret.png)`

**Remediation:** Do not embed reusable secrets in the APK. Move authorization decisions and sensitive secrets to a trusted backend; use Android Keystore for device-bound cryptographic key material where appropriate.

## 3. Insecure Shared Preferences — DIVA

**What was observed:** Username/password-like values are stored as readable text in the app's SharedPreferences XML file. The lab inspection shows the preference file under the app's private data directory.

**Why it matters:** Plaintext credentials can be exposed through backups, compromised/rooted devices, debug access, or other situations where app-private data becomes accessible.

**Evidence:**

![Shared preferences plaintext evidence](screenshots/01-shared-preferences.png)`

**Remediation:** Avoid storing passwords. Store only the minimum necessary data; protect sensitive tokens using appropriate encryption and Android Keystore-backed key management. Review backup rules as well.

## 4. Insecure SQLite Storage — DIVA

**What was observed:** The app stores credential-like values in an SQLite database. The lab database contains a `myuser` table with username and password fields that can be read from the database file.

**Why it matters:** An unencrypted local database can expose sensitive values if the app's data is obtained.

**Evidence:**

![SQLite storage evidence](screenshots/02-insecure-sqlite-storage.png)`

**Remediation:** Do not persist raw passwords. Minimize sensitive local data; use a suitable database encryption approach when sensitive data must be stored locally, and manage encryption keys securely.

## 5. Insecure Temporary-File Storage — DIVA

**What was observed:** Source review shows credentials written to a temporary file in the app data directory, with file access permissions loosened in the code.

**Why it matters:** Sensitive values written to disk can remain available longer than intended and may become accessible outside the intended app boundary under certain device conditions.

**Evidence:**

![Temporary file storage evidence](screenshots/03-insecure-temp-file-storage.png)`

**Remediation:** Do not write secrets to temporary files. If temporary storage is unavoidable, use app-private storage, restrictive permissions, short retention, safe cleanup, and encryption appropriate to the data.

## 6. Firebase Database Misconfiguration — AllSafe

**What was observed:** The lab APK contains a Firebase database endpoint in its resources. The lab endpoint was tested, and the database returned data without the expected authentication protection.

**Why it matters:** Misconfigured database rules can expose data to unauthorized readers or writers. The actual impact depends on the deployed rules and the data present.

**Evidence:**

![Firebase misconfiguration evidence](screenshots/06-firebase-misconfiguration.png)`

**Remediation:** Enforce least-privilege Firebase Security Rules, require appropriate authentication/authorization, validate access by role and record, and never rely on an obscured database URL as protection. Re-test read and write access after rule changes.

## 7. SQL Injection — AllSafe Challenge

**Learning objective:** Understand how unsafe SQL query construction and insufficient input handling can allow user input to change a database query's intended meaning.

**Evidence:**

![SQL injection challenge screenshot](screenshots/07-sql-injection-challenge.png)`

**Remediation:** Use parameterized queries/prepared statements, avoid concatenating user-controlled input into SQL, validate inputs as a secondary control, and test both valid and invalid inputs.

## 8. PIN Validation Bypass — AllSafe Challenge

**Learning objective:** Examine why client-side PIN validation is not a trustworthy security boundary. The lab challenge demonstrates that runtime behavior can be instrumented or altered on a test device, so a client-only success/failure check should not be relied on for sensitive authorization.

**Evidence:** `screenshots/08-pin-bypass-challenge.png`; lab scripts: `false_pinbypass.js` and `True_pinbypass.js`.

**Remediation:** Perform sensitive authorization on a trusted server or use a security design that does not trust a client-controlled boolean/result. Apply appropriate device/app integrity signals as defense-in-depth—not as a replacement for server-side authorization.

---

## Evidence Gallery

The screenshots are included in this repository under `screenshots/`. Click or view the previews below to inspect the captured evidence:

| Evidence | File |
|---|---|
| Shared Preferences plaintext values | `01-shared-preferences.png` |
| SQLite database and table inspection | `02-insecure-sqlite-storage.png` |
| Temporary credentials file/source review | `03-insecure-temp-file-storage.png` |
| Sensitive value visible in logcat | `04-a-insecure-logging.png`, `04-b-insecure-logging-logcat.png` |
| Hardcoded secret source and challenge result | `05-hardcoded-secret.png` |
| Firebase endpoint/data exposure | `06-firebase-misconfiguration.png` |
| SQL Injection challenge evidence | `07-sql-injection-challenge.png` |
| PIN bypass challenge evidence | `08-pin-bypass-challenge.png` |

### Screenshot previews

![Shared Preferences](screenshots/01-shared-preferences.png)

![SQLite storage](screenshots/02-insecure-sqlite-storage.png)

![Temporary file storage](screenshots/03-insecure-temp-file-storage.png)

![Insecure logging](screenshots/04-a-insecure-logging.png)

![Insecure logging logcat](screenshots/04-b-insecure-logging-logcat.png)

![Hardcoded secret](screenshots/05-hardcoded-secret.png)

![Firebase misconfiguration](screenshots/06-firebase-misconfiguration.png)

![SQL injection challenge](screenshots/07-sql-injection-challenge.png)

![PIN bypass challenge](screenshots/08-pin-bypass-challenge.png)

> Screenshots should be sanitized before publication. Do not upload real credentials, personal data, production tokens, private keys, or data from systems that you do not have permission to test.

## Repository Structure (Suggested)

```text
android-app-security-lab/
├── README.md
├── screenshots/
│   ├── 01-shared-preferences.png
│   ├── 02-insecure-sqlite-storage.png
│   ├── 03-insecure-temp-file-storage.png
│   ├── 04-a-insecure-logging.png
│   ├── 04-b-insecure-logging-logcat.png
│   ├── 05-hardcoded-secret.png
│   ├── 06-firebase-misconfiguration.png
│   ├── 07-sql-injection-challenge.png
│   └── 08-pin-bypass-challenge.png
├── scripts/
│   ├── false_pinbypass.js
│   └── True_pinbypass.js
└── notes/
    └── (optional write-ups and sanitized lab notes)
```


## Progress

### Completed / demonstrated
- DIVA: Insecure logging
- DIVA: Hardcoded secret
- DIVA: Insecure SharedPreferences
- DIVA: Insecure SQLite storage
- DIVA: Insecure temporary-file storage
- AllSafe: Firebase database misconfiguration

### In progress / planned
- AllSafe: SQL Injection challenge
- AllSafe: PIN validation bypass
- Additional DIVA input-validation and access-control challenges
- Further AllSafe modules, such as root detection, deep links, WebView, certificate pinning, weak cryptography, providers, services, and serialization


## References & Learning Resources

- OWASP Mobile Application Security (MAS) project: https://mas.owasp.org/
- OWASP Mobile Application Security Testing Guide (MASTG): https://mas.owasp.org/MASTG/
- OWASP Mobile Application Security Verification Standard (MASVS): https://mas.owasp.org/MASVS/
- Android Developers — Security: https://developer.android.com/privacy-and-security/security
- Android Developers — Keystore: https://developer.android.com/privacy-and-security/keystore
- JADX: https://github.com/skylot/jadx
- DIVA (Damn Insecure and Vulnerable App): search for the official project/repository before downloading
- AllSafe: use the authorized training copy/source you are working with

## Contributions

Issues, corrections, and improvements to the learning notes are welcome. Please keep contributions reproducible, clearly label lab-only evidence, and include remediation guidance alongside each vulnerability demonstration.


## Disclaimer

This repository is for education, secure-development awareness, and authorized security testing. The apps used are deliberately vulnerable training targets. The author is not responsible for misuse. Never test systems without explicit authorization.
