# Changelog

## [4.1.1](https://github.com/api-blitz/blitz-api-js/compare/v4.1.0...v4.1.1) (2026-12-22)


### Bug Fixes

* document the 150 country code limit and the double-quote phrase match ([#53](https://github.com/api-blitz/blitz-api-js/issues/53)) ([486f21d](https://github.com/api-blitz/blitz-api-js/commit/486f21df0a6b9484843382502307f666b57d09f4))

## [4.1.0](https://github.com/api-blitz/blitz-api-js/compare/v4.0.0...v4.1.0) (2026-12-16)


### Features

* add client.signal for employee and job posting growth ([e925a3f](https://github.com/api-blitz/blitz-api-js/commit/e925a3ff56ce258f9bedf90379e7af46398b8c00))
* add client.signal for employee and job posting growth ([81ced70](https://github.com/api-blitz/blitz-api-js/commit/81ced70a0df2a399b48dec1dec5cdf55325c9f41))

## [4.0.0](https://github.com/api-blitz/blitz-api-js/compare/v3.8.0...v4.0.0) (2026-12-10)


### ⚠ BREAKING CHANGES

* OptOut.email_hashes and OptOut.phone_hashes are removed. Read OptOut.emails and OptOut.phones, and match your contacts on the clear values.

### Features

* opt-outs give emails and phones in clear, not hashes ([1467ea3](https://github.com/api-blitz/blitz-api-js/commit/1467ea3658a2a3111b27d4b55e373a1dfb024c9b))

## [3.8.0](https://github.com/api-blitz/blitz-api-js/compare/v3.7.0...v3.8.0) (2026-12-03)


### Features

* add privacy.opt_outs for GET /v2/privacy/opt-outs ([#47](https://github.com/api-blitz/blitz-api-js/issues/47)) ([4b93152](https://github.com/api-blitz/blitz-api-js/commit/4b9315226dc726a8f8d42c8d1fef8ecde813c892))

## [3.7.0](https://github.com/api-blitz/blitz-api-js/compare/v3.6.0...v3.7.0) (2026-11-27)


### Features

* add limits to account.key_info() ([#45](https://github.com/api-blitz/blitz-api-js/issues/45)) ([0874ecc](https://github.com/api-blitz/blitz-api-js/commit/0874ecc6ede5074f735d3d7ee3a89de36b7ed0da))

## [3.6.0](https://github.com/api-blitz/blitz-api-js/compare/v3.5.0...v3.6.0) (2026-11-25)


### Features

* add identity.person_match and identity.company_match ([#43](https://github.com/api-blitz/blitz-api-js/issues/43)) ([e81ef3e](https://github.com/api-blitz/blitz-api-js/commit/e81ef3e6bca12a00c7b439ba5525278c4a29a2ab))

## [3.5.0](https://github.com/api-blitz/blitz-api-js/compare/v3.4.0...v3.5.0) (2026-11-23)


### Features

* add feedback.send for POST /v2/feedback ([#41](https://github.com/api-blitz/blitz-api-js/issues/41)) ([92399e9](https://github.com/api-blitz/blitz-api-js/commit/92399e9819f8e793f7bf4812a2044bc27094a15a))

## [3.4.0](https://github.com/api-blitz/blitz-api-js/compare/v3.3.0...v3.4.0) (2026-11-18)


### Features

* add geo exclude filters, people job_description, jobs company.mx and revenue_range ([#39](https://github.com/api-blitz/blitz-api-js/issues/39)) ([1e98ef1](https://github.com/api-blitz/blitz-api-js/commit/1e98ef13d9712547e0eb6c3260ff1b253fb88540))

## [3.3.0](https://github.com/api-blitz/blitz-api-js/compare/v3.2.0...v3.3.0) (2026-11-18)


### Features

* add employee_finder job filters and job_duration_months ([#37](https://github.com/api-blitz/blitz-api-js/issues/37)) ([00140da](https://github.com/api-blitz/blitz-api-js/commit/00140da6089d63f59d445b2e1ce72b610c95855b))


### Bug Fixes

* add the Artificial Intelligence industry to the generated enums ([#36](https://github.com/api-blitz/blitz-api-js/issues/36)) ([5a749e3](https://github.com/api-blitz/blitz-api-js/commit/5a749e3cc74be2895438054e42bc2160cd3733bb))

## [3.2.0](https://github.com/api-blitz/blitz-api-js/compare/v3.1.0...v3.2.0) (2026-10-27)


### Features

* sync with the 2026-10-20 API release ([35e25f4](https://github.com/api-blitz/blitz-api-js/commit/35e25f49e64c889effffd02a404e09035c16d327))
* sync with the 2026-10-20 API release ([101ef30](https://github.com/api-blitz/blitz-api-js/commit/101ef30542481b7b5364048e2946b8545e54a7b3))

## [3.1.0](https://github.com/api-blitz/blitz-api-js/compare/v3.0.0...v3.1.0) (2026-10-15)


### Features

* sync with the 2026-10-14 API release ([#30](https://github.com/api-blitz/blitz-api-js/issues/30)) ([8bbb76a](https://github.com/api-blitz/blitz-api-js/commit/8bbb76af11a79575ab194a242b6e336e0f3dcc8b))

## [3.0.0](https://github.com/api-blitz/blitz-api-js/compare/v2.0.0...v3.0.0) (2026-09-22)


### ⚠ BREAKING CHANGES

* the 402 class is renamed `FairUsageLimitError` -> `InsufficientRecordsError`, matching `blitz-api-py`. `FairUsageLimitError` remains as a deprecated alias for the same class until 4.0.0, so `instanceof` and imports keep working. `error.name` is `"InsufficientRecordsError"` from this release on, so update any comparison against the literal string `"FairUsageLimitError"`.
* `Company.specialties` is now `string[]`, never `null`. A `null` from the API coerces to `[]` like every other list field, so `specialties?.map()` guards are no longer needed (and `?? []` fallbacks become dead code).
* drop three response fields neither spec documents; finish the pagination audit
* `Education.field_of_study` is removed — the API folded the field of study into `degree` ("Bachelor of Science, Industrial Engineering").

### Features

* add the "Unknown" industry sentinel, document the min&gt;max range rejection ([82daa0e](https://github.com/api-blitz/blitz-api-js/commit/82daa0ef9133a38f0a1aa21236b056e608544e8d))
* close the three cross-SDK divergences raised against this PR ([#24](https://github.com/api-blitz/blitz-api-js/issues/24), [#25](https://github.com/api-blitz/blitz-api-js/issues/25), [#26](https://github.com/api-blitz/blitz-api-js/issues/26)) ([58ff3fd](https://github.com/api-blitz/blitz-api-js/commit/58ff3fd9726e227d1575c20340e9e3a4ecf58209))
* rename the 402 class to InsufficientRecordsError, matching blitz-api-py ([#25](https://github.com/api-blitz/blitz-api-js/issues/25)) ([42cdf8e](https://github.com/api-blitz/blitz-api-js/commit/42cdf8e5ecde9dd3600ad1667d1f7ea1641691f9))
* sync with the live spec — person enrichment, TAM by people, 2026-09-15 field changes ([071a8a5](https://github.com/api-blitz/blitz-api-js/commit/071a8a539d01669b671394db5d63df4cd875bb27))


### Bug Fixes

* drop three response fields neither spec documents; finish the pagination audit ([14d0444](https://github.com/api-blitz/blitz-api-js/commit/14d0444483be4c78fc9ae6f8c39c2f997aa47768))

## [2.0.0](https://github.com/api-blitz/blitz-api-js/compare/v1.2.0...v2.0.0) (2026-09-02)


### ⚠ BREAKING CHANGES

* `KeyInfo.remaining_credits` is now `KeyInfo.records_remaining`. Read `info.records_remaining` instead. The `InsufficientCreditsError` rename is not breaking — the old name stays exported as a deprecated alias.

### Features

* sync with the live spec — fair_usage block, records vocabulary ([55d39c2](https://github.com/api-blitz/blitz-api-js/commit/55d39c2fd8645b9fc0d58965efbcb8829f0c897e))

## [1.2.0](https://github.com/api-blitz/blitz-api-js/compare/v1.1.0...v1.2.0) (2026-08-13)


### Features

* add company and changelog resources with new endpoints ([7d40579](https://github.com/api-blitz/blitz-api-js/commit/7d405796508c0968469d56800dfca7f31802e4c6))

## [1.1.0](https://github.com/api-blitz/blitz-api-js/compare/v1.0.0...v1.1.0) (2026-07-23)


### Features

* add Jobs resource and enhance pagination for job search ([97ed394](https://github.com/api-blitz/blitz-api-js/commit/97ed39457e9434653264aa8e6fa683b75fe58b5e))

## [1.0.0](https://github.com/api-blitz/blitz-api-js/compare/v0.5.0...v1.0.0) (2026-06-19)


### ⚠ BREAKING CHANGES

* utils.company_employment_distribution -> enrichment.company_distribution_by_country and utils.company_department_distribution -> enrichment.company_distribution_by_department; the CompanyEmploymentDistributionResponse / CompanyDepartmentDistributionResponse types are renamed CompanyDistributionByCountryResponse / CompanyDistributionByDepartmentResponse.

### Features

* align find-people, find-companies & distribution with Blitz API v2 ([5053ff6](https://github.com/api-blitz/blitz-api-js/commit/5053ff6ab208537fb4b7f20d13dd09f120dd5249))

## [0.5.0](https://github.com/api-blitz/blitz-api-js/compare/v0.4.0...v0.5.0) (2026-06-18)


### Features

* rate-limit per endpoint instead of globally ([7e038d5](https://github.com/api-blitz/blitz-api-js/commit/7e038d5a4e72756ddc1a529d8334a2c97a54253a))

## [0.4.0](https://github.com/api-blitz/blitz-api-js/compare/v0.3.0...v0.4.0) (2026-06-17)


### Features

* add company department distribution endpoint and update related documentation ([06c1d32](https://github.com/api-blitz/blitz-api-js/commit/06c1d32e9e3c0575f26c2727e0f747b8776ccd34))

## [0.3.0](https://github.com/api-blitz/blitz-api-js/compare/v0.2.0...v0.3.0) (2026-06-04)


### Features

* generate enums from the live OpenAPI spec with dedup ([98d8942](https://github.com/api-blitz/blitz-api-js/commit/98d894257214e90f3406e3548166a23d672f3d28))
* generate enums from the live OpenAPI spec with dedup ([b35eddd](https://github.com/api-blitz/blitz-api-js/commit/b35eddda7f4cdea5a352251e47724591c75ded83))

## [0.2.0](https://github.com/api-blitz/blitz-api-js/compare/v0.1.0...v0.2.0) (2026-06-02)


### Features

* add per-request timeout and close blitz-api-py parity gaps ([20147d0](https://github.com/api-blitz/blitz-api-js/commit/20147d009a3279ae6442650afdb05f8e6e8725cb)), closes [#2](https://github.com/api-blitz/blitz-api-js/issues/2) [#3](https://github.com/api-blitz/blitz-api-js/issues/3) [#4](https://github.com/api-blitz/blitz-api-js/issues/4)
* per-request timeout + close blitz-api-py parity gaps ([5e848b7](https://github.com/api-blitz/blitz-api-js/commit/5e848b74c6a13bb93dee1ef41b3e4fdd607fe395))

## Changelog

All notable changes to this project are documented here. This file is maintained
automatically by [release-please](https://github.com/googleapis/release-please)
from [Conventional Commits](https://www.conventionalcommits.org/).
