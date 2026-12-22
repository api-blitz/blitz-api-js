# blitz-api-js — Project Context

> Source-of-truth reference for maintaining and extending this repo. Read this
> before making changes so you don't re-derive decisions already made.
> Companion docs: [`README.md`](../README.md) (users),
> [`CONTRIBUTING.md`](../CONTRIBUTING.md) (dev workflow + release setup),
> [`CLAUDE.md`](../CLAUDE.md) (agent quick rules).

---

## 1. What this repo is

The official **typed TypeScript SDK for the Blitz API** (https://blitz-api.ai), a
B2B data / GTM REST API (people & company search, contact enrichment, utilities).
It is an **idiomatic, async-only port of the Python SDK `blitz-api-py`** and
behaves the same way over all 29 endpoints. `blitz-api-py` covers the same
surface, jobs included — keep the two at parity, and cross-check the sibling SDK
when changing any endpoint. (As of 2026-10-26 `blitz-api-py` 4.1.0 on `main` carries the
`fair_usage` / `records_remaining` sync, `tam_by_people`, the `field_of_study` removal and
the 2026-10-14/15 sync: the nested `is_recent_hire` and job-history flags, and `mx`.)

Two design mandates:

1. **As strongly typed as possible** — static TypeScript types *and* runtime
   validation (Zod), with editor autocomplete.
2. **Automated releases on `main`** — merging publishes to npm with no manual
   token handling.

Distribution name: **`blitz-api-js`** (npm, unscoped, public).

---

## 2. The Blitz API (what we wrap)

- **Base URL**: `https://api.blitz-api.ai`
- **Auth**: `x-api-key` HTTP header (NOT `Authorization`).
- **Rate limit**: set by the plan — 5 req/s on the free trial, 10 on Start, 25 on Scale,
  custom on Build Your Infra (legacy plans created before 2026-09-30 run at 50) — counted
  **per account** (all its keys share it) and **per endpoint**, over a 1-second window;
  your per-endpoint value in `key_info.max_requests_per_seconds`. The SDK's
  `rate_limit_rps` default stays **5**, the free-trial limit.
- **OpenAPI**: 3.1.0. The live runtime spec (`https://api.blitz-api.ai/openapi`)
  reports `info.version` `1.0.0`; the docs-site mirror
  (`https://docs.blitz-api.ai/api-reference/v2.openapi.json`) reports `2.0.0`. They
  describe the same endpoints — see §3 for which to use for what. All endpoints are
  `/v2/...` (plus the public `/changelog/`).
- **Status conventions**: 401 invalid/missing key, or a valid key whose plan lacks the
  route (`message`: "You do not have access to this route") · 402 Fair Use limit reached
  (body carries `fair_usage`, exposed as `APIStatusError.fair_usage`) · 423 account locked
  (`{blocked: true, message}`, any authenticated route) ·
  404 not found · 422 invalid input — any `/v2` endpoint can reject a body, e.g. a filter
  list over 50 entries or, since 2026-09-28, **an unknown field at any depth** (it used to be
  dropped silently). Since that date the body is `{success: false, message, errors:
  [{field, message}]}` (the docs mirror's `ValidationError`: `message` sums up the first three
  problems, `errors` carries up to 20, each with a full field path); the runtime spec still
  declares the older `{success, error:{code, message}}`, and only on `domain-to-linkedin`.
  400 is a request body that is not valid JSON (the SDK always sends JSON) · 429 rate limited
  (the SDK waits `Retry-After`, which the API sets to 1 s; 60 s if absent) · **503 partial
  search failure**, explicitly retriable — the runtime spec declares it on all fourteen search,
  jobs, TAM, company-distribution and Signals endpoints (since 2026-08-05 the search/jobs endpoints
  return it instead of a truncated page) · 5xx server error. The SDK already handles all of it with no
  special-casing: 503 falls under `>= 500` so it retries as a `ServerError`, and 422 is a
  non-retried `APIStatusError` whose `message` is the body's one-line summary and whose
  `body.errors` holds the field list.
- **`fair_usage`**: every `/v2` response (and, since 2026-11-17, every JSON error body,
  where only `records_used` and `request_id` are always set) carries a per-request
  usage block — `records_used`, `records_remaining` (`number | "unlimited"`),
  `next_reset_at`, `rate_limit.{requests_per_second,remaining_this_second}`, and
  `request_id`. `rate_limit` is absent on `key-info`, the one endpoint that is not
  rate limited. The `200` of `/v2/feedback` and of `/v2/privacy/opt-outs` are the two `/v2`
  success bodies without the block (see the 2026-11-23 and 2026-12-03 decision-log entries). Also mirrored in the `x-records-used`/`x-records-remaining` response
  headers; the SDK reads neither header.

### Endpoint → method → response model (all 29)

| HTTP | Path | SDK method | Response model |
| --- | --- | --- | --- |
| GET | `/v2/account/key-info` | `account.key_info()` | `KeyInfo` |
| POST | `/v2/search/waterfall-icp-keyword` | `search.waterfall_icp()` | `WaterfallIcpResponse` |
| POST | `/v2/search/employee-finder` | `search.employee_finder()` | `EmployeeFinderResponse` |
| POST | `/v2/search/people` | `search.people()` | `PeopleSearchResponse` |
| POST | `/v2/search/companies` | `search.companies()` | `CompanySearchResponse` |
| POST | `/v2/jobs/search` | `jobs.search()` | `JobSearchResponse` |
| POST | `/v2/jobs/company` | `jobs.company()` | `CompanyJobsResponse` |
| POST | `/v2/company/tam-by-jobs` | `company.tam_by_jobs()` | `TamByJobsResponse` |
| POST | `/v2/company/tam-by-people` | `company.tam_by_people()` | `TamByPeopleResponse` |
| POST | `/v2/enrichment/person` | `enrichment.person()` | `PersonEnrichmentResponse` |
| POST | `/v2/enrichment/email` | `enrichment.email()` | `EmailEnrichmentResponse` |
| POST | `/v2/enrichment/phone` | `enrichment.phone()` | `PhoneEnrichmentResponse` |
| POST | `/v2/enrichment/email-to-person` | `enrichment.email_to_person()` | `EmailToPersonResponse` |
| POST | `/v2/enrichment/phone-to-person` | `enrichment.phone_to_person()` | `PhoneToPersonResponse` |
| POST | `/v2/enrichment/company` | `enrichment.company()` | `CompanyEnrichmentResponse` |
| POST | `/v2/enrichment/domain-to-linkedin` | `enrichment.domain_to_linkedin()` | `DomainToLinkedinResponse` |
| POST | `/v2/enrichment/linkedin-to-domain` | `enrichment.linkedin_to_domain()` | `LinkedinToDomainResponse` |
| POST | `/v2/enrichment/company-distribution-by-country` | `enrichment.company_distribution_by_country()` | `CompanyDistributionByCountryResponse` |
| POST | `/v2/enrichment/company-distribution-by-department` | `enrichment.company_distribution_by_department()` | `CompanyDistributionByDepartmentResponse` |
| POST | `/v2/utils/current-date` | `utils.current_date()` | `CurrentDateResponse` |
| GET | `/changelog/` | `changelog.list()` | `ChangelogResponse` |
| POST | `/v2/feedback` | `feedback.send()` | `FeedbackResponse` |
| POST | `/v2/identity/person-match` | `identity.person_match()` | `PersonMatchResponse` |
| POST | `/v2/identity/company-match` | `identity.company_match()` | `CompanyMatchResponse` |
| GET | `/v2/privacy/opt-outs` | `privacy.opt_outs()` | `OptOutsResponse` |
| POST | `/v2/signal/company-employee-growth` | `signal.employee_growth()` | `EmployeeGrowthResponse` |
| POST | `/v2/signal/company-employee-growth-by-job-title` | `signal.employee_growth_by_job_title()` | `EmployeeGrowthByJobTitleResponse` |
| POST | `/v2/signal/company-job-posting-growth` | `signal.job_posting_growth()` | `JobPostingGrowthResponse` |
| POST | `/v2/signal/company-job-posting-growth-by-job-title` | `signal.job_posting_growth_by_job_title()` | `JobPostingGrowthByJobTitleResponse` |

### Re-deriving the API surface

Everything is public, and there are **two** specs plus a changelog feed — use each
for what it is actually good at:

| Source | Use it for |
| --- | --- |
| `https://api.blitz-api.ai/openapi` (runtime) | **Request schemas and, since 2026-09-15, fully typed response `properties`** — the authority for field names/types/required-ness. Also what `pnpm gen:enums:fetch` pulls. |
| `https://docs.blitz-api.ai/api-reference/v2.openapi.json` (docs mirror) | **Response `example` payloads** (its responses are still example-only) and prose descriptions/costs. Good source for test fixtures. |
| `GET https://api.blitz-api.ai/changelog/` | What *changed* and when, with `affected_endpoints`. Start a sync here — it names the breaking changes. |

The `.md` mirror of any docs page is at `https://docs.blitz-api.ai/<path>.md`, and
the page index is `https://docs.blitz-api.ai/llms.txt`.

---

## 3. THE crux: why response models are hand-written

Historically the spec's **request** bodies were richly typed (nested objects, enums)
while its **response** bodies were example-only (`{"type":"object","example":{…}}`,
no `properties`), so a generator would have emitted `unknown` for every response.
That is why response models are **hand-derived** Zod schemas.

**Changed 2026-09-15:** the runtime spec now publishes real `properties` for every
`200` response. That does *not* flip the decision — the models stay hand-written
(the docs mirror is still example-only, the schemas encode SDK-specific choices like
`blitzList`'s `null`→`[]` coercion and the superset-model strategy, and generated
output would churn on every upstream tweak). It does make verification far cheaper:
a sync can now diff the hand-written shape against real schema field lists instead
of eyeballing examples. `z.looseObject` remains the safety net so additions don't
break deserialization between SDK releases.

---

## 4. Divergences from the Python SDK (intentional)

- **Async-only**: one `BlitzAPI` class; every method returns a `Promise`. No sync
  twin, no context manager (`fetch` has no pool to close). The Python sync/async
  split collapses to one client.
- **snake_case everywhere**: method names, parameter-object keys, constructor
  options, and response keys are all snake_case — maximal 1:1 parity with the API
  docs and the Python SDK. Consequence: **no case conversion** — the request body
  builder (`to_jsonable`) only drops `null`/`undefined` and recurses.
- **Zod, not Pydantic**: `blitzObject` = `z.looseObject` (≈ `extra="allow"`);
  inferred types via `z.infer`. Validation throws on bad shape (Zod error).
- **Enums** are a `const` value array + a string-literal union + a `z.enum`, not
  classes. Filter fields accept `Enum | (string & {})` (autocomplete, never blocks
  raw strings). The string value is what goes on the wire.
- **`fetch` + `AbortSignal.timeout()`** instead of httpx; `fetch`/`sleep`/`now` are
  injectable for tests.
- **Completeness fix caught by cross-checking the live spec**: the live `waterfall-icp`
  response includes top-level `company_linkedin_url`, `max_results`, and
  `results_length` (its old spec example was `null`, so the Python model omitted
  them). The TS `WaterfallIcpResponse` includes them. *(No longer a divergence:
  `blitz-api-py` 4.1.0's `WaterfallIcpResponse` carries all three too.)*
- **Pagination**: `search.people`/`companies`, `jobs.search`/`company`,
  `company.tam_by_jobs`/`tam_by_people` (cursor) and
  `search.employee_finder` (page) return a `PagePromise` (`src/pagination.ts`),
  Stainless/OpenAI-style but
  snake_case. NOTE (corrected 2026-06-02): the Python SDK *also* paginates the same
  cursor/page methods, jobs included
  (`AsyncCursorPage`/`AsyncPageNumberPage`, `auto_paging_iter`/`iter_pages`); the public
  surfaces intentionally diverge — TS uses `.data` + `for await` + `.collect()` (both SDKs
  guard against a non-advancing cursor), where Python uses `.results` +
  `auto_paging_iter()` and names the offset class `PageNumberPage` (TS: `OffsetPage`).
  `await` it for the first `Page` (`.data`
  items + `.response` raw 1:1 body + `has_next_page()`/`get_next_page()`/`iter_pages()`),
  or `for await` it to stream every item across pages (each page fetched on demand,
  through the rate limiter). This changed those three `search.*` methods' return type
  from `Promise<Response>` to `PagePromise`. Cursor endpoints stop on `cursor === null`
  and **throw** on a non-advancing cursor (the API returning the same cursor it was
  given) so a stuck stream aborts instead of looping forever; offset stops at
  `page >= total_pages`. `waterfall_icp` is not paginated. The cursor/offset wiring
  lives in two factories (`make_cursor_page_promise`/`make_offset_page_promise`) so
  all seven cursor methods share one path and the guard lives in one place.
  - **`max_results` is page size, not a total** (the API bills 1 record per result
    returned), so `for await` streams every match up to the server limit. The seven
    paginated methods therefore accept a client-side **`max_items`** total cap that
    bounds `for await`/`collect()` and stops fetching once reached. `max_items` is
    destructured off in `cursor_page`/`offset_page` (not the resource method, which
    passes `params` whole) and **never sent on the wire** (it's not an API field). It caps the `PagePromise` streaming entry point only — `await` +
    manual `get_next_page()` stay uncapped. `PagePromise.collect()` drains the
    (capped) stream into an array via a small `take(source, n)` generator.

---

## 5. Architecture map

```
src/
  index.ts        Public surface: BlitzAPI, error classes, VERSION, all types/enums/filters.
  version.ts      Single source of version. `// x-release-please-version` marker.
  constants.ts    Base URL, env var, header, timeout, retries, rps(5), 429 wait(60s), UA.
  errors.ts       Exception hierarchy (see §6).
  rate-limit.ts   RateLimiter: a single token bucket; injectable now()/sleep().
                  The client holds one per endpoint path (Map), so each endpoint is
                  throttled independently.
  base-client.ts  IO-free: to_jsonable, build_url (optional query)/headers, should_retry, backoff_seconds,
                  retry_delay, make_status_error, parse_json_body, parse_model.
                  STATUS_ERRORS maps code->class.
  client.ts       BlitzAPI: the fetch retry loop, options ctor, lazy memoized resource getters.
  pagination.ts   Page/CursorPage/OffsetPage/PagePromise: auto-pagination for the
                  search.*, jobs.* and company.tam_by_* lists. CursorPage/OffsetPage
                  read results/cursor/total_pages straight off the response, via the
                  CursorEnvelope/OffsetEnvelope constraints — no accessor callbacks.
  resources/      One module per resource namespace (account/search/jobs/company/enrichment/utils/changelog/feedback/identity/privacy/signal).
    paginate.ts   INTERNAL. cursor_page()/cursor_query_page()/offset_page(): the one place a paginated method
                  builds its request — strips max_items, rewrites the paging key, threads
                  options into every page fetch. The eight paginated methods are one line each.
  types/
    models.ts     INTERNAL (not re-exported). blitzObject = (shape) => z.looseObject(shape);
                  blitzList(item) = null/undefined-tolerant array field (coerces both to []).
    envelopes.ts  INTERNAL (not re-exported). v2_response(shape) appends the shared
                  fair_usage block; cursor_envelope(item) / search_envelope(item) build
                  the paginated envelopes; offset_fields(item) is the offset counterpart
                  (spread, not wrapped — employee-finder prefixes its own field). Every
                  /v2 model is constructed through these, so fair_usage is structural
                  rather than a remembered convention.
    shared.ts     Location, Experience, Education, Certification, Person, HQ, Company,
                  MeteredValue, FairUsage.
    enums.ts      GENERATED. Industry(536) + CompanyType/EmployeeRange/Continent/
                  SalesRegion/JobFunction/JobLevel/LastFundingType/Seniority/
                  EmploymentType/WorkArrangement/MxProvider(66). Never hand-edit (see §7).
    filters.ts    Request filter interfaces + *Value aliases + per-method *Params interfaces.
    account/search/jobs/company/enrichment/utils/changelog/feedback/identity/privacy/signal.ts  Response schemas + inferred types per group.
    index.ts      Re-exports the public type surface.
scripts/gen-enums.ts        --fetch pulls the live spec, de-dups, rewrites the cache + enums.ts;
                            default/--check render from the cache offline (CI drift guard).
openapi/enum-source.json    GENERATED cache: deduped enum lists pulled from the OpenAPI spec
                            (https://api.blitz-api.ai/openapi) by `pnpm gen:enums:fetch`.
test/                       Vitest + MSW (resources/models) and a fake clock/fetch (retry/etc).
.github/workflows/          ci.yml, release.yml, pr-title.yml.
```

### Request flow

`resource.method(params)` → `client.request(method, path, params, schema)` →
`to_jsonable(params)` (drop null/undefined, recurse) → `rateLimiterFor(path).acquire()`
(the per-endpoint bucket) →
`fetch(url, { …, signal: AbortSignal.timeout })` → on `res.ok`,
`schema.parse(await res.json())`; on non-2xx, map to an error; on 429/5xx/network,
retry per policy.

---

## 6. Exception hierarchy (`src/errors.ts`)

```
BlitzError
├── APIConnectionError -> APITimeoutError      # request never completed
├── APIResponseValidationError                 # 2xx body not JSON / wrong shape; .status_code, .request_id, .cause
└── APIStatusError                             # non-2xx; .status_code, .body, .message, .request_id, .fair_usage
    ├── AuthenticationError  # 401 (missing/invalid key, or a valid key without access to the route)
    ├── InsufficientRecordsError  # 402
    ├── NotFoundError        # 404
    ├── RateLimitError       # 429 (only after retries exhausted)
    └── ServerError          # 5xx (only after retries exhausted)
```

Unmapped non-2xx → generic `APIStatusError` (or `ServerError` for any 5xx). That covers
`422` (invalid body, see §2) and `423` (locked account: `{blocked: true, message}` on any
authenticated route, `key_info` included; not retried, the fix is to contact support).
`.fair_usage` is the error body's `fair_usage` block parsed leniently (sent on every JSON
error body since 2026-11-17), else
`null` — the same attribute `blitz-api-py` has.
`error.name` is set per class via `new.target.name`.

The 402 class is **`InsufficientRecordsError`**, matching `blitz-api-py`. Two aliases
have pointed at it over time, both bound to the same class object rather than subclassed
— a subclass would make `instanceof <alias>` false for the error the client actually
throws, breaking exactly the callers an alias exists for:

| alias | status |
| --- | --- |
| `InsufficientCreditsError` | **removed 2026-09-22** (3.0.0), one major later than scheduled. A test pins its absence from the export surface. |
| `FairUsageLimitError` | **deprecated 2026-09-22** (3.0.0), the 2.0.0-era name. Scheduled for removal in 4.0.0. |

Note `error.name` comes from `new.target.name`, so it is `"InsufficientRecordsError"`
from 3.0.0 on. Code matching the *string* `"FairUsageLimitError"` breaks now, not in
4.0.0 — the alias only covers `instanceof` and imports.

---

## 7. Data-model specifics & quirks

- **`Industry` has 536 values** including upstream oddities: near-duplicates
  (`"Airlines and Aviation"` vs `"Airlines/Aviation"`) and one double-escaped value,
  `"Women\\'s Handbag Manufacturing"` (two literal backslashes + apostrophe). Kept
  byte-for-byte. The generator emits each value via `JSON.stringify` so escaping
  round-trips exactly. The last one, **`"Unknown"`** (added 2026-09-16), is a *sentinel*
  rather than an industry — it matches companies with no industry value, and upstream
  appends it after the alphabetical run, which the generator preserves (it mirrors spec
  order, it does not sort).
- **`Company.linkedin_id` is a number**; `Person`/`Experience` linkedin ids are strings.
- **`Company` carries no `slogan`/`revenue`/`employee_growth`.** They were added in the
  2026-09-15 sync and removed again on 2026-09-22: neither spec documents them on any
  response (`revenue` exists only as a *request-side* range filter) and no changelog entry
  announces them, so they would have read `undefined` forever. `blitzObject` preserves them
  as unknown keys if the API ever does send them. Rule: a response field goes on a model
  only if the runtime spec's response `properties` or a docs-mirror example shows it —
  a hand-written test fixture is not evidence, it just confirms itself.
- **`Location` and `HQ` are deliberate supersets: a response diff against the runtime spec
  will always show these SDK-only fields, and they are not drift.** One `Location` model is
  reused for `Person.location`, `Experience.job_location` and `Job.location`, which the spec
  types with different key sets; `HQ` keeps two keys the spec dropped. As of the 2026-10-15
  check the complete expected residue is (plus `Company.mx`, in the next bullet):
  - `Person.location` — spec: `city`, `continent`, `country_code`, `postal_code`,
    `state_code`, `street_address`. **No extras.**
  - `Experience.job_location` — spec: `city`, `country_code`, `state_code`. SDK-only:
    `continent`, `postal_code`, `street_address`.
  - `Job.location` (`jobs.search`/`jobs.company`) — spec: `city`, `country_code`. SDK-only:
    `continent`, `postal_code`, `state_code`, `street_address`.
  - `Company.hq` — spec: `city`, `continent`, `country_code`, `country_name`, `region`,
    `state`. SDK-only: `postcode`, `street` (see the `HQ` bullet below for why).

  Why a superset and not per-site models: every field is `.nullish()` on a `blitzObject`, so a
  narrower payload parses unchanged and the extras just read `undefined`; per-site duplicates
  would split one shared type for no gain, and narrowing `Location` would be a type-level
  break for callers who read it off any of the three. **How to apply:** an SDK-only field
  *outside this list* is drift — that is how `Company.slogan`/`revenue`/`employee_growth` were
  caught (2026-09-22) — so keep the list current rather than waving a diff through. (A naive
  path-flattener also misreports `Company.specialties`, whose `anyOf[anyOf[array, null], null]`
  double wrapper hides the array; that one is a tooling artefact, not a model difference.)
- **`mx` (MX records) keeps its `null`: it is the one list field that does not go through
  `blitzList`.** `Company.mx` (`enrichment.company`), `EmailEnrichmentResponse.mx` and
  `EmailMatch.mx` (`enrichment.email`) are declared once as the shared `MxRecords`, because
  `null` and `[]` mean different things: `null` is "no MX data" (the domain is not resolved
  yet), `[]` is "the domain takes no mail". Coercing `null` to `[]` would make a caller read
  "no data" as "takes no mail". This differs from the `specialties` exemption reversed on
  2026-09-22, where the spec showed no semantic difference between the two; here the API
  documents one, in both the changelog and the spec. Pinned by a test, and a second assertion
  keeps every other list coercing. `Company.mx` is on the shared `Company` (superset rule, not
  a per-endpoint copy) but only `enrichment.company` returns it, so a spec diff reports it as
  SDK-only on `search.companies`, `tam_by_jobs` and `tam_by_people` results — expected.
- **`Education` has no `field_of_study`.** The API removed it on 2026-09-15 and folded the
  field of study into `degree` (`"Bachelor of Science, Industrial Engineering"`). Guarded by
  a schema-shape assertion in `models.test.ts` — `blitzObject` would otherwise happily
  preserve a stray raw key and let the removal go unnoticed.
- **`Person.profile_picture_url` is always `null`** since 2026-09-15. The API still returns
  the key, so the field stays on the model (marked `@deprecated`) rather than being dropped.
- **`Person.headline` is derived**, not the free-text LinkedIn headline: it is built from
  `experiences[0]` as `<job title> | @<employer>` — the matched position on `search.people`
  and `search.waterfall_icp` (possibly a past one), the current job at the company on
  `search.employee_finder`, the first position in profile order on `enrichment.person` and
  the reverse lookups.
- **`Experience.job_contract_type`/`job_work_arrangement` stay loose strings**, not the
  request-side `EmploymentType`/`WorkArrangement` enums — those enums exist only on the
  request side of the *jobs* endpoints, and the person payload's values are free-form.
- **`Experience.job_duration_months`** (2026-11-09) is on every `experiences[]` entry of the
  six person-returning endpoints: the months in the position, start and end months both
  counted, `null` when `job_start_date` is missing or a past position has no `job_end_date`.
  A plain `z.number().nullish()`, like every numeric response field.
- **`search.employee_finder` takes `job_title` and `job_description` as plain
  `KeywordFilter`s** (2026-10-27), top-level like its other filters. Its `job_title` is *not*
  `PeopleJobTitleFilter`: the spec closes the object at `include`/`exclude`, so
  `include_linkedin_headline` there is a `422` and the type refuses it.
  `job_description.exclude` takes 20 phrases, every other list 50.
- **`is_recent_hire` and the job-history flags sit in a different place on each route**,
  modelled as the `RecentHireFlag`/`JobHistoryFlags` mixins: inside the `people` object on
  `search.people` (both) and `company.tam_by_people` (`is_recent_hire` only — it matches
  current employees); inside each `cascade` tier on `search.waterfall_icp`; top-level on
  `search.employee_finder` and both `enrichment.company_distribution_by_*`. The runtime spec
  lagged the API owner on this twice and caught up on 2026-10-15 (request-side diff empty
  again) — see the three 2026-10-15 decision-log entries for the history.
- **`Job.date_posted` stays a string.** The API emits a non-ISO-8601 timestamp
  (`"2026-07-08 23:00:07+02"` — space separator, offset, no `T`), so it is never
  coerced to a `Date`.
- **`HQ.postcode`/`street` are no longer in the spec** — as of the 2026-09-15 sync they
  appear on no endpoint and in no example (upstream never announced this). Kept as optional
  fields anyway: they cost nothing when absent, and removing them would break callers over an
  unannounced change. Expect `undefined`. **`Experience.company_name`** is now populated on
  every person-returning endpoint (it used to be people-search-only) and prefers the name on
  the linked LinkedIn company page.
- **List fields use `blitzList(item)`** (`src/types/models.ts`), which coerces a
  missing **or `null`** value to `[]`. Plain `z.array(x).default([])` only fills the
  default for `undefined`, so an explicit `null` would throw a `ZodError` and break
  deserialization — `blitzList` keeps a `null`-for-empty-list from doing so.
- **`FairUsage` lives in `shared.ts`** and is added to every `/v2` response envelope
  as `fair_usage: FairUsage.nullish()` — optional everywhere so a response from a
  deployment that predates the block still parses. `MeteredValue`
  (`number | "unlimited"`) is shared by `FairUsage.records_remaining`,
  `KeyInfo.records_remaining`, `KeyInfo.max_requests_per_seconds`, and
  `SearchLimit.max_results_total`. The public
  `/changelog/` (a top-level array), `/v2/feedback` and `/v2/privacy/opt-outs` are the three
  endpoints without the block; `FeedbackResponse` and `OptOutsResponse` are plain
  `blitzObject`s, exempted by name in the sweep.
- **Every `array | null` list coerces to `[]`** through `blitzList`, with no
  exceptions — `experiences`, `skills`, `education`, `certifications` and
  `specialties`. `specialties` was the lone holdout until 2026-09-22 (see the
  decision log); the runtime spec types it exactly as it types `skills`, so the
  exemption was never a spec fact.

---

## 8. Release automation

`release-please` (`release-type: node`) maintains a Release PR from Conventional
Commits. Merging it bumps `package.json` + `src/version.ts`, updates
`CHANGELOG.md`, tags, and the `publish` job runs `npm publish` via **npm Trusted
Publishing (OIDC)** — no stored token, automatic provenance. One-time human setup
(npm trusted publisher, GitHub `npm` environment, branch protection, first-release
bootstrap) is documented in [`CONTRIBUTING.md`](../CONTRIBUTING.md).

---

## 9. Known limitations / future work

- Pagination offers `collect()` (array) and a `max_items` total cap; `waterfall_icp`
  is not paginated. The cursor guard catches an immediate non-advancing cursor but not
  a multi-step cycle (A→B→A) — the API's stable cursors + 1k-page limit + `max_items`
  make this a non-issue in practice.
- No streaming, no response caching. A per-call `timeout` override exists (options-bag
  arg, see §10); timeouts are terminal (not retried).
- Rate limiting is **per endpoint**: the client holds one token bucket per endpoint path
  (lazy `Map` in `client.ts`), each sized at `rate_limit_rps` (5 by default), so a burst on
  one endpoint (e.g. `enrichment.email`) never throttles another (e.g. `enrichment.phone`).
  This mirrors the API, whose server-side limit is itself **per endpoint** (at the plan's
  rate, counted per account), so a single client instance stays under the limit on
  every endpoint. The 429 retry path is the backstop for bursts across keys or processes (each
  process has its own buckets). `blitz-api-py` is also per endpoint (sliding window there vs.
  token bucket here), so the "mirror 1:1" parity holds.
- Rate limiter does not auto-detect your per-endpoint limit from `key_info` (uses 5 rps,
  the free-trial limit — so on a paid plan the default leaves throughput on the table by design).
- Request-side **list caps are not enforced client-side**: the API rejects any filter list
  over 50 entries (10 in a waterfall tier's `location`, 150 in a country code list, and a
  `cascade` over 10 steps) with a `422`. The SDK documents the caps on the filter interfaces but does not validate, so an
  over-long list surfaces as a server error rather than a type error.
- `z.looseObject` remains the safety net for response drift, now backed by real response
  `properties` in the runtime spec (see §3) rather than examples alone.

---

## 10. Decision log

- **2026-12-22** — Synced the 2026-12-15 and 2026-12-21 changelog entries. Doc comments,
  README and this file only: no type, model or enum changed, and `pnpm gen:enums:fetch` gave
  no difference. **(1) Country code lists take up to 150 codes** (changelog 2026-12-21;
  before, 50, and 10 in a waterfall tier): `people.location.country_code`,
  `company.hq.country_code`, `job.location.country_code`, and `country_code` on
  `search.employee_finder`, in `include` and in `exclude`. The legacy plain list in a
  waterfall tier's `location` takes 150 too (live calls: 150 codes pass, 151 give a `422` on
  `cascade[0].location.country_code.include`), and the other lists of a tier keep their cap
  of 10. The `country_codes` of the two `signal.*_by_job_title` methods keep 1 to 50. The
  caps stay documented, not enforced. **(2) Double quotes match a phrase** (changelog
  2026-12-15): words in double quotes inside a filter value match side by side and in that
  order, and words outside the quotes must still all match, in any order. It works in the job
  title, job description, education, city, state, company name, keywords and lead investor
  filters; `[brackets]` keep their exact match where they had it. The value stays a plain
  string, so no type changed. **Not added:** the eight `POST /v2/enrichment/<name>/bulk`
  endpoints of the live spec are left out of the SDK on purpose, at the API owner's request.
  Do not add them in a sync until the owner asks for them.

- **2026-12-16** — Added a `client.signal` namespace (the spec's `Signals` tag):
  `employee_growth()` (`POST /v2/signal/company-employee-growth`),
  `employee_growth_by_job_title()` (`POST /v2/signal/company-employee-growth-by-job-title`),
  `job_posting_growth()` (`POST /v2/signal/company-job-posting-growth`) and
  `job_posting_growth_by_job_title()` (`POST /v2/signal/company-job-posting-growth-by-job-title`).
  The namespace is the path group (`/v2/signal`), and the method names drop the `company_`
  prefix of the path; same names in `blitz-api-py`. **Requests:** `EmployeeGrowthParams` (`company_linkedin_url`, `job_function`
  with the server default `All`, `country_code` with the server default `World`),
  `JobPostingGrowthParams` (`company_linkedin_url`, `country_code`), and
  `EmployeeGrowthByJobTitleParams` / `JobPostingGrowthByJobTitleParams`
  (`company_linkedin_url`, `job_titles` with 1 to 50 phrases, `country_codes` with 1 to 50
  codes and the server default `["World"]`). The spec closes the four objects; the caps are
  documented, not enforced. The country codes stay plain strings: the spec gives them no enum.
  `job_function` is the `JobFunction` enum plus `All`, so `gen-enums` drops `All`
  (`NO_FILTER_VALUES`) before it compares the occurrences: `JobFunction` keeps its 22 values,
  the divergence guard still covers the other values, and `EmployeeGrowthParams` adds `"All"`
  by hand. **Responses:** four `v2_response` models with `found`, `company_linkedin_url`, the
  filters as the API read them (`job_function` and `country_code`, or `job_titles` and
  `country_codes`) and `months`, a `blitzList` of the new `GrowthMonth` (`month` as `YYYY-MM`,
  `count`), which is in the sweep's `SUB_MODELS`. An unknown company gives `found: false` and
  no months; a known one gets its 12 months, zeros included. Cost: 1 record when at least one
  month is above zero. No live call was made; the models follow the spec of the four
  endpoints.

- **2026-12-07** — Breaking: `OptOut` reads `emails` and `phones` in place of `email_hashes`
  and `phone_hashes` (API change on `GET /v2/privacy/opt-outs`). The API now gives each value
  the account received in clear: emails trimmed and in lower case, phones in E.164, or digits
  only when a number was sent without a country code. The hash fields are removed with no
  alias: this is a breaking change, released as a major version. The
  fixtures use the spec's new examples (`jane.doe@example.com`, `+33612345678`). Release as
  `feat!`.

- **2026-11-27** — Added `KeyInfo.limits` (changelog 2026-11-27, "Your plan can set how many
  results a search returns across all pages"): a `blitzList` of the new `SearchLimit` sub-model
  (`path`, `max_results_per_page`, `max_results_total` as `MeteredValue`, since the spec types it
  `number | "unlimited"`), one entry per search endpoint. Same names in `blitz-api-py`.
  `SearchLimit` is in the sweep's `SUB_MODELS` set. The same version raised the spec's
  `max_results` maximum on the seven paginated endpoints from 50 to 10000: the per-page limit is
  now 50 or the plan's `max_results_per_page`. The SDK never enforced the 50, so only the doc
  comments changed; the server's `422` stays the one source of truth. The other 2026-11-27
  entries need no SDK change: the TAM fix (the last page now returns a `null` cursor) only makes
  `CursorPage` stop one request earlier, the refund change is server side, and the MCP change
  is outside the SDK.
- **2026-11-25** — Added `identity.person_match()` (`POST /v2/identity/person-match`) and
  `identity.company_match()` (`POST /v2/identity/company-match`), changelog 2026-11-25, in a
  new `client.identity` namespace: the namespace is the path group, and the method names are
  the path's last segment with the hyphen as an underscore; same names in `blitz-api-py`.
  **Requests:** `PersonMatchParams` (`last_name` required; `first_name`, `company_name`,
  `company_domain`, `company_linkedin_url`, `job_title` as one string or a list of up to 10,
  `keywords` up to 20, `location`) and `CompanyMatchParams` (all optional, and the API needs
  at least one of `company_name`, `company_domain` and `company_linkedin_url`). The spec
  closes both objects. The "at least one" rule and the length limits are documented, not
  enforced, so the server's `422` stays the one source of truth. **Responses:**
  `PersonMatchResponse` / `CompanyMatchResponse` built with `v2_response`: `status`, `match`
  (`null` unless `status` is `matched`) and `candidates` (up to 10). `status` is a loose
  string with its three values (`matched`, `ambiguous`, `not_found`) in the doc comment, the
  `ChangelogEntry.type` posture, so a new value never breaks parsing; it is a response
  enum, so `gen-enums` (request properties only) does not emit it. The items are the new
  `PersonMatch` (`linkedin_url`, `full_name`, `job_title`, `company_name`, `location` as the
  shared `Location`, `confidence`, `past_experiences` of `MatchPastExperience`
  `{company_name, job_title}`) and `CompanyMatch` (`linkedin_url`, `name`, `domain`,
  `industry`, `size`, `location` as the shared `HQ`, whose six spec keys it carries,
  `confidence`); all three are in the sweep's `SUB_MODELS`. Cost: 1 record for `matched` or
  `ambiguous`, 0 for `not_found`. No live call was made; the fixtures use the spec's
  property examples.

- **2026-12-03** — Added `privacy.opt_outs()` (`GET /v2/privacy/opt-outs`, changelog
  2026-12-03), in a new `client.privacy` namespace for the spec's `Privacy` tag; the method
  name is the last path segment, same name in `blitz-api-py`. It lists the people the
  account received who asked to have their data deleted or not sold or shared, removed in
  the last 90 days, newest first. 0 records; every API key can call it. **Request:**
  `OptOutsParams`, query parameters `max_results` (1–100, default 50, its own range rather
  than the search page size, so it overrides the `CursorPaginatedParams` doc) and `cursor`
  (up to 1,000 characters), plus the client-side `max_items`. It is the first paginated
  GET, so `paginate.ts` gains `cursor_query_page()`, the same walk as `cursor_page()` with
  the paging keys in the query string. **Response:** `OptOutsResponse`, the cursor fields
  (`results`, `results_length`, `max_results`, `cursor`) around `OptOut` (`id`,
  `requested_at` `YYYY-MM-DD`, `action`, `linkedin_urls`, `email_hashes`, `phone_hashes`).
  `action` is the spec's const `delete_and_suppress`, kept a loose string like
  `ChangelogEntry.type`. **It has no `fair_usage`:** the spec's `200` schema is closed and
  lists only those four keys, so it is `blitzObject(cursor_fields(OptOut))`, not
  `cursor_envelope`; `cursor_fields` is now exported for it. `OptOutsResponse` joins
  `FeedbackResponse` in `NO_FAIR_USAGE`, and `OptOut` is in `SUB_MODELS`. One live call
  returned an empty page; the fixtures use the spec's property examples (fictitious values).

- **2026-11-23** — Added `feedback.send()` (`POST /v2/feedback`, changelog 2026-11-20), in a
  new `client.feedback` namespace: the spec gives it its own `Feedback` tag, so its own
  module per the one-module-per-tag rule. The path has one segment, so the method name
  comes from the spec summary "Send Feedback", the same way `/changelog/` became
  `changelog.list()`; same name in `blitz-api-py`. **Request:** `FeedbackParams` with
  `subject` (1–200 characters), `message` (1–4,000) and `contact` (an email address, up to
  200), all three required, and the spec closes the object (`additionalProperties: false`).
  The limits and the email format are documented, not enforced (the list-caps posture), so
  the server's `422` stays the one source of truth. Costs 0 records, and every API key can
  call it, whatever routes the key has access to. **Response:** `FeedbackResponse`
  `{success, message}`, a confirmation with no ticket id and no reply. **It has no
  `fair_usage`:** the spec's `200` schema is closed and lists only those two keys, the only
  `/v2` success body without the block (its `401` and `429` bodies carry it as usual). So
  it is a plain `blitzObject`, not `v2_response`: a `fair_usage` field there would promise a
  key the spec says cannot come back. The `models.test.ts` sweep exempts it by name in a
  separate `NO_FAIR_USAGE` set rather than `SUB_MODELS`, which stays for nested models
  only; if the API ever adds the block, `blitzObject` keeps it as an unknown key.
  Same model and fields in `blitz-api-py`. No live call was made: a call would send real
  feedback to the Blitz team.

- **2026-11-18** — Synced the 2026-11-17 changelog entries and the three 2026-10-26
  entries against the runtime spec. **(1) Geo filters take `include`/`exclude`.**
  `country_code`, `continent` and `sales_region` on `CompanyHQFilter` and
  `PeopleLocationFilter` (so also in a waterfall tier's `location`) are
  `CountryCodeFilter | string[]`, `ContinentFilter | ContinentValue[]` and
  `SalesRegionFilter | SalesRegionValue[]`. The plain list stays on the union because the
  changelog says a list is still read as `include`, though the spec now shows only the
  object: the same choice as `CascadeTier.location`. Non-breaking for code that builds
  filters; code that reads one of these fields back as an array must narrow it with
  `Array.isArray`. `search.employee_finder` keeps its plain lists (it has no `exclude`).
  **(2) Country codes have two letters** on the people, company, waterfall and
  employee-finder filters: `UK` is read as `GB`, `WORLD` in the codes to keep means every
  country, and any other length is a `422`. Documented, not enforced, like the list caps:
  the SDK sends the value as given. **(3) `fair_usage` on errors.** Every JSON error body
  carries it, with only `records_used` and `request_id` always set. `FairUsage` already has
  every field optional and `APIStatusError.fair_usage` already parses any error body, so
  this is doc comments plus tests. **(4) 2026-10-26:** `PeopleFilter.job_description`
  (`KeywordFilter`, on the shared filter because both `search.people` and
  `company.tam_by_people` take it; `exclude` up to 20), `JobCompanyFilter.mx`
  (`jobs.search` and `company.tam_by_jobs`; `jobs.company` has no `company` object), and
  `Company.revenue_range` (`string | null`, on all four company-returning endpoints).
  **(5) No change for `Accept-Encoding`:** `fetch` negotiates the response compression.
  Same names and types in `blitz-api-py`.

- **2026-11-17** — Synced the 2026-10-27 and 2026-11-09 changelog entries against the
  runtime spec. **(1) `EmployeeFinderParams.job_title` / `job_description`**, both
  `KeywordFilter` (`include` up to 50 phrases; `job_description.exclude` up to 20). They
  apply to the person's current job at the company, the same job as `job_level`,
  `job_function` and `is_recent_hire`; `[brackets]` give an exact match on `job_title`
  only. No new type: the spec gives both objects exactly `include`/`exclude`, and reusing
  `PeopleJobTitleFilter` would offer `include_linkedin_headline`, which this endpoint
  rejects (pinned by a `@ts-expect-error` in `resources.test.ts`). **(2)
  `Experience.job_duration_months`** (`number | null`, required in the spec on all six
  person-returning endpoints). Additive on the shared model, so no per-endpoint change.
  Same names and types in `blitz-api-py`. **Not in this change:** the three 2026-10-26
  changelog entries (`people.job_description` on `search.people` / `tam_by_people`,
  `company.mx` on `jobs.search` / `tam_by_jobs`, and `revenue_range` on companies) are
  still to sync in both SDKs.

- **2026-11-17** — Re-pulled the live spec for the enums only. `Industry` gained
  **`"Artificial Intelligence"`**, in its alphabetical place in every inlined copy, which
  gives 536 values with the `"Unknown"` sentinel. The changelog entry of 2026-11-17
  announces it: `company.industry` accepts the value, which returned a `422` before. Picked up
  by `pnpm gen:enums:fetch` with zero hand-editing: one added line in `enums.ts` and one
  changed cache line; the other 11 enums are byte-identical. The release `publish` job
  fetches the live spec and fails on a stale `enums.ts`, so this had to land before the next
  release. Same change in `blitz-api-py`.
- **2026-10-26** — Synced against the API code (`origin/master`) and the deployed runtime
  spec, after an audit of the SDK against production. **(1) `CascadeTier.location` is
  `PeopleLocationFilter | string[]`** (changelog 2026-10-20). The object — `city`,
  `country_code`, `continent`, `sales_region`, the same filter as `people.location` on
  `search.people` — reuses `PeopleLocationFilter`; each of its lists takes at most 10 values
  (`422` above, tighter than the 50 elsewhere) and a country code is 2–3 letters. The legacy
  `string[]` of country codes stays on the union because the changelog says it still works
  (the API reads it as `country_code`, and a list holding `"WORLD"` drops the country
  filter), though the spec now shows only the object. Non-breaking for code that builds tiers:
  the union widens the old type, and a tier still has the spec's seven keys. Code that reads
  `tier.location` back as an array must now narrow it with `Array.isArray`. **(2) `APIStatusError.fair_usage`**,
  parsed leniently from the error body (the API sends it on `402`): the attribute
  `blitz-api-py` has had since 2026-09-02. Additive. **(3) Docs only:** the `422` body, the
  `423` locked account and the "no access to this route" `401` in the README and
  `errors.ts`; the plan-based rate limit (5/10/25/custom req/s, per account and per
  endpoint) replaces "10 req/s on all plans", so the default `5` is the free-trial limit,
  not half a cap; `linkedin_url` on `search.companies`/`search.people` is a `422` since
  2026-09-28, not ignored (the type split stands, its stated reason changed);
  `min_connections`/`min_connections_count` run 0–500; `headline` is built from
  `experiences[0]`; `company_distribution_by_department` counts jobs, not people.
  `Experience.company_domain` is left as is, in step with `blitz-api-py`: the code fills it
  only on `search.people` and `search.employee_finder`, the 2026-09-15 changelog promises
  all six person endpoints, and which one gives is the API owner's call.
  **(4)** The stale cross-SDK notes in §1/§4 and the open `tam_by_jobs` default (the code
  says 10) are annotated below. No live API call was made.

- **2026-10-15 (third pass)** — Re-pulled the runtime spec and changelog after the owner's
  move. **(1) The placement is published and the request-side diff is empty again:**
  `people.is_recent_hire` on `search.people` and `tam_by_people`, `people.include_*_jobs` on
  `search.people`, and all three on each `cascade` item (the 2026-10-14/15 changelog entries
  were rewritten in place, so their dates did not move). A `CascadeTier` now equals the
  spec's seven keys exactly, which also settles the per-tier reading below. **(2) `mx` is new
  in the responses, in three places, only one announced:** `Company.mx` on
  `enrichment.company` (changelog 2026-10-15) and `EmailEnrichmentResponse.mx` plus
  `EmailMatch.mx` on `enrichment.email` — **not in any changelog entry**; only a spec diff
  showed it (marked required, "by priority, at most 10, null when not resolved"). Shape:
  `MxRecord { priority, host }` and the shared `MxRecords`. **(3) `mx` is the first exception
  to the "every list goes through `blitzList`" rule** (§7 has the reasoning: `null` and `[]`
  are documented as different states). CLAUDE.md still says there is no exemption, so its
  wording needs amending if the exception stands. **(4) Residue:** `Company.mx` joins the
  expected spec-vs-SDK differences (§7). A kind-level diff (string/number/boolean/array per
  field, both directions) found no mismatch; its one flag, `employee_finder.max_results`, is
  the checker failing to read a field inherited through `Omit<>`, confirmed against the
  compiler. Not mirrored in `blitz-api-py`, which needs both the flag move and `mx`. No live
  API call was made. *(Mirrored since: `blitz-api-py` 4.1.0 has both.)*

- **2026-10-15 (later)** — **Moved the three flags again, at the API owner's direction and
  ahead of the spec.** `is_recent_hire`, `include_active_jobs` and `include_past_jobs` now sit
  **inside the `people` object** on `search.people` and **inside each `cascade` tier** on
  `search.waterfall_icp`; `company.tam_by_people` takes `people.is_recent_hire` (it never had
  the job-history flags); `search.employee_finder` and both `company_distribution_by_*` keep
  top-level `is_recent_hire` (no object to nest it in, and the owner named only the first two
  routes). This is the second flip of the same fields (nested → top-level → nested), so the
  entry below is superseded for those three routes. *Expected a diff — resolved by the entry above, kept for the history:* the runtime spec and the
  changelog still published the top-level placement when this landed (re-pulled, unchanged), so a
  request-side diff reports spec-only top-level `is_recent_hire`/`include_active_jobs`/
  `include_past_jobs` on `/v2/search/people` and `/v2/search/waterfall-icp-keyword` (and
  `is_recent_hire` on `tam-by-people`) against SDK-only `people.*` (and `cascade[].*` for a
  diff that descends into array items; the checker used here does not). That is the
  owner leading the spec, not drift; re-diff before merging and once upstream republishes it
  should be empty. **Reading, not stated outright:** "moved into the cascade" is taken as
  *per tier*, since a cascade is an array and a tier is the only place a field can live — so
  each tier now chooses its own recency and job-history window, where the top-level form was one
  setting for the whole cascade. **Types:** `RecentHireParams`/`JobHistoryParams` became
  `RecentHireFlag`/`JobHistoryFlags` (mixins into filter objects now, not top-level params;
  unreleased, so the rename is free). `PeopleFilter extends RecentHireFlag` covers both people
  routes; a new `PeopleSearchFilter extends PeopleFilter, JobHistoryFlags` keeps the job-history
  flags off `tam_by_people` (the accepted-then-ignored rule, same as `TamPeopleFilter`);
  `CascadeTier extends RecentHireFlag, JobHistoryFlags`. The compile-time guards flipped (the
  top-level form is now the `@ts-expect-error`), and the positive tests annotate their bodies
  with the params type: a bare `const body = {…}` passed by variable skips TypeScript's
  excess-property check and kept passing when a mutation removed the fields from the types.
  Not yet mirrored in `blitz-api-py`, whose branch still has them top-level. *(Mirrored
  since: `blitz-api-py` 4.1.0 nests them the same way.)*

- **2026-10-15** — Synced the 2026-09-28 and 2026-10-14 API releases (the changelog is now
  39 entries; the last sync, 2026-09-22, predates both). A two-way diff of the SDK against
  the runtime spec — request interfaces flattened through the TypeScript checker, response
  models through their Zod shapes — found exactly the additions below and nothing else; the
  response side differs only by the deliberate `Location`/`HQ` supersets (listed in §7).
  **(1) `is_recent_hire` is a top-level request field on all six routes that take it** —
  `search.people`, `company.tam_by_people`, `search.employee_finder`, `search.waterfall_icp`
  and both `enrichment.company_distribution_by_*` — modelled once as `RecentHireFlag`.
  *(Superseded for `search.people`, `tam_by_people` and the waterfall by the entry above;
  still true for `employee_finder` and the two distribution methods.)* *History:* on the first two, the runtime spec and the 2026-10-14 changelog entry first put
  it at `people.is_recent_hire`; the API owner moved it to the top level (beside
  `max_results`, like the other four) and the SDK followed the owner ahead of the spec. The
  same day (re-pulled 2026-10-15) upstream republished both the spec and that changelog entry
  ("the same top-level flag"), and the request-side diff went to empty — so there is no
  standing mismatch to explain. Nesting it under
  `people` is a compile error, pinned with `@ts-expect-error` in `test/resources.test.ts`:
  since 2026-09-28 an unknown field at any depth is a `422`, not ignored, so a wrong
  placement breaks the call rather than being dropped. The `blitz-api-py` branch
  (`sdk-is_recent_hire-update`) landed the same wire shape independently.
  **(2) Past-job search**: `include_active_jobs`/`include_past_jobs` (`JobHistoryFlags`) on
  `search.people` and `search.waterfall_icp` only — not `tam_by_people`, which matches current
  employees. Unset flags are omitted so the server defaults (`true`/`false`) apply; both
  `false` is a `422`, documented not pre-validated (the 50-entry-cap posture). The matched job
  comes back in `experiences[]` with `job_is_current`, which `Experience` already had, so only
  its doc comment changed; `experiences[]` on `search.people` is still the matched position
  (see the 2026-09-22 entry), which may now be a past one.
  **(3) `company.mx.provider`** (`MxFilter`/`MxProviderFilter` on the shared `CompanyFilter`,
  so `search.companies`, `search.people` and `company.tam_by_people`; not the jobs-side
  `JobCompanyFilter`, which the spec doesn't declare it on). The 66-value provider list is a
  new generated enum, `MxProvider`: `gen-enums.ts` maps it by the bare owning property
  `provider`, the only `provider` key in the spec — a second one with a different list would
  trip the divergence check. `"any"` is a sentinel (every provider: in `include` it keeps
  companies with MX data, in `exclude` those with none), not a provider, documented on
  `MxProviderFilter` the way `"Unknown"` is on `IndustryFilter`. The runtime spec's `mx`
  description adds that `exclude` never drops no-MX companies "unless you use `any`", which
  contradicts its own `provider` description (`exclude: ["any"]` *keeps* them); the SDK doc
  follows the `provider` text and its worked example, and says `exclude` never drops them.
  Worth confirming with the API owner — it was not observed against the live API.
  **(4) `people.education.start_year`/`end_year`**: `PeopleEducationFilter extends
  KeywordFilter`, years typed `RangeFilter` rather than a new integer-only shape — the spec
  says integer 0–2100 with `0` unset, which `RangeFilter` already documents. They apply to the
  same education entry as `include`.
  **(5) `CompanyDistributionParams`.** The two distribution methods shared
  `CompanyLinkedinUrlParams` with `enrichment.company`/`linkedin_to_domain`, so the flag went
  on a new `CompanyDistributionParams extends CompanyLinkedinUrlParams, RecentHireFlag`
  instead of widening the shared type — the CLAUDE.md accepted-then-ignored rule, now
  stricter because the other two methods would `422` on it.
  **(6) Response**: `found` on both distribution responses (changelog 2026-09-28; `false` and
  zero records when the company is unknown or has no current employees), `.nullish()` like
  every other `found` although the spec marks it required, and pinned by a schema-shape
  assertion because `blitzObject` would let a value-only test pass without it. The country
  endpoint's `count`/`total_employees` now count people, not jobs (2026-10-14) — docs only.
  **(7) `[brackets]` exact match** (changelog 2026-10-15, documented in the runtime spec):
  `job.title` on `jobs.search`/`jobs.company`/`company.tam_by_jobs`, and `company.hq.city`/
  `state` on `jobs.search`/`company.tam_by_jobs`. Behaviour only — still `string[]` in a
  `KeywordFilter` — so this is doc comments on `JobFilter.title` and `JobCompanyHQFilter`, not
  a type change; the shared `KeywordFilter` is deliberately *not* annotated, since
  `job.description`/`ai_keywords`/`field` and the people-side HQ filters do not take it. The
  waterfall `include_title`/`exclude_title` already supported it (the spec says so); that
  too was undocumented in the SDK and is now noted on `CascadeTier`.
  **Nothing to change** for the rest of the 09-28 batch: `make_status_error` already reads the
  new 422's top-level `message` (now pinned by a test), the 400-on-invalid-JSON is unreachable
  from a client that always sends JSON, and the cost change is billing-side. §2 was corrected.
  **Deliberately left alone, unresolved upstream:** `tam_by_jobs` `max_results` defaults to 10
  in the runtime spec and 3 in the docs mirror (the docs value was set on purpose on
  2026-08-12; no changelog entry covers either), and the SDK already documents 10 — which
  side is stale needs a live call. The runtime spec's `last_funding_amount`/`total_funding`
  max (10¹²) is still looser than the docs mirror's (2,147,483,647); `last_funding_year`
  was too (0–10⁹) until upstream tightened it to `0 = unset, otherwise 1800 to 2026` on
  2026-10-15, matching the docs. `RangeFilter` enforces none of them, so nothing moves. `cursor` `minLength: 3` (jobs) and
  `cascade[].location[]` `minLength: 2` are documented (the latter on `CascadeTier.location`),
  not enforced, per the list-caps rule. Verified against the specs and changelog only — no
  live API call was made, so the new filters' runtime behaviour is as documented, not observed.
  *(2026-10-26: the API code settles the `tam_by_jobs` default at 10, so the docs mirror is the
  stale side; `cascade[].location` became an object on 2026-10-20, with 10-value lists — see
  the 2026-10-26 entry.)*

- **2026-09-22** — **`experiences[]` on `search.people` carries the matched position
  only — treat it as a single entry.** Resolved by the API owner after #27 challenged it;
  recorded here because the published sources still disagree and will mislead the next
  reader who checks them.

  What the three sources say, as of today:
  - `GET /changelog/`, 2026-09-21: "`experiences[]` on `/v2/search/people` now carries the
    single position that matched your search." **Correct.**
  - `docs.blitz-api.ai/api-reference/people-search/find-people`: "Every result carries the
    person's full position history in `experiences[]`, in profile order, **not just the
    position that matched your filters**." **Stale** — it describes pre-2026-09-21
    behaviour and explicitly negates the changelog's phrasing, so it reads as a live
    contradiction rather than a lag. Its two-positions-per-person response examples are
    stale for the same reason, and are *not* independent corroboration of its prose.
  - The runtime spec carries no `description` on the field, so it breaks no tie.

  #27 read the docs page as authoritative on the grounds that being the later statement
  does not beat being explicitly denied by the reference — reasonable from the published
  record alone, and the example payloads made it look stronger still. It was wrong anyway:
  the reference and its examples are both stale. **Lesson for the next sync: when the
  changelog and the reference page conflict, neither the docs prose nor its examples settle
  it — ask the API owner.** A docs example is evidence that a field *exists* (per the rule
  in §7); it is not evidence of cardinality, because examples are not regenerated on a
  behaviour change.

  The API owner's phrasing is "only the matched experience in most cases", so the SDK says
  the matched position and tells callers to write for one entry, rather than promising
  exactly one. `enrichment.person` stays the documented route to a whole career and is the
  actionable part either way. Docs-only — the field is `blitzList(Experience)` under any
  reading, so nothing in the schema moves. **Still outstanding upstream:** the reference
  page and its examples need correcting, and `blitz-api-py` carries the same hedge this
  entry just removed (its issue #30 / PR #24), so the two SDKs are divergent again until it
  is updated.

- **2026-09-22** — Cleared the three cross-SDK divergences `blitz-api-py` raised against
  PR #23 (issues #24, #25, #26), all folded into the same breaking release rather than
  deferred, since each is cheaper to take while callers are already re-reading their
  imports. **(1) `Company.specialties` now uses `blitzList`** (#24). It was the one
  `array | null` list still surfacing `null`, justified in the 2026-06-01 entry as "the
  API documents it as genuinely nullable" — which the runtime spec does not support:
  `specialties` is `anyOf[anyOf[array, null], null]` and `skills` is
  `anyOf[array, null]`, the same `array | null` either side of a redundant wrapper that
  is a schema-generation artefact, not a semantic distinction. Keeping it meant
  `company.specialties?.map()` needed a guard that `person.skills.map()` did not, which
  is the exact ad-hoc-guard problem `blitzList` exists to delete — and it made the two
  SDKs return different values for identical wire bytes. Type-level breaking
  (`string[] | null | undefined` → `string[]`), but only by removing a `null` callers
  had to handle. The rule in `CLAUDE.md` lost its "genuinely nullable" exemption
  clause with it: there is now no exempt list.
  **(2) Removed the `InsufficientCreditsError` alias** (#25, gap 1). Deprecated in
  2.0.0 "to be removed in a future major"; this is that major, and it survived one
  already. The compat test flipped to pinning the name's *absence* from the export
  surface, mirroring `test_insufficient_credits_alias_is_gone` on the Python side.
  **(3) `OffsetPage.has_next_page()` also requires a non-empty page** (#26). On
  `{ page: 2, total_pages: 9, results: [] }` the walk stopped costing seven round trips
  that return nothing — a stale or over-counted `total_pages` is plausible on an offset
  endpoint whose underlying set can shrink mid-walk. Non-breaking (it only ever stops
  earlier). Deliberately **not** mirrored onto `CursorPage`, which keeps paging through
  an empty page while the cursor is live: there a sparse intermediate page can precede a
  full one, so the same guard would truncate a valid walk. The asymmetry is now a comment
  on both classes so the next reader doesn't "fix" it into symmetry.
  **(4) Settled #25's gap 2, the 402 class name:** `FairUsageLimitError` →
  **`InsufficientRecordsError`**, matching `blitz-api-py`. Owner's call; JS moves, so JS
  takes the breakage. It was the single error name of the ten that differed across the two
  SDKs, and the one a user meets when they run out of records, so the divergence was
  concentrated in the worst place. The winning name describes the resource that ran out
  rather than the policy that rejected the call, which is also the vocabulary the rest of
  the API already uses (`records_used`, `records_remaining`, `fair_usage.records_remaining`).

  `FairUsageLimitError` ships as a deprecated alias bound to the same class object, on the
  2.0.0 precedent, scheduled for 4.0.0. Adding an alias in the same release that deletes
  `InsufficientCreditsError` is not a contradiction: that one had outlived its schedule by
  a major, this one starts its clock now. The alias covers `instanceof` and imports but
  **not** `error.name`, which comes from `new.target.name` and reads
  `"InsufficientRecordsError"` immediately — so string comparisons break in 3.0.0 rather
  than 4.0.0, and the README and the `@deprecated` tag both say so, since a silent break
  is the whole failure mode an alias exists to prevent.

- **2026-09-22** — Changelog re-pull before merging the sync branch, per the "start any sync
  at `GET /changelog/`" rule — which the 2026-09-15 pass had not re-run, so it missed two
  upstream entries and shipped three fields that were never there.
  **(1) Removed `Company.slogan`, `Company.revenue`, `Company.employee_growth` and the
  `EmployeeGrowth` model.** A field-path diff of every response model against the runtime
  spec found them to be the only SDK-side fields with no counterpart anywhere: the runtime
  spec has no `slogan`/`employee_growth` at all and carries `revenue` only as a
  *request-side* range filter (`company.revenue.min`/`max`), the docs mirror's company
  examples omit all three, and no changelog entry announces them. Typed, they would read
  `undefined` on every response while promising a value; the parse test could not catch it
  because the fixture in `test/data.ts` supplied the values it then asserted. Removed rather
  than kept: unlike `HQ.postcode`/`street` — which the spec *used* to document, so dropping
  them would break callers over an unannounced change — these were never documented, so
  nothing can be relying on them. `blitzObject` still preserves them as unknown keys if the
  API turns out to send them. Note this is **not** a breaking change against the released
  `2.0.0`: all three fields (and `EmployeeGrowth`) were added and removed inside this same
  unreleased branch, so no published version ever carried them — they need no
  `BREAKING CHANGE:` footer, and listing them as one would tell users to fix code that
  never compiled against a real release. **(2) `experiences[]` on `search.people` is back to the
  matched position only** (upstream 2026-09-21), reversing part of the 2026-09-15 change;
  `enrichment.person` still returns the whole career, which is now the reason to reach for
  it. No schema change — the field is the same `blitzList(Experience)` either way. See the
  2026-09-22 entry on #27 above for why this survived a challenge.
  **(3) `Unknown` widened** (upstream 2026-09-17): on the people- and job-side endpoints
  `company.industry.include` now also matches records with **no company attached**, not just
  companies with no industry value; `exclude` drops both. `search.companies` keeps the
  narrower meaning. `IndustryFilter` is shared by all of them, so its doc comment now splits
  the two readings instead of documenting only the `search.companies` one.
  **Verified unchanged:** every other response model matches the runtime spec field-for-field
  (the only remaining SDK-side extras are the deliberate `Location`/`HQ` superset fields), the
  request filters match the spec's request `properties` exactly, and the `cascade: 10` /
  50-entry caps, `profile_min_connections: 0` default, `422` body shape and search-side `503`
  are all still as documented.

- **2026-09-22** — Second code-quality audit, finishing what the 2026-09-16 pass started.
  All behaviour-preserving; no wire change. **(1)** The accessor layer the previous entry
  claimed to delete was only *half* deleted: the six call sites stopped passing
  `get_items`/`get_cursor`/`get_total_pages`, but `CursorPage`/`OffsetPage` still carried
  them as private fields and constructor params, now fed by two hardcoded lambda triples
  inside the factories. Pushing the `CursorEnvelope`/`OffsetEnvelope` constraint down onto
  the classes lets them read `response.results`/`.cursor`/`.total_pages` directly, so all
  six fields and six params are gone (`pagination.ts` 288 → 266). The duplicated
  "is the cursor usable" predicate in `has_next_page`/`get_next_page` collapsed into one
  `#next_cursor()`. **This is a public-surface break, and the only one in the audit that
  reaches a released API:** `CursorPage`/`OffsetPage` are re-exported from `index.ts`, so
  their constructors go 5 args → 3 and `TResponse` gains a
  `CursorEnvelope`/`OffsetEnvelope` constraint — anyone who constructed a page by hand, or
  named the type over a `TResponse` without `results`, has to change. Counted as acceptable
  rather than papered over with a compatible overload: the discarded 5-arg form also
  required a `fetch_page` closure that only `make_*_page_promise` can build, so the
  constructor is reachable but not usefully callable from outside, and an overload would
  resurrect the exact accessor layer this entry deletes. It ships in a release that is
  already breaking, with a `BREAKING CHANGE:` footer rather than a silent signature change.
  (Raised in review on PR #23; recorded here rather than reverted.) **(2)** New internal
  `resources/paginate.ts` with
  `cursor_page()`/`offset_page()`. The seven paginated methods each re-implemented the same
  three obligations — strip `max_items`, rewrite the paging key, thread `options` into
  *every* page fetch — which is the same remembered-convention problem `v2_response` solved
  for `fair_usage`; each method body is now one line. **(3)** `offset_fields(item)` in
  `envelopes.ts`, the counterpart to `cursor_fields`, spread into `EmployeeFinderResponse`
  (verified parsed key order still matches the wire exactly). Not wrapped in an envelope
  factory: the sole offset endpoint prefixes `company_linkedin_url`, and the offset wire
  order genuinely differs from the cursor one (`results` last, `max_results` before
  `results_length`) — one parameterised shape would be magic hiding that.
  **(4) Breaking (request):** `CompanyFilter.linkedin_url` moved to a new
  `PeopleCompanyFilter extends CompanyFilter`, used by `PeopleSearchParams` and
  `TamByPeopleParams`. `search.companies` accepts-then-silently-ignores the field — the
  identical failure mode that got `PeopleFilter.linkedin_url` removed one week earlier, so
  it gets the identical treatment rather than staying a documented superset field. Sending
  it to `search.companies` is now a compile error; the two people-side endpoints are
  unaffected. **(5)** The `fair_usage` sweep in `test/models.test.ts` was matching on
  `name.endsWith("Response")`, which silently skipped any endpoint model named otherwise —
  `KeyInfo` is proof those exist. Confirmed the hole by exporting a `/v2` model with no
  `fair_usage` named `BalanceSnapshot`: all 139 tests passed. Inverted to an explicit
  `SUB_MODELS` exemption list (every exported `ZodObject` must be a known nested model or
  carry `fair_usage`), which fails on that probe, and dropped the hand-maintained count of
  20 that the sweep was supposed to have replaced. A second assertion keeps the exemption
  list itself honest by checking each name still resolves to a real export.

- **2026-09-16** — Deduplicated the response/pagination layer after a code-quality audit
  found the "add an endpoint" checklist had become duplicated state that grew with every
  release (the `(r) => r.results` closure went 3 → 5 → 6 → 7 across feature commits, and
  the 9-line `max_results`/`cursor`/`max_items` params tail was byte-identical 7 times).
  Four layers, all behaviour-preserving: **(1)** new internal `types/envelopes.ts` with
  `v2_response(shape)`, which appends the shared `fair_usage` block — 19 copies of the
  same doc comment and 20 hand-written field declarations gone, and the block is now
  impossible to omit. **(2)** `cursor_envelope(item)` / `search_envelope(item)` build the
  six paginated envelopes (the latter adds `total_results`; the `tam_by_*` pair omits it,
  as the API does). Spread rather than `.extend()`ed so each envelope keeps the API's own
  field order — verified the parsed key order still matches the wire exactly. **(3)**
  `make_cursor_page_promise`/`make_offset_page_promise` now constrain `TResponse` to a
  `CursorEnvelope`/`OffsetEnvelope`, which the factories guarantee by construction, so all
  seven call sites drop both accessor closures and their (always inferable) explicit
  generic arguments — a paginated resource method fell from 8 body lines to 3, leaving
  only the per-endpoint path and schema. **(4)** `CursorPaginatedParams` /
  `OffsetPaginatedParams` base interfaces replace the seven repeated tails. Net **−132
  lines**. The `fair_usage` test stopped being a hand-maintained list of 20 names (which
  only checked models someone remembered to add) and became a sweep of the export surface;
  confirmed it bites by temporarily regressing one model off the factory. **Surface
  impact:** the emitted `.d.ts` is unchanged apart from doc comments, a cosmetic
  type-level reordering of `total_results`, the `extends` clauses themselves, and **two
  new exports** — `CursorPaginatedParams`/`OffsetPaginatedParams`, additive and now part
  of the public request vocabulary. `envelopes.ts` is internal, like `models.ts`.
  **Deliberately not done** (considered and rejected): merging `Location`/`HQ` (different
  wire keys); unifying `country_code`'s `string[]` vs `KeywordFilter` split (the API
  genuinely differs per endpoint — faithful mirroring); a `found_envelope(key, model)`
  factory (the payload key varies, so it would be magic hiding a simple shape); merging
  `CursorPage`/`OffsetPage` (genuinely different `has_next_page` logic, 687 lines of tests
  riding on them); collapsing the seven `{include, exclude}` filter interfaces (they are
  the public surface, and `Enum | (string & {})` already makes them mutually assignable —
  the safety is autocomplete-only by design).

- **2026-09-16** — Follow-up spec re-pull, one day after the 2026-09-15 sync. Upstream
  published two changelog entries; the spec delta is tiny and entirely additive.
  **(1)** `Industry` gained a 535th value, **`"Unknown"`** — a sentinel matching companies
  with *no* industry, usable in `include` (adds them to your list) or `exclude` (drops
  them). Before it, reaching those companies meant enumerating every other industry in
  `exclude`, which the 50-entry cap made impossible. Picked up by `pnpm gen:enums:fetch`
  with zero hand-editing; the generator's divergence check passed, confirming upstream
  added it consistently to all inlined copies. Note it lands **after** the alphabetical
  run (upstream appends), which the generator preserves — it mirrors spec order and does
  not sort. **(2)** Range filters now reject `min > max` with a `422` naming the field.
  Previously accepted and silently wrong: `company.revenue` 500'd, every other range
  returned no results. Pure server-side validation, no schema change — documented on
  `RangeFilter` (along with `max: 0` meaning *no upper bound*) because the failure mode
  moved from "empty page" to "thrown `APIStatusError`", which callers may need to handle.
  **(3)** The only other spec diff is `company.industry.include`/`exclude` losing their
  `default: []` — inert here, since the SDK never encodes request defaults (`to_jsonable`
  just drops `undefined`). No endpoints, fields, or constraints changed otherwise;
  verified by a field-and-constraint diff across both spec pulls. Stale `534` counts
  corrected in README/§5/§7.

- **2026-09-15** — Synced against the live spec + docs after the batch of upstream changes
  published on `GET /changelog/` that day. **(1) Two new endpoints.**
  `enrichment.person()` (`POST /v2/enrichment/person`, 1 record on success, free on a miss)
  returns `PersonEnrichmentResponse` = `{found, person, fair_usage}` — the same envelope as
  the reverse lookups, reusing the shared `Person`; named for the spec path, matching the
  `CompanyEnrichmentResponse`/`/v2/enrichment/company` precedent.
  `company.tam_by_people()` (`POST /v2/company/tam-by-people`, cursor-paginated, 1 record
  per result) returns `{company, matched_people}` matches — the people-side twin of
  `tam_by_jobs` (that one sizes accounts on who they're *hiring*, this one on who already
  works there) — and rides the existing `make_cursor_page_promise`, so it inherits the
  null-cursor stop and non-advancing-cursor guard for free.
  **(2) Breaking (response):** `Education.field_of_study` is **removed** — the API folded
  the field of study into `degree` (`"Bachelor of Science, Industrial Engineering"`).
  Guarded by the existing `Education` schema-shape assertion, which is exactly why that
  assertion exists: `blitzObject` would otherwise preserve a stray key and hide the change.
  **(3) Breaking (request):** `PeopleFilter.linkedin_url` **removed**. `/v2/search/people`
  stopped honouring it on 2026-09-11 — a request that still sends it *succeeds* but silently
  returns results for the other criteria, the worst possible failure mode — so the SDK turns
  it into a compile error. The filter survives on `company.tam_by_people`, so it moved to a
  new `TamPeopleFilter extends PeopleFilter` (which also carries `min_per_company`),
  mirroring the `TamJobFilter extends JobFilter` split rather than widening the shared
  filter. `CompanyFilter.linkedin_url` is untouched (still honoured on `search.people` and
  now `tam_by_people`; still ignored by `search.companies`).
  **(4) New response fields**, all additive on the superset models: `Location.postal_code` /
  `street_address` (person locations only), `Experience.job_contract_type` /
  `job_work_arrangement` (loose strings — free-form upstream, deliberately *not* pinned to
  the request-side `EmploymentType`/`WorkArrangement` enums). *(This entry also added
  `Company.slogan`/`revenue`/`employee_growth`; reverted 2026-09-22 — see the entry above,
  they are in neither spec.)* **(5) Semantics-only, documented not enforced:** `headline` is now
  derived as `<job title> | @<employer>`; `profile_picture_url` is always `null` (kept on
  the model, marked `@deprecated`, since the API still returns the key);
  `search.people`/`enrichment.person` return the *whole* career in `experiences[]`
  (*narrowed to the matched position for `search.people` on 2026-09-21 — see above*); every
  filter list is capped at 50 entries and `cascade` at 10 steps (documented on the filter
  interfaces, **not** validated client-side — see §9); `waterfall_icp`'s
  `profile_min_connections` server default is `0`, not 200. **(6)** API rate limit is now
  **10 req/s per endpoint** (50 on legacy plans); `DEFAULT_RATE_LIMIT_RPS` stays **5** —
  the published docs describe the SDK default as deliberately half the cap — so only the
  prose in `constants.ts`/README/§2/§9 changed. **(7)** `records_remaining: "unlimited"`
  needed no code change: `MeteredValue` already modelled it. Enums regenerated from the
  live spec: **zero drift**. Also rewrote §3 — the runtime spec now publishes real response
  `properties`, so a sync can diff against schemas instead of examples; the models stay
  hand-written (reasons in §3). Not yet mirrored in `blitz-api-py`.

- **2026-09-02** — Purged "credits" from the SDK's vocabulary; the API no longer uses the
  word (the live spec has **zero** occurrences — endpoints document `Cost: 1 record per
  result (max = max_results)` / `Cost: 0 records`, and usage is reported as
  `records_used`/`records_remaining`). The exported `InsufficientCreditsError` is renamed
  **`FairUsageLimitError`**, shipping **with** a deprecated `InsufficientCreditsError`
  alias bound to the same class object (not a subclass — that would make `instanceof
  InsufficientCreditsError` false for the error actually thrown), so the rename itself is
  **not** breaking; the branch's major bump comes from `KeyInfo.remaining_credits` →
  `records_remaining` instead. `FairUsageLimitError` rather than
  `InsufficientRecordsError` because the API's own `402` body reads *"Fair Use limit
  reached. Upgrade your plan at app.blitz-api.ai/billing…"*, and it pairs with the
  `FairUsage` model; the 402 status mapping, base class, and attributes are unchanged.
  `test/errors.test.ts` now asserts against that real message instead of an invented
  one. Everything else was doc-comment and README prose ("1 credit per result" → "1
  record per result", "credit balance" → "record balance", …). **Deliberately not
  scrubbed:** the `"Credit Intermediation"` industry value in the generated
  `enums.ts`/`enum-source.json` (real API enum data, and those files are never
  hand-edited); the `remaining_credits` literal in the `models.test.ts` shape guard (it
  names the *old API field*, so renaming it would disarm the assertion); and this
  decision log, which records the old names on purpose. **Known drift:** `blitz-api-py`
  still exports `InsufficientCreditsError` — being mirrored separately.
- **2026-09-02** — Synced against the live spec after the upstream changes announced
  on `GET /changelog/`. **(1) Breaking:** `KeyInfo.remaining_credits` →
  **`records_remaining`** (API-side rename on 2026-09-01, aligning key-info with
  `fair_usage.records_remaining` and the `x-records-remaining` header). Guarded by a
  schema-shape assertion, since `blitzObject` would otherwise preserve the old raw key
  and let a value-only test pass. **(2)** Every `/v2` response (and the `402` body)
  now carries a **`fair_usage`** block; modeled once as `FairUsage` in `shared.ts` and
  added as `fair_usage: FairUsage.nullish()` to all 18 envelopes — optional so an older
  deployment's response still parses; a test asserts the field is declared on every
  `/v2` model (`/changelog/`, a top-level array, is exempt). The previously
  private `CreditValue` union became the shared, exported **`MeteredValue`**
  (`number | "unlimited"`), now used by both `KeyInfo` and `FairUsage`. The companion
  `x-credit-*` → `x-records-*` header rename is a no-op here: the SDK reads neither.
  Also fixed a stale `TAM_BY_JOBS` cursor assertion in `models.test.ts` that had been
  failing on `main`. Not yet mirrored in `blitz-api-py`.
- **2026-08-13** — Added `company.tam_by_jobs()` (`POST /v2/company/tam-by-jobs`, cursor-paginated,
  new `client.company` namespace; the streamed item is a `{ company, matched_jobs }` match reusing
  shared `Company`, and the response carries **no `total_results`**; `min_per_company` via
  `TamJobFilter extends JobFilter` so the shared `JobFilter` stays clean; `company` reuses
  `JobCompanyFilter`) and the public `changelog.list()` (`GET /changelog/`, new `client.changelog`
  namespace; not paginated; response is a top-level `blitzList(ChangelogEntry)`; `type` a free-form
  string). Added the SDK's first GET query params: `build_url(baseUrl, path, query?)` + a trailing
  `query?` on `client.request`, with the per-endpoint rate limiter still keyed on the base path.
  Fixed the enum generator to skip the `responses` subtree — the live spec's changelog response
  `type` enum otherwise mapped onto `CompanyType` (`PROPERTY_TO_CLASS["type"]`) and broke
  `gen:enums:fetch`. Mirrored 1:1 in `blitz-api-py`.
- **2026-07-23** — Closed parity gaps found by auditing against the live spec (source of
  truth) field-by-field. **(1)** `KeyInfo.remaining_credits`
  and `max_requests_per_seconds` widened to `number | "unlimited"` — the API returns the literal
  `"unlimited"` on unlimited plans, which a `number`-only schema **rejected** (`APIResponseValidationError`).
  **(2)** `Education.school` → **`school_name`** and added `field_of_study`: the server always emits
  `school_name`, so the old typed `school` field never populated (the real value survived only as an
  untyped passthrough key). Not a real break — the renamed field was always empty. Guarded by a
  schema-shape assertion since `blitzObject` would otherwise preserve the raw key. This is a shared
  `Location`/`Education`-style superset model, so every Person-returning endpoint benefits.
  **(3)** `DomainToLinkedinResponse` gained `company_name` + `other[]` (new `DomainToLinkedinMatch`).
  **(4)** Request-side additions: `PeopleFilter.linkedin_url` and `WaterfallIcpParams.profile_min_connections`
  (both in the spec, previously unexpressible via the typed surface). **(5)** `CascadeTier.location`
  and `include_headline_search` made optional (spec requires only `include_title`); `current_date`'s
  `region` made optional (spec has a default). All mirrored 1:1 in `blitz-api-py`. `CompanyFilter.linkedin_url`
  is a documented superset field (applies on `search.people` only; `search.companies` ignores it).

- **2026-07-22** — Added the Job Search endpoints and realigned the people location
  filter. **(1)** New `client.jobs` namespace (its own OpenAPI tag, so its own module
  per the one-module-per-tag rule) with `jobs.search()` → `POST /v2/jobs/search` and
  `jobs.company()` → `POST /v2/jobs/company`. Both are cursor-paginated through the
  existing `make_cursor_page_promise`, so they inherit the null-cursor stop and the
  non-advancing-cursor guard for free; server-side cap is 5,000 jobs per query, 50 per
  page. `jobs.company()` takes no default `= {}` because `company_linkedin_url` is
  required (the API 422s without it) — it follows the `search.employee_finder`
  precedent, not the `search.companies` one. Response models live in `types/jobs.ts`
  and reuse the shared `Location`. **(2)** Three enums added to `PROPERTY_TO_CLASS`:
  `seniority`→`Seniority`, `employment_type`→`EmploymentType`,
  `work_arrangement`→`WorkArrangement`. `company.size` maps onto the **existing**
  `EmployeeRange` class rather than getting its own: the value lists are byte-identical,
  and two properties sharing one class name collapses to a single output key (verified —
  the regeneration is a pure append). If upstream ever forks them, the generator's
  divergence check throws and names both spec paths, which is the intended human
  decision point. `job.field` is deliberately left unmapped — it is free-form upstream
  and must never become an enum. **(3)** **Breaking**: `PeopleLocationFilter.city` went
  from `string[]` to `KeywordFilter` (`{include, exclude}`), matching the live spec.
  No README sample or test exercised it, so nothing else failed — which is exactly why
  it needs calling out. **(4)** `JobCompanyFilter` cannot reuse `CompanyFilter`: its
  `hq.country_code` is an include/exclude object (not `string[]`), it has no
  `continent`/`sales_region`, and `size` is include-only. `is_agency` is typed
  `boolean`, not `boolean | null` — `to_jsonable` strips `null`, so omission is the only
  way to express the spec's tri-state "both", and it means the same thing.
- **2026-06-19** — Synced three endpoints to the live spec. **(1)** The company
  search filter (`CompanyFilter`, shared by `search.people`/`search.companies`)
  gained `total_funding`/`last_funding_amount`/`last_funding_year` (ranges),
  `last_funding_type` (new `LastFundingTypeFilter` over the new generated
  `LastFundingType` enum — added `last_funding_type` to `PROPERTY_TO_CLASS`), and
  `lead_investors` (keywords); `CompanyHQFilter` gained `state`. Requests are
  TS-only, so these are non-breaking pass-through fields. **(2)** The two employee
  distribution endpoints **moved + were renamed** to follow the spec (now tagged
  *Company Enrichment*): `utils.company_employment_distribution` →
  `enrichment.company_distribution_by_country`
  (`/v2/enrichment/company-distribution-by-country`) and
  `utils.company_department_distribution` →
  `enrichment.company_distribution_by_department`
  (`/v2/enrichment/company-distribution-by-department`); response models moved to
  `types/enrichment.ts` and were renamed (`Company{Employment,Department}Distribution`
  → `CompanyDistributionBy{Country,Department}Response`). **Breaking** surface change.
  PascalCase type names follow the **OpenAPI spec**, not the Python SDK: the field key
  `last_funding_type` → `LastFundingType`, and the paths
  `company-distribution-by-{country,department}` → `CompanyDistributionBy…Response`
  (matching the method names). The spec defines no named types of its own
  (`components.schemas` is empty, responses are example-only), and the merged Python
  SDK chose identifiers that drift from the spec path/field (`FundingType`,
  `CompanyCountryDistributionResponse`) — we intentionally do **not** mirror those.
  The snake_case wire surface (methods, params, response keys) stays 1:1 with both the
  API and Python.
- **2026-06-03** — Enum generator now pulls from the live OpenAPI spec
  (`https://api.blitz-api.ai/openapi`) instead of a hand-vendored file.
  `scripts/gen-enums.ts --fetch` walks the spec, maps each inlined enum to a name
  by its owning request property (`PROPERTY_TO_CLASS`), collapses the 6–12
  byte-identical duplicate occurrences, de-dups exact-repeat values, and rewrites
  both the committed cache `openapi/enum-source.json` and `src/types/enums.ts`.
  Verified byte-identical to the previous output for all enums (incl. the
  double-escaped `Women\\'s Handbag Manufacturing`). Kept the drift guard
  **offline** (only `--fetch` hits the network): CI's `pnpm gen:enums:check`
  re-renders from the committed cache and never depends on the network or breaks
  on upstream change — refreshes land as deliberate PRs. The generator **throws**
  (rather than silently shrinking output) if a mapped enum is missing upstream or
  its duplicate occurrences diverge, and warns-and-ignores an unmapped enum.
  The `publish` job in `release.yml` adds a **release-time sync gate**: it runs
  `gen:enums:fetch` and fails if the regenerated `src/types/enums.ts` differs from
  what's committed, so no release can ship enums stale vs prod. It diffs only the
  rendered `enums.ts` (which carries no spec metadata), so a `spec_version`-only
  bump never spuriously blocks a release (the only CI use of the network; per-PR
  `ci.yml` stays offline).
- **2026-06-02** — Closed three parity gaps found by comparing against `blitz-api-py`:
  **(G1)** timeouts are now **terminal** — the request loop only retries *pre-response*
  network errors, never a timeout, because `fetch`+`AbortSignal.timeout` can't tell
  whether a per-result-billed POST already reached the server (Python distinguishes
  connect- vs read-phase via httpx; fetch can't, so we err on not re-billing).
  **(G2)** a 2xx body that isn't JSON or fails Zod now raises `APIResponseValidationError`
  (a `BlitzError`) instead of leaking a raw `ZodError`; merged `parse_json_body` +
  `parse_model` into `parse_success_body`. **(G3)** added a per-call `timeout` via an
  options-bag second arg (`method(params, { timeout })`), threaded through
  `client.request` and propagated across paginated page fetches. Left the pagination
  *surface* naming and the sync-client/context-manager omissions as intentional.
- **2026-06-01** — Hardened list-field parsing: introduced `blitzList(item)` and
  replaced every response `z.array(...).default([])` with it. `.default([])` only
  fills `undefined`, so an explicit `null` from the API threw a `ZodError` (escaping
  the `BlitzError` hierarchy and breaking the forward-compat guarantee). `blitzList`
  coerces `null` and `undefined` to `[]`; `Company.specialties` stays `.nullish()` by
  design *(reversed 2026-09-22 — the spec does not support the exemption)*. Added a
  regression parse test for `null` lists (top-level + nested).
- **2026-06-01** — Initial TS SDK, ported from `blitz-api-py`. Zod v4 (responses) +
  TS interfaces (requests); async-only; snake_case everywhere (user decision, for
  1:1 docs/Python parity); release-please + npm OIDC; hand-written response models;
  vendored `enum-source.json`. Added the missing `waterfall-icp` envelope fields
  caught by cross-checking the live OpenAPI examples.
- **2026-06-01** — Added auto-pagination (`PagePromise`/`Page`, cursor + offset),
  Stainless/OpenAI-style adapted to snake_case. Changed the return type of
  `search.people`/`companies`/`employee_finder` to `PagePromise` (acceptable pre-1.0).
- **2026-06-01** — Eng-review hardening of pagination: extracted the duplicated
  `people`/`companies` cursor wiring into `make_cursor_page_promise` (offset kept on its
  own `make_offset_page_promise`), and added a non-advancing-cursor guard to `CursorPage`
  that throws `BlitzError` when the API returns the cursor it was just given (prevents an
  infinite `for await` loop). Expanded `test/pagination.test.ts` to cover the guard,
  `companies` streaming, early `break`, error propagation through `PagePromise`,
  single-page cursor, explicit start cursor/page, and offset `iter_pages`.
- **2026-06-01** — Second eng review (cost-safety): `max_results` is page size and the
  API bills per result, so an unbounded `for await` can silently pull/charge for tens of
  thousands of records. Added a client-side `max_items` total cap (threaded through both
  factories → `PagePromise`, capped via a `take` generator, stripped from the wire) plus
  `PagePromise.collect()`. Expanded tests with the full `max_items` suite, mid-stream
  page-fetch failures (500/429/network on page 2, cursor + offset), empty-page
  continuation, and absent/zero pagination metadata.
