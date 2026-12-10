![Android App Security Learning Lab banner](screenshots/banner.png)

# 📱 Android App Security Learning Lab

Hands-on mobile security practice on two **intentionally vulnerable** Android apps — **DIVA** (Damn Insecure and Vulnerable App) and **AllSafe**. This repo is my personal learning log: what I found, how I found it, and how it would be fixed.

> ⚠️ **Important note:** This project is for **learning only**. DIVA and AllSafe are built on purpose to be hacked, as training tools for students and beginners in cybersecurity. Everything here was done on my own emulator, on my own machine. Never use these techniques on an app or server you don't own or don't have permission to test.

---

## 🧰 What I used

| Tool | Purpose |
|---|---|
| Android Emulator (`emu64x`) | Safe place to install and run the vulnerable apps |
| `adb` (Android Debug Bridge) | Talk to the emulator / phone from the terminal |
| `logcat` | Read the app's live logs |
| `run-as` | Look inside another app's private data folder |
| `sqlite3` | Open and read the app's local database |
| **JADX** | Turn the compiled app (APK) back into readable Java/Kotlin code |
| **Frida** | Hook into the app while it's running and change how it behaves |
| Android Studio / Gradle | Build and install a custom test plugin app |

---

## 🎯 Targets

- **DIVA** — `jakhar.aseem.diva` — a classic 13-screen vulnerable app, great for absolute beginners.
- **AllSafe** — `infosecadventures.allsafe` — a more modern app with 17+ vulnerable modules, closer to a real-world app.

My overall approach for every challenge:
1. Install the app on the emulator and open the challenge screen.
2. Decompile the APK with JADX to read the source code.
3. Try to break it at runtime using `adb`, `logcat`, the file system, or Frida.
4. Write down what I found, why it's dangerous, and how a developer should fix it.

---

## 🔎 Findings

### 1. Insecure Logging (DIVA) — 🔴 High

**What I found:** The checkout screen writes the credit card number straight into the system log.

```
adb logcat | grep "credit"
```

This single command reveals the full card number and other card fields every time someone checks out.

![Insecure logging](screenshots/04_A_Insecurre_login_and_logcat_.png)
![Insecure logging detail](screenshots/04_B_Insecure_login_and_logcat_.png)

**Why it matters:** Any other app, or anyone with USB/debug access to the phone, can read card numbers straight from the logs.

**How to fix it:** Never log sensitive data. Strip out debug/sensitive logging from release builds.

---

### 2. Hardcoded Secret (DIVA) — 🔴 High

**What I found:** Opening the app in JADX shows the "secret key" check is just comparing the user's input to a plain text string written directly in the code (`"Vendorsecretkey"`).

![Hardcoded secret in source code](screenshots/05_hardcorded_secrate_.png)

**Why it matters:** Anyone can decompile the APK in two minutes and read the secret straight out of the code.

**How to fix it:** Never put secrets or keys in app code. Keep secrets on the server, or store them using the Android Keystore.

---

### 3. Insecure Shared Preferences (DIVA) — 🟠 Medium

**What I found:** The app saves the username and password in a plain, unencrypted XML file. I used `run-as` to step inside the app's private folder and simply read the file.

```
run-as jakhar.aseem.diva
cd /data/data/jakhar.aseem.diva/shared_prefs
cat jakhar.aseem.diva_preferences.xml
```

![Shared preferences file showing plaintext password](screenshots/01-shared-preferences.png)

**Why it matters:** On a rooted device, or during a backup, or through debug access, the password is just sitting there in plain text.

**How to fix it:** Don't store passwords on the device at all. If you must store something, use `EncryptedSharedPreferences` together with the Android Keystore.

---

### 4. Insecure SQLite Storage (DIVA) — 🟠 Medium

**What I found:** The app keeps a local database (`ids2`) with a `myuser` table. Opening it with `sqlite3` and running a simple `SELECT *` instantly shows the stored username and password.

