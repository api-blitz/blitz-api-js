# blitz-api-js

[![npm version](https://img.shields.io/npm/v/blitz-api-js.svg)](https://www.npmjs.com/package/blitz-api-js)
[![types included](https://img.shields.io/npm/types/blitz-api-js.svg)](https://www.npmjs.com/package/blitz-api-js)
[![CI](https://github.com/api-blitz/blitz-api-js/actions/workflows/ci.yml/badge.svg)](https://github.com/api-blitz/blitz-api-js/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/npm/l/blitz-api-js.svg)](./LICENSE)

The typed TypeScript SDK for the [Blitz API](https://blitz-api.ai) — B2B data,
search, and enrichment.

- **Fully typed** — Zod-validated response models with inferred TypeScript types
  and editor autocomplete; ships `.d.ts` (ESM) and `.d.cts` (CJS).
- **Async, `fetch`-based** — a single `BlitzAPI` class; every method returns a
  `Promise`. Works on Node 20+ and any runtime with a global `fetch`.
- **Resilient** — built-in client-side rate limiting, retries with backoff on
  `429`/`5xx`/network errors, and a typed exception hierarchy.
- **Forward-compatible** — fields the API adds later are preserved, never dropped
  or rejected.
- **1:1 with the API** — request and response field names are **snake_case**,
  exactly matching [docs.blitz-api.ai](https://docs.blitz-api.ai).

> Create and manage API keys at [app.blitz-api.ai](https://app.blitz-api.ai).

> **Billing.** Blitz bills **per result**. A bare `for await` over a search
> streams every match up to the server-side limit (people: 50k results), which can be a
> lot of records. Bound spend with **`max_items`** (a client-side total cap, never sent
> on the wire) — details in [Pagination](#pagination).

## Contents

- [Installation](#installation)
- [Quickstart](#quickstart)
- [Example: find, enrich, collect](#example-find-enrich-collect)
- [Authentication](#authentication)
- [Endpoints](#endpoints)
- [Pagination](#pagination)
- [Configuration](#configuration)
- [Usage & rate limit (`fair_usage`)](#usage--rate-limit-fair_usage)
- [Error handling](#error-handling)
- [Forward compatibility](#forward-compatibility)
- [Development](#development)

## Installation

```bash
npm install blitz-api-js
# or: pnpm add blitz-api-js   /   yarn add blitz-api-js   /   bun add blitz-api-js
```

Requires Node.js 20+. Ships both ESM and CommonJS builds.

## Quickstart

```ts
import { BlitzAPI } from "blitz-api-js";

// api_key defaults to the BLITZ_API_KEY environment variable.
const client = new BlitzAPI();

// Health-check the key before a batch job.
const info = await client.account.key_info();
console.log(info.valid, info.records_remaining, info.max_requests_per_seconds);
// Result limits per search endpoint: page size and total across all pages.
for (const limit of info.limits) console.log(limit.path, limit.max_results_per_page, limit.max_results_total);

// LinkedIn profile URL -> verified work email.
const email = await client.enrichment.email({
  person_linkedin_url: "https://www.linkedin.com/in/example-person",
});
if (email.found) console.log(email.email);

// Search people with typed, autocompleted filters (snake_case, 1:1 with the API).
// List methods are paginated; iterate one page's items via `.data` (or stream
// every page with `for await` — see Pagination below).
const page = await client.search.people({
  company: { industry: { include: ["Software Development"] } },
  people: { job_level: ["VP"] },
  max_results: 10,
});
for (const person of page.data) {
  console.log(person.full_name, person.headline);
}
```

CommonJS works too:

```js
const { BlitzAPI } = require("blitz-api-js");
```

## Example: find, enrich, collect

A complete flow — find people, enrich each one's verified work email, collect the
contacts. `max_items` caps the total fetched so the run can't surprise you with records.

```ts
import { BlitzAPI } from "blitz-api-js";

const client = new BlitzAPI(); // reads BLITZ_API_KEY

// 1. Find up to 25 VPs at software companies (snake_case filters, 1:1 with the API).
const leads = await client.search
  .people({
    company: { industry: { include: ["Software Development"] } },
    people: { job_level: ["VP"] },
    max_results: 25,
    max_items: 25, // client-side total cap — bounds record spend
  })
  .collect();

// 2. Enrich each lead's verified work email from their LinkedIn profile URL.
const contacts: { name?: string | null; email?: string | null }[] = [];
for (const person of leads) {
  if (!person.linkedin_url) continue;
  const result = await client.enrichment.email({
    person_linkedin_url: person.linkedin_url,
  });
  if (result.found) {
    contacts.push({ name: person.full_name, email: result.email });
  }
}

console.log(`Collected ${contacts.length} contacts`);
```

What comes back is typed and snake_case. A `person` from the search above (fields are a
**superset** — only what the profile has is populated, and unknown fields the API adds
later are preserved, typed as `unknown`):

```ts
{
  full_name: "Jordan Lee",
  headline: "VP of Engineering | @Acme", // built from experiences[0], the matched position
  linkedin_url: "https://www.linkedin.com/in/example-person",
  location: { city: "San Francisco", state_code: "CA", country_code: "US", continent: "North America" },
  experiences: [
    { job_title: "VP of Engineering", company_name: "Acme", job_is_current: true, job_duration_months: 19 },
  ],
  // first_name, last_name, skills, education, certifications, … also present
}
```

`experiences[]` on a **search** result carries the position that matched your query —
in practice a single entry — not the person's career. `search.people`,
`search.employee_finder` (the current job at the company) and `search.waterfall_icp` each
return one entry. Write your code for one position and don't index past it. If you need the whole
career in profile order, `client.enrichment.person({ person_linkedin_url })` returns the
same `person` shape with every position held (1 record on success, free on a miss):

```ts
const { found, person } = await client.enrichment.person({
  person_linkedin_url: "https://www.linkedin.com/in/example-person",
});
```

And `enrichment.email(...)` returns:

```ts
{
  found: true,
  email: "jordan@acme.com",
  all_emails: [{ email: "jordan@acme.com", email_domain: "acme.com" }],
}
```

## Authentication

Pass the key explicitly or via the `BLITZ_API_KEY` environment variable:

```ts
const explicit = new BlitzAPI({ api_key: "sk_..." }); // explicit
const fromEnv = new BlitzAPI();                        // reads BLITZ_API_KEY
```

The key is sent in the `x-api-key` header. Never expose it in client-side code —
always call the API from your backend.

## Endpoints

All methods are grouped into eleven namespaces:

| Namespace | Methods |
| --- | --- |
| `client.account` | `key_info()` |
| `client.search` | `people()`, `companies()`, `employee_finder()`, `waterfall_icp()` |
| `client.jobs` | `search()`, `company()` |
| `client.company` | `tam_by_jobs()`, `tam_by_people()` |
| `client.enrichment` | `person()`, `email()`, `phone()`, `email_to_person()`, `phone_to_person()`, `company()`, `domain_to_linkedin()`, `linkedin_to_domain()`, `company_distribution_by_country()`, `company_distribution_by_department()` |
| `client.utils` | `current_date()` |
| `client.changelog` | `list()` |
| `client.feedback` | `send()` |
| `client.identity` | `person_match()`, `company_match()` |
| `client.privacy` | `opt_outs()` |
| `client.signal` | `employee_growth()`, `employee_growth_by_job_title()`, `job_posting_growth()`, `job_posting_growth_by_job_title()` |

Each method takes a single options object (snake_case keys) and returns a typed,
Zod-validated response (also snake_case). Enum-backed filter fields (e.g.
`industry`, `job_level`, `continent`) accept either a known value — autocompleted
from a union like `Industry` — or any raw string, so a value missing from the
vendored taxonomy never blocks you.

```ts
import { INDUSTRY } from "blitz-api-js"; // the full value array (536 values: 535 industries and "Unknown")
import type { CompanyFilter, Industry } from "blitz-api-js";
```

The eight list methods — `search.people`, `search.companies`, `search.employee_finder`,
`jobs.search`, `jobs.company`, `company.tam_by_jobs`, `company.tam_by_people`,
`privacy.opt_outs` — return a
paginated `PagePromise` instead of a plain response (see [Pagination](#pagination)).
`waterfall_icp`, `changelog.list`, `feedback.send`, and the `enrichment`/`identity`/`signal`/`utils`/`account`
methods return their response directly.

The two `client.company` methods build a Total Addressable Market of companies, each
result a company plus a match count (1 record per result): `tam_by_jobs` sizes accounts
on **who they are hiring**, `tam_by_people` on **who already works there**.
`client.changelog.list` returns the **public** API changelog (no records, no key
required, not paginated):

```ts
// TAM: companies hiring for a role, with ≥3 matching postings each.
for await (const match of client.company.tam_by_jobs({
  job: { title: { include: ["Account Executive"] }, min_per_company: 3 },
  company: { industry: { include: ["Software Development"] } },
  max_results: 50,
  max_items: 200,
})) {
  console.log(match.company?.name, match.matched_jobs);
}

// TAM: companies that already employ ≥3 of your buyer persona.
for await (const match of client.company.tam_by_people({
  people: { job_title: { include: ["Head of Sales"] }, min_per_company: 3 },
  company: { industry: { include: ["Software Development"] } },
  max_results: 50,
  max_items: 200,
})) {
  console.log(match.company?.name, match.matched_people);
}

// Public changelog, last 30 days.
const entries = await client.changelog.list({ days: 30 });
for (const e of entries) console.log(e.date, e.type, e.title);
```

`client.feedback.send` sends a bug report, a feature request, or any other feedback to
the Blitz team (0 records; every API key can call it, whatever endpoints the key has
access to). `subject` (up to 200 characters), `message` (up to 4,000) and `contact` (the
email address where the Blitz team can reach you) are all required. It returns a
confirmation, with no ticket id and no reply:

```ts
const sent = await client.feedback.send({
  subject: "Company search returns no results for French software companies",
  message: "POST /v2/search/companies returns 0 results (request id …). I expected about 200 companies.",
  contact: "jane@example.com",
});
console.log(sent.success, sent.message);
```

The two `client.identity` methods find the person behind a name, or the company behind a
name, a domain or a LinkedIn URL. Each returns a `status` of `matched` (the answer is in
`match`, with a `confidence` from 0 to 1), `ambiguous` (choose among up to 10
`candidates`) or `not_found`. 1 record for `matched` or `ambiguous`, 0 records for
`not_found`. `person_match` needs `last_name`; `company_match` needs at least one of
`company_name`, `company_domain` and `company_linkedin_url`:

```ts
const person = await client.identity.person_match({
  last_name: "Durand",
  first_name: "Marie",
  company_domain: "acme.com",
  job_title: "Head of Finance",
});
if (person.status === "matched") console.log(person.match?.linkedin_url, person.match?.confidence);

const company = await client.identity.company_match({ company_name: "Acme", location: "Lyon, France" });
for (const c of company.candidates) console.log(c.name, c.domain, c.confidence);
```

`client.privacy.opt_outs` lists the people your account received who asked to have their
data deleted or not sold or shared, and who were removed in the last 90 days, newest first
(0 records; every API key can call it). Each opt-out has a stable `id`, `requested_at`
(`YYYY-MM-DD`), `action` (`delete_and_suppress`: delete the data you received and add these
identifiers to your suppression list), and only the values your account received, as
plain values: `linkedin_urls` as they are, `emails` trimmed and in lower case, `phones` in
E.164 (`+`, country code, number). Put an email trimmed and in lower case, and a phone in
E.164, to match your own contacts. `max_results` is 1 to 100 per page (default 50):

```ts
const optedOut = new Set<string>();
for await (const optOut of client.privacy.opt_outs()) {
  for (const email of optOut.emails) optedOut.add(email);
  for (const phone of optOut.phones) optedOut.add(phone);
}
const remove = optedOut.has(" Jane.Doe@Example.com ".trim().toLowerCase());
```

The four `client.signal` methods count, month by month for 12 months, the employees of a
company (`employee_growth`, `employee_growth_by_job_title`) or the jobs it posted
(`job_posting_growth`, `job_posting_growth_by_job_title`). Each takes a
`company_linkedin_url` and returns `months`, one `{ month, count }` per month (`month` is
`YYYY-MM`). The employee counts are taken on the last day of each of the 12 months that end
two months ago; the job posting counts cover the last 12 months, the current month up to
today. `employee_growth` filters by `job_function` (default `All`) and `country_code` (where
the people live, default `World`), `job_posting_growth` by `country_code` (the job location).
The two `_by_job_title` methods take `job_titles` (1 to 50 phrases: `[Head of Sales]` matches
the whole title exactly, `"Head of Sales"` the words side by side) and `country_codes`
(default `["World"]`). 1 record when at least one month is above zero; an unknown company
gives `found: false` with no months, for 0 records:

```ts
const headcount = await client.signal.employee_growth({
  company_linkedin_url: "https://www.linkedin.com/company/openai",
  job_function: "Engineering",
  country_code: "US",
});
for (const m of headcount.months) console.log(m.month, m.count);

const postings = await client.signal.job_posting_growth_by_job_title({
  company_linkedin_url: "https://www.linkedin.com/company/openai",
  job_titles: ["Software Engineer", "[Head of Sales]"],
  country_codes: ["US", "FR"],
});
if (postings.found) console.log(postings.months.map((m) => m.count));
```

`is_recent_hire` (people whose job started in the last 90 days) sits inside the `people`
object on `search.people` and `company.tam_by_people`, inside each `cascade` tier on
`search.waterfall_icp`, and is a top-level field on `search.employee_finder` and both
`enrichment.company_distribution_by_*` methods. `search.people` and `search.waterfall_icp`
can also match past jobs: `include_past_jobs` (in the same place) adds them, and
`job_is_current` on the returned `experiences[]` entry says which kind matched.

```ts
// Recent hires at companies whose email runs on Google, graduated since 2015, past jobs included.
for await (const person of client.search.people({
  company: { mx: { provider: { include: ["google"] } } },
  people: {
    is_recent_hire: true,
    include_past_jobs: true,
    job_title: { include: ["Head of Sales"] },
    education: { end_year: { min: 2015 } },
  },
  max_items: 100,
})) {
  console.log(person.full_name, person.experiences[0]?.job_is_current);
}
```

`country_code`, `continent` and `sales_region` take `include` and `exclude` lists in
`people.location`, in `company.hq` and in the `location` of a waterfall tier. `exclude`
never drops a record with no value on file, and a plain list is still accepted and read
as `include`. A country code has two letters, in any letter case, and `UK` is read as
`GB`. A value of any other length is a `422`, except `WORLD` in the codes to keep, which
means every country. A country code list takes up to 150 codes; the other filter lists
take up to 50 entries, and 10 in the `location` of a waterfall tier. `people.job_description`
on `search.people` and
`company.tam_by_people` matches phrases against the description of the job (`include` up
to 50 phrases, `exclude` up to 20), and `company.mx` also filters `jobs.search` and
`company.tam_by_jobs`. Each company carries `revenue_range`, the label of its yearly
revenue band (`null` when the band is unknown).

```ts
// People in Europe, outside France and Germany, whose job description mentions outbound.
for await (const person of client.search.people({
  company: { hq: { sales_region: { exclude: ["APAC"] } } },
  people: {
    job_description: { include: ["outbound prospecting"], exclude: ["internship"] },
    location: {
      continent: { include: ["Europe"] },
      country_code: { exclude: ["FR", "DE"] },
    },
  },
  max_items: 100,
})) {
  console.log(person.full_name, person.location?.country_code);
}
```

`search.employee_finder` also takes `job_title` and `job_description`, each an
`{ include, exclude }` pair of phrase lists. They are matched against the person's current
job at the company, the same job as `job_level`, `job_function` and `is_recent_hire`. Wrap a
`job_title` phrase in `[brackets]` to match the whole title exactly; `job_description` has
no exact match. Each list takes up to 50 phrases (`job_description.exclude`: 20).

Put words in double quotes inside a phrase, such as `'"Head of Sales"'`, to match them side
by side and in that order. Words outside the quotes must still all match, in any order. This
works in the job title, job description, education, city, state, company name, keywords and
lead investor filters of the search, TAM and jobs methods.

```ts
// Sales leaders at one company whose job description mentions Salesforce, interns left out.
for await (const person of client.search.employee_finder({
  company_linkedin_url: "https://www.linkedin.com/company/openai",
  job_title: { include: ["[Head of Sales]", "Account Executive"], exclude: ["Intern"] },
  job_description: { include: ["Salesforce"] },
  max_items: 100,
})) {
  const job = person.experiences[0];
  console.log(person.full_name, job?.job_title, job?.job_duration_months);
}
```

Every `experiences[]` entry carries `job_duration_months`: the number of months in the
position, up to the current month for a current position and up to `job_end_date` for a
past one (the start and end months both count). It is `null` when `job_start_date` is
missing, or when a past position has no `job_end_date`.

## Pagination

`search.people`, `search.companies`, `jobs.search`, `jobs.company`,
`company.tam_by_jobs`, `company.tam_by_people` and `privacy.opt_outs` are **cursor**-paginated;
`search.employee_finder` is
**page**-paginated. Each returns a `PagePromise` you can either `await` for the first
page or `for await` to stream every item across all pages — each page is fetched on
demand, through the client's rate limiter.

> **`max_results` is the page size, not a total.** It's "results per page" (up to 50, or
> your plan's `max_results_per_page` from `key_info().limits`), and
> the API **bills 1 record per result returned**. A bare `for await` streams *every*
> match up to the server-side limit (by default people / companies / TAM: 50k results;
> employee finder: 10k; jobs: 5k; your plan's values are `max_results_total` in
> `key_info().limits`), which can be a lot of records. To bound it, pass **`max_items`** (a
> client-side total cap — never sent on the wire), `break` out of the loop, or drive
> pages manually.

```ts
// Stream up to max_items results across pages, then stop fetching:
for await (const person of client.search.people({ company: {/* … */}, max_results: 50, max_items: 200 })) {
  console.log(person.full_name);
}

// Or collect into an array (also honors max_items):
const people = await client.search.people({ max_results: 50, max_items: 200 }).collect();

// Or take the first page and drive pagination manually (uncapped — your loop, your call):
const page = await client.search.companies({ max_results: 25 });
page.data; // Company[] — items on this page
page.response.total_results; // the full parsed response (snake_case, 1:1 with the API)
if (page.has_next_page()) {
  const next = await page.get_next_page();
}

// Or iterate page-by-page:
const first = await client.search.employee_finder({ company_linkedin_url: "…", max_results: 50 });
for await (const p of first.iter_pages()) {
  console.log(`page ${p.response.page}/${p.response.total_pages} — ${p.data.length} items`);
}

// Jobs are cursor-paginated too — surface hiring signals matching your ICP:
for await (const job of client.jobs.search({
  job: { title: { include: ["Head of Sales"] }, date_posted: { last_days: 30 } },
  company: { industry: { include: ["Software Development"] }, size: { include: ["51-200"] } },
  max_results: 50,
  max_items: 200,
})) {
  console.log(job.company_name, job.title, job.location?.city);
}
```

`max_items` caps how many items `for await` / `collect()` yield and stops fetching once
reached; it bounds the total fetched to within one page (`≈ ceil(max_items / max_results)
* max_results`), so tune `max_results` too for tight spend control. Auto-pagination
otherwise stops when the API signals the end (`cursor: null`, or `page` beyond
`total_pages`). `search.waterfall_icp` returns a single ranked result set, and
`changelog.list` returns a plain array — neither is paginated.

## Configuration

```ts
const client = new BlitzAPI({
  api_key: undefined, // falls back to BLITZ_API_KEY
  base_url: "https://api.blitz-api.ai",
  timeout: 30, // default per-request timeout, seconds (via AbortSignal.timeout)
  max_retries: 3, // retries on 429 / 5xx / pre-response network errors
  rate_limit_rps: 5, // per-endpoint client-side token bucket; null to disable
  fetch: undefined, // custom fetch implementation (tests / runtimes)
});

// Override the timeout for a single call — pass an options object as the last
// argument to any method (it never appears on the wire):
await client.enrichment.email({ person_linkedin_url: "…" }, { timeout: 5 });
```

The client-side rate limiter is a token bucket applied **per endpoint**, mirroring the API,
whose limit is itself per endpoint. The API's limit depends on your plan — 5 req/s on the
free trial, 10 on Start, 25 on Scale, custom on Build Your Infra (plans created before
2026-09-30 run at 50) — and is counted per account (all its API keys share it) and per
endpoint, over a 1-second window: e.g. `enrichment.email` and `enrichment.phone` get
separate budgets. Check yours via
`(await client.account.key_info()).max_requests_per_seconds`. Each endpoint gets its own
bucket that admits at most `rate_limit_rps` requests per second, so a single client instance
stays under the limit on every endpoint, and a burst on one never throttles another. The
default `5` is the free-trial limit — raise it to your key's `max_requests_per_seconds` to
use the full budget. Across multiple processes (or several keys of one account) you may still
hit `429` — the retry path handles that.

## Usage & rate limit (`fair_usage`)

Every `/v2` response carries a `fair_usage` block reporting what the request cost
and what is left, so you can meter a batch job without a second `key_info()` call:

```ts
const email = await client.enrichment.email({ person_linkedin_url: url });
const usage = email.fair_usage;
console.log(usage?.records_used);                    // records this request consumed
console.log(usage?.records_remaining);               // number, or "unlimited"
console.log(usage?.next_reset_at);                   // null on an unlimited plan
console.log(usage?.rate_limit?.remaining_this_second);
console.log(usage?.request_id);                      // quote this id to support
```

On a paginated method the block belongs to each page's raw body, so read it off
`.response`:

```ts
const page = await client.search.people({ company: { /* … */ }, max_results: 50 });
console.log(page.response.fair_usage?.records_used);
```

`rate_limit` is absent on `account.key_info()`, the one endpoint that is not rate
limited. `feedback.send()` and `privacy.opt_outs()` return no `fair_usage` block. Every field is optional, so a response from a deployment that predates
the block still parses.

## Error handling

```ts
import {
  APIConnectionError,
  APIResponseValidationError,
  APIStatusError,
  APITimeoutError,
  AuthenticationError,
  BlitzError,
  InsufficientRecordsError,
  NotFoundError,
  RateLimitError,
  ServerError,
} from "blitz-api-js";

try {
  await client.enrichment.email({ person_linkedin_url: "..." });
} catch (err) {
  if (err instanceof InsufficientRecordsError) {
    // 402 — Fair Use record limit reached; err.fair_usage?.next_reset_at says when it resets
  } else if (err instanceof AuthenticationError) {
    // 401 — missing or invalid key, or no access to this endpoint (read err.message)
  } else if (err instanceof APIResponseValidationError) {
    // 2xx, but the body wasn't valid JSON or didn't match the schema (err.cause has details)
  } else if (err instanceof APIStatusError) {
    console.log(err.status_code, err.message, err.body, err.request_id);
  } else if (err instanceof BlitzError) {
    // base class for everything this SDK raises
  }
}
```

The 402 class is **`InsufficientRecordsError`** as of 3.0.0, matching `blitz-api-py`;
`FairUsageLimitError` stays exported as a **deprecated** alias for the same class (so
`instanceof` keeps working) and goes in 4.0.0. One catch: `err.name` is
`"InsufficientRecordsError"` from 3.0.0 on, so if you compare that string rather than
using `instanceof`, update it now. The older `InsufficientCreditsError` alias, deprecated
in 2.0.0, is **removed** in this release.

A `401` is not always a bad key: a valid key whose plan does not include the endpoint
called gets one too, with `err.message` set to `"You do not have access to this route"`
(Find Mobile & Direct Phone, `enrichment.phone`, is not part of the free trial). Read
`err.message`, or `(await client.account.key_info()).allowed_apis`, before replacing the key.

A status without its own class is a plain `APIStatusError`; check `err.status_code`:

- `422` — the request body is invalid, e.g. a list over its cap or, since 2026-09-28, a
  field the endpoint does not define, at any depth. `err.message` sums up the first three
  problems and the body's `errors` array lists up to 20 `{ field, message }` entries, each
  with the full field path (such as `company.industry.include[0]`) and a suggested fix when
  there is one.
- `423` — the account is locked (`err.body` is `{ blocked: true, message }`), on every
  `/v2` endpoint, `account.key_info()` included. Contact support to unlock it.

Every `APIStatusError` also carries `err.fair_usage`: the `fair_usage` block of the error
body when the API sends one, else `null`. The API sends it on every JSON error body:
`err.fair_usage.request_id` is the id to quote to support, and `err.fair_usage.records_used`
is the number of records the failed request used. `records_remaining`, `next_reset_at` and
`rate_limit` can be absent on an error.

`429` and `5xx` are retried automatically (with backoff + jitter) up to
`max_retries`; `401`/`402`/`404`/`422`/`423` throw immediately. A **pre-response** network
error (DNS failure, connection refused) is retried, then surfaces as
`APIConnectionError`. **Timeouts are not retried** — with `fetch` we can't tell
whether the request already reached the (per-result-billed) server, so a timeout
surfaces immediately as `APITimeoutError` rather than risk a double charge. Raise
the per-call `timeout` for genuinely slow endpoints instead.

## Forward compatibility

Response objects keep their snake_case wire keys and **preserve unknown fields** —
if the API adds a property before this SDK models it, the value is still present on
the parsed object (typed as `unknown`). Known fields stay precisely typed.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, the test/type/lint
commands, the enum code generator, and the automated release process.

## License

[MIT](LICENSE)
