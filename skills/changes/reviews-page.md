# For a project with a Reviews page

Instead of a page in git, make `.review/<short-name>/` with the pictures and one `review.json`. `/open-pr` sends it. It is not
committed: `git check-ignore .review` must print the folder, so add `.review/` to `.gitignore` if it prints nothing.

Leave out what did not change. The page then says so in one line. A field it does not know is refused.

```json
{
  "title": "Guests choose how many towels they need",
  "base": "<git merge-base origin/main HEAD: where the before pictures were taken>",
  "changes": [{ "id": "A", "title": "Guests choose how many towels, from 1 to 12.", "see": { "diff": "screen", "item": "ask" } }],
  "risk": { "raise": null, "seen": true },
  "screens": [{ "id": "ask", "name": "Ask for towels", "who": "Guest", "size": "phone", "before": "ask-before", "after": "ask-after",
                "spots": [{ "change": "A", "x": 50, "y": 33, "w": 48, "h": 11 }] }],
  "logic": [{ "id": "life", "question": "How can a request end?", "change": "A", "file": "life", "stillBefore": "life-before",
              "stillAfter": "life-after", "height": 420, "parts": [{ "id": "cancelled", "name": "Cancelled" }] }],
  "schema": { "tables": [{ "name": "requests", "about": "One row for each request", "state": "changed", "change": "A",
                           "columns": [{ "name": "n", "type": "int", "state": "new", "note": "how many, 1 to 12" }],
                           "links": [{ "column": "camp", "to": "camps" }] }],
              "access": [{ "who": "The family that sent it", "before": "Can read it", "after": "Can read and cancel it" }] },
  "data": [{ "id": "requests", "name": "Requests", "change": "A", "total": 21, "changed": 8, "added": 0, "deleted": 0,
             "columns": ["Family"], "rows": [{ "what": "3 for the pool", "before": ["Reed"], "after": ["Okafor"] }] }],
  "code": { "src/towels.tsx": "A" },
  "flags": [{ "id": "today-laptop", "text": "The Today page also looks different on a laptop.", "see": { "diff": "screen", "item": "today" } }],
  "checks": [{ "name": "Tests", "result": "passed", "at": "2027-01-11T18:00:00Z", "detail": "14 tests" }],
  "answers": [{ "comment": 1, "text": "It stops at 12 now." }],
  "files": [{ "id": "ask-before", "path": "ask-before.png" }]
}
```

- **Changes are lettered** A, B, C. Every other `id` is lower case, digits and dashes.
- **`spots`** outline a change on the after picture, in percentages of it. Do not draw on the pictures themselves.
- **`size`** is `phone` or `laptop`. `before` or `after` is null for a screen that is new or gone.
- **`state`** of a table or column is `same`, `new`, `changed` or `gone`. SQL changed and there is no `schema`? The page refuses it. When a
  person might expect SQL and there is none, say why in `noSql`.
- **`risk`** can move a change up, with `raise` as `visible` or `risky` and the reason in `why`. It cannot move one down. `seen` is false only when
  nobody using the app would notice.
- **`flags`** are possible side effects: anything different that no change explains. Each points at something that is here.
- **`data`** counts every record in `total`, `changed`, `added` and `deleted`. `rows` can be a sample of up to 200. A set that no change explains
  has `"change": null`.
- **`checks`** are what ran on this computer. One that did not run is `"not run"` with `"at": null`.
- **`answers`** are drafts the author checks before they go.
- **`code`** says which change each file belongs to. The page reads the code from GitHub.
- **Sizes:** a picture, PNG, JPEG or WebP, up to 5 MB. An App logic file up to 2 MB. At most 80 files.
