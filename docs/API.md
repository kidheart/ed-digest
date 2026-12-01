# Ed Digest Local API

The desktop app exposes a versioned JSON API for local agents and automation.

- Base URL: `http://127.0.0.1:47831/api/v1`
- Authentication: `Authorization: Bearer <local access token>`
- Binding: loopback only by default
- Secrets: Ed and model API keys are never returned

## Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | No | Health and onboarding state |
| GET | `/providers` | No | Supported model-provider presets |
| GET | `/settings` | Yes | Non-secret product settings |
| GET | `/courses` | Yes | User-selected courses |
| GET | `/digests?courseId=...` | Yes | Digest metadata, filterable by course |
| GET | `/digests/:id` | Yes | Full Markdown digest |
| GET | `/today?hours=24` | Yes | Cross-course priority feed |
| GET | `/actions` | Yes | Extracted actions and completion state |
| GET | `/attention` | Yes | Read, saved, snoozed and preference state |
| POST | `/attention/thread` | Yes | Patch one thread's attention state |
| POST | `/attention/viewed` | Yes | Mark a set of feed items read |
| GET | `/knowledge/search?q=...` | Yes | Search saved digest knowledge locally |
| POST | `/knowledge/ask` | Yes | Grounded answer using matched sources |
| GET | `/ignored-threads` | Yes | Threads excluded from future scans |
| POST | `/ignored-threads` | Yes | Ignore one thread |
| POST | `/ignored-threads/:key/restore` | Yes | Resume future tracking |
| GET | `/runs/latest` | Yes | Latest incremental run |
| POST | `/runs` | Yes | Start an incremental scan |

Example:

```bash
curl http://127.0.0.1:47831/api/v1/courses \
  -H "Authorization: Bearer $ED_DIGEST_API_TOKEN"
```

## MCP

The included stdio MCP server exposes:

- `list_courses`
- `list_digests`
- `get_digest`
- `run_digest`
- `list_today`
- `list_ignored_threads`
- `ignore_thread`
- `restore_thread`
- `list_actions`
- `search_knowledge`
- `ask_knowledge`
- `update_thread_attention`

Environment:

```text
ED_DIGEST_API_URL=http://127.0.0.1:47831/api/v1
ED_DIGEST_API_TOKEN=<shown in Ed Digest -> API / MCP>
```

The packaged MCP entrypoint is:

```text
<install-dir>/resources/app.asar.unpacked/mcp-server.js
```