```
sqlite3 ids2
.tables
SELECT * FROM myuser;
```

![SQLite database showing stored credentials](screenshots/02insecuredDatasqlite.png)

**Why it matters:** The database file can be pulled off the device and read offline, with no password needed.

**How to fix it:** Encrypt the database (for example with SQLCipher) and never store raw passwords — store a salted hash if you must store something at all.

---

### 5. Insecure Temp File Storage (DIVA) — 🟠 Medium

**What I found:** Looking at the source code shows the app writes the entered username and password into a temporary file (`uinfo`) in its data folder, and even marks that file as readable and writable by anyone.

![Code writing credentials to a temp file](screenshots/03insecure_data_storage_.png)

**Why it matters:** Plain text credentials end up sitting on disk with loose file permissions.

**How to fix it:** Avoid writing secrets to files. If you need local storage, use private internal storage and encrypt the contents.

---

### 6. Firebase Misconfiguration (AllSafe) — 🔥 Critical

**What I found:** The app's `strings.xml` file openly contains the Firebase database URL. Opening that same URL with `/.json` on the end, in a normal browser, returns the entire database — no login needed.

![Firebase URL exposed and database readable without login](screenshots/06_firebase_misconfiguaration.png)

**Why it matters:** Anyone on the internet can read (and in some setups, write) the whole database, including secret flags.

**How to fix it:** Set proper Firebase Security Rules that require authentication. Never ship an app with database rules still in "test mode."

---

### 7. SQL Injection — Login Bypass (AllSafe) — 🔴 High — *CWE-89 / MASVS-CODE-4*

**What I found:** The login screen builds its SQL query by directly joining the username text box into the query string, with no parameterization or filtering. Typing this into the username field logs you in as admin with no real password:

```
admin' or 1=1 --
```

The resulting query becomes:

```sql
select * from user where username = 'admin' or 1=1 --' and password = '...'
```

The `--` comments out the password check, and `1=1` makes the condition always true.

![SQL injection login bypass](screenshots/07_sql_injection.png)

**Why it matters:** This is a full authentication bypass with no password required, and the app even displays the matched username and password hash back to the attacker. Depending on the query, this pattern could be extended to read other tables too.

**How to fix it:** Always use parameterized queries (`?` placeholders), never string concatenation, when building SQL from user input.

---

### 8. Insecure Client-Side PIN Validation (AllSafe) — 🟠 Medium — *CWE-602 / MASVS-AUTH-1*

**What I found:** The correct 4-digit PIN is Base64-encoded inside the app (`NDg2Mw==` decodes to `"4863"`) — encoding is not the same as encryption. The whole check (`checkPin()`) happens inside the app itself, so I used **Frida** to hook that method at runtime and force it to always return `true`, regardless of what PIN was typed.

```js
Java.perform(function () {
    var PinBypass = Java.use("infosecadventures.allsafe.challenges.PinBypass");

    PinBypass.checkPin.implementation = function (pin) {
        console.log("[*] checkPin called with: " + pin);
        var result = this.checkPin(pin);
        console.log("[*] Original result: " + result);
        return true;   // force success no matter what
    };
});
```

![PIN bypass challenge solved](screenshots/08_c_pin_bypass.png)

**Why it matters:** Any attacker with Frida and a rooted device, an emulator, or a repackaged APK can skip the PIN completely, without ever knowing it. The same trick works on any "client only" lock — in-app purchases, feature unlocks, screen locks, and so on. (The 4-digit PIN is also small enough to brute-force in a few seconds anyway — see `frida-scripts/pin-bypass.js`.)

**How to fix it:** Never make the real security decision on the device. Send the PIN to a server and let the server say yes or no.

---

### 9. Arbitrary Code Execution via Plugin Loader (AllSafe) — 🔥 Critical

**What I found:** The app has an `invokePlugins()` function that scans every installed app on the phone, and if the package name starts with `infosecadventures.allsafe`, it loads a class called `Loader` from that other app and calls `loadPlugin()` on it — with no signature check, no allow-list, and no verification of who built that other app.

