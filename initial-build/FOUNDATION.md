# Foundation: <app name>

The standard features every app gets, and where this one stands. `/initial-build` reads this page at the start
of each session and says what is due. `/handoff` will not finish while a status is blank.

**Kind of project:** <new app | new app, replacing something | existing app>
**The hard part:** <one line>

The files in the last column are in this project's `docs/`, or in the
[Builder-Consultant Harness](https://github.com/ai-foundry-byu/builder-consultant-harness). `/initial-build` and `/handoff` are
for whoever builds the first version.

- **done**: you have used it on the running app, and on the live one once there is one. Say how it was checked.
- **not yet**: it is wanted. Name the task, so it becomes someone's.
- **not needed**: give the reason. "No time" means not yet.

| Feature | Status | Proof, task or reason | How |
|---|---|---|---|
| **1. Know the work** | | | |
| The client's work is written down | | | `/learn-field` |
| The hard part is named, and tried | | | `CALL-TO-PROTOTYPE.md` |
| Competitors studied: demos, help pages, reviews | | | `/learn-field` |
| Receipts for the research and decisions | | | `/receipts` |
| Kinds of user, and what each comes to do | | | `/learn-field` |
| **2. With the first working path** | | | |
| Sign-in three ways (Google, link, password), with roles checked on the server | | | `SIGN-IN-SPEC.md` |
| Every record has an owner, and every query is limited by it | | | `NEW-OR-EXISTING.md` |
| Keys: names in `.env.example`, values only in `.env.local` | | | start from the kit's `student-build/files/env.example` |
| Local database, rebuilt from nothing with one command | | | `/database setup` |
| One customer cannot see another's records, and a test proves it | | | `/database` |
| Synthetic data from a script | | | `/initial-build` step 3 |
| Changes record who made them | | | `IMPERSONATION-SPEC.md` R35 |
| Outside messages go through one switch | | | `NEW-OR-EXISTING.md` |
| Sidebar and account menu | | | `SIDEBAR-SPEC.md` |
| Version number and release notes | | | `SIDEBAR-SPEC.md` |
| Checks and a test of the first path | | | `checks.json` |
| **3. Once it is live** | | | |
| A real address, and a way to release | | | `RELEASE-PIPELINE.md` |
| Feedback loop | | | `FEEDBACK-LOOP-SPEC.md` |
| Someone is told when it breaks | | | your hosting tool |
| **4. After the hard part works** | | | |
| Demo mode | | | `DEMO-MODE-SPEC.md` |
| View as | | | `IMPERSONATION-SPEC.md` |
| Tours, for admins | | | `SIDEBAR-SPEC.md` |
| **5. Before anyone else takes over** | | | |
| Works on a phone and by keyboard | | | `/user-test` |
| Tested as real people would use it | | | `/user-test` |
| Real and simulated parts are listed | | | `README.md`, then `HANDOFF.md` |
| **6. Before the first real user** | | | |
| Staging | | | `STAGING-TWIN-SPEC.md` |
| Release flags | | | `RELEASE-FLAGS-SPEC.md` |
| Backup, restored once | | | `NEW-OR-EXISTING.md` |
| Old records moved in, if this replaces something | | | `NEW-OR-EXISTING.md` |
| Privacy policy and terms | | | the client, and a lawyer |