![ArbitraryCodeExecution.java source showing unchecked plugin loading](screenshots/arbitary_code_exicution.png)

I built my own tiny "plugin" app with a matching package name prefix and a `Loader` class whose `loadPlugin()` method just runs a shell command:

![Loader.java — the proof-of-concept plugin running a shell command](screenshots/loader_java.png)

Installing my plugin app next to AllSafe and launching AllSafe was enough — my code ran automatically, inside AllSafe's own app sandbox, and wrote a file in AllSafe's private data folder.

![Terminal proof: build, install, launch, and read the file AllSafe's app folder](screenshots/exploite.png)

**Why it matters:** This is **arbitrary code execution inside another app's sandbox**, triggered just by having a look-alike package installed — no user interaction with the malicious app required. An attacker could use this to steal AllSafe's private data, tokens, or files.

**How to fix it:** Never load code from another installed app based on its package name alone. If dynamic plugins are really needed, verify the other app's signing certificate before calling into it, and prefer a proper plugin framework with sandboxing.

---

## 🧵 Frida scripts included in this repo

| File | What it does |
|---|---|
| `frida-scripts/root-bypass.js` | Hooks RootBeer's `isRooted()` and forces it to return `false`, hiding root detection |
| `frida-scripts/pin-bypass.js` | Brute-forces the 4-digit PIN by calling the real `checkPin()` in a loop from 0000–4999 |
| `frida-scripts/true_pinbypass.js` / `false_pinbypass.js` | Two versions of the same trick — force `checkPin()` to always return `true` |
| `frida-scripts/android-crypto-operation-intercept.js` | Hooks `SecretKeySpec`, `Cipher.getInstance()`, and `Cipher.doFinal()` to print out encryption keys and data as they're used |
| `frida-scripts/crypto-interceptor.js` | A fuller, public crypto-hooking script (credit: hyugogirubato) used to inspect more crypto operations (KeyGenerator, Signature, Mac, etc.) |

To run any script:

```
frida -U -f infosecadventures.allsafe -l frida-scripts/pin-bypass.js --no-pause
```

(`-U` = USB device, `-f` = spawn the app fresh, `-l` = load this script)

---

## 📊 Key remediation themes (the big-picture lessons)

- **Protect data at rest** — encrypt databases and preferences, don't store raw passwords.
- **No secrets in code** — remove hardcoded keys, use the Keystore and server-side checks instead.
- **Clean logging** — never log sensitive data, and strip debug logs from release builds.
- **Lock down the cloud** — set proper Firebase/cloud security rules, never leave "test mode" on.
- **Don't trust the client** — any check that decides "pass" or "fail" (PIN, login, plugin trust) must be verified on a server you control, not just inside the app.

---

## 📂 Reports

Full slide-deck write-ups are in the `reports/` folder:

- `reports/01Android_App_Security_Assessment.pptx` — overall progress report across both apps
- `reports/02Allsafe_Technical_Security_Report.pptx` — detailed technical report on the SQL Injection and PIN Bypass findings (root cause, proof of concept, impact, and fix for each)

---

## 📁 Repo structure

```
.
├── README.md
├── screenshots/     → all the proof screenshots used above
├── frida-scripts/    → every .js script used for runtime hooking
└── reports/           → the two PowerPoint write-ups
```

---

## 🙏 Credits

- [DIVA Android](https://github.com/payatu/diva-android) — the original DIVA vulnerable app
- [AllSafe](https://github.com/infosecadventures/AllSafe) — the AllSafe vulnerable app
- `crypto-interceptor.js` — public Frida crypto-hooking script by hyugogirubato

## 📜 License / Disclaimer

This repo is shared for **educational purposes only**. All testing was performed against intentionally vulnerable apps designed for this purpose, running on a local emulator. Do not use these techniques against apps or systems you do not own or do not have explicit permission to test.
