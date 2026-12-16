/** The hand-written Zod schemas must match the API's example shapes. */

import { describe, expect, it } from "vitest";
import * as z from "zod";
import * as api from "../src/index.js";
import {
  ChangelogResponse,
  Company,
  CompanyDistributionByCountryResponse,
  CompanyDistributionByDepartmentResponse,
  CompanyEnrichmentResponse,
  CompanyJobsResponse,
  CompanyMatchResponse,
  CompanySearchResponse,
  CurrentDateResponse,
  DomainToLinkedinResponse,
  Education,
  EmailEnrichmentResponse,
  EmailMatch,
  EmailToPersonResponse,
  EmployeeFinderResponse,
  Experience,
  FeedbackResponse,
  JobSearchResponse,
  KeyInfo,
  LinkedinToDomainResponse,
  MxRecord,
  OptOut,
  OptOutsResponse,
  PeopleSearchResponse,
  PersonEnrichmentResponse,
  PersonMatchResponse,
  PhoneEnrichmentResponse,
  PhoneToPersonResponse,
  TamByJobsResponse,
  TamByPeopleResponse,
  WaterfallIcpResponse,
} from "../src/index.js";
import * as data from "./data.js";

describe("response models", () => {
  it("parses key info", () => {
    const info = KeyInfo.parse(data.KEY_INFO);
    expect(info.valid).toBe(true);
    expect(info.max_requests_per_seconds).toBe(5);
    expect(info.allowed_apis).toEqual(["/enrichment/email", "/search/people"]);
    expect(info.active_plans[0]?.name).toBe("Unlimited Leads");
    expect(info.records_remaining).toBe(99.5);
    expect(info.limits).toEqual([
      { path: "/search/people", max_results_per_page: 50, max_results_total: 50000 },
      { path: "/jobs/search", max_results_per_page: 100, max_results_total: "unlimited" },
    ]);
    // key-info is the one endpoint that is not rate limited, so it carries no `rate_limit`.
    expect(info.fair_usage?.request_id).toBe("019bae09-0055-7441-b2ea-16086e499219");
    expect(info.fair_usage?.rate_limit).toBeUndefined();
    // Guard the field name on the schema itself: `blitzObject` preserves unknown keys, so a
    // value assertion alone would still pass if `records_remaining` regressed to `remaining_credits`.
    expect(Object.keys(KeyInfo.shape)).toContain("records_remaining");
    expect(Object.keys(KeyInfo.shape)).not.toContain("remaining_credits");
  });

  it('parses key info on an unlimited plan (number | "unlimited" union)', () => {
    const info = KeyInfo.parse(data.KEY_INFO_UNLIMITED);
    expect(info.records_remaining).toBe("unlimited");
    expect(info.max_requests_per_seconds).toBe("unlimited");
    // A response without `limits` still parses, to an empty list.
    expect(info.limits).toEqual([]);
  });

  it("parses people search with a nested person", () => {
    const resp = PeopleSearchResponse.parse(data.PEOPLE_SEARCH);
    expect(resp.total_results).toBe(14337505);
    const person = resp.results[0];
    expect(person?.full_name).toBe("Beulah Lee");
    expect(person?.location?.country_code).toBe("US");
    expect(person?.experiences[0]?.company_name).toBe("Google");
    expect(person?.experiences[0]?.job_location?.city).toBe("Sunnyvale");
    expect(person?.experiences[0]?.job_contract_type).toBe("Full-time");
    expect(person?.experiences[0]?.job_work_arrangement).toBe("Hybrid");
    expect(person?.experiences[0]?.job_duration_months).toBe(20);
    expect(person?.location?.postal_code).toBe("94089");
    expect(person?.location?.street_address).toBe("1600 Amphitheatre Parkway");
    // `degree` carries the field of study; the API removed `field_of_study` on 2026-09-15.
    expect(person?.education[0]?.degree).toBe("Bachelor of Science, Computer Science");
    expect(person?.education[0]?.school_name).toBe("Stanford University");
    expect(person?.certifications[0]?.authority).toBe("Google");
    // Guard the field names on the schema itself: `blitzObject` preserves unknown keys,
    // so a value assertion alone would still pass if `school_name` regressed to `school`
    // or if the dropped `field_of_study` crept back in.
    expect(Object.keys(Education.shape).sort()).toEqual([
      "degree",
      "end_date",
      "school_name",
      "start_date",
    ]);
  });

  it("types job_duration_months as a nullable number on every experience", () => {
    // `blitzObject` keeps unknown keys, so only the schema shape and a rejected value
    // prove the field is modeled rather than passed through untyped.
    expect(Object.keys(Experience.shape)).toContain("job_duration_months");
    // `null`: no start date, or a past position with no end date.
    expect(Experience.parse({ job_duration_months: null }).job_duration_months).toBeNull();
    expect(Experience.safeParse({ job_duration_months: "20" }).success).toBe(false);
    // A past position on a full career (`enrichment.person`) carries it too.
    const career = PersonEnrichmentResponse.parse({
      found: true,
      person: {
        experiences: [
          { job_start_date: "2025-05-01", job_is_current: true, job_duration_months: 19 },
          {
            job_start_date: "2022-01-01",
            job_end_date: "2025-04-30",
            job_is_current: false,
            job_duration_months: 40,
          },
        ],
      },
    });
    expect(career.person?.experiences.map((job) => job.job_duration_months)).toEqual([19, 40]);
  });

  it("parses company search", () => {
    const resp = CompanySearchResponse.parse(data.COMPANY_SEARCH);
    const company = resp.results[0];
    expect(company?.name).toBe("Google");
    expect(company?.linkedin_id).toBe(1441);
    expect(company?.hq?.region).toBe("NORAM");
    expect(company?.specialties).toEqual(["search", "cloud"]);
  });

  it("parses job search with a nested job", () => {
    const resp = JobSearchResponse.parse(data.JOB_SEARCH);
    expect(resp.total_results).toBe(4821);
    const job = resp.results[0];
    expect(job?.title).toBe("Growth Marketing Manager, SMB Ads");
    expect(job?.company_name).toBe("OpenAI");
    // The API emits a space-separated timestamp with an offset, not ISO-8601.
    expect(job?.date_posted).toBe("2026-07-08 23:00:07+02");
    expect(job?.location?.city).toBe("San Francisco");
    expect(job?.location?.country_code).toBe("US");
  });

  it("parses company jobs", () => {
    const resp = CompanyJobsResponse.parse(data.COMPANY_JOBS);
    expect(resp.total_results).toBe(37);
    expect(resp.results[0]?.company_linkedin_url).toBe("https://www.linkedin.com/company/openai");
  });

  it("parses employee finder as page-paginated", () => {
    const resp = EmployeeFinderResponse.parse(data.EMPLOYEE_FINDER);
    expect(resp.page).toBe(1);
    expect(resp.total_pages).toBe(1285);
    expect(resp.results[0]?.first_name).toBe("Beulah");
  });

  it("parses waterfall icp wrapping a person with a tier", () => {
    const resp = WaterfallIcpResponse.parse(data.WATERFALL_ICP);
    const match = resp.results[0];
    expect(match?.icp).toBe(1);
    expect(match?.ranking).toBe(1);
    expect(match?.person?.full_name).toBe("Beulah Lee");
  });

  it("parses email enrichment", () => {
    const resp = EmailEnrichmentResponse.parse(data.EMAIL_ENRICHMENT);
    expect(resp.found).toBe(true);
    expect(resp.email).toBe("antoine@blitz-agency.com");
    expect(resp.all_emails[0]?.email_domain).toBe("blitz-agency.com");
    expect(resp.mx).toEqual(data.MX_RECORDS);
    expect(resp.all_emails[0]?.mx).toEqual(data.MX_RECORDS);
  });

  it("parses phone enrichment", () => {
    const resp = PhoneEnrichmentResponse.parse(data.PHONE_ENRICHMENT);
    expect(resp.found).toBe(true);
    expect(resp.phone).toBe("+1234567890");
  });

  it("parses email to person", () => {
    const resp = EmailToPersonResponse.parse(data.EMAIL_TO_PERSON);
    expect(resp.person?.linkedin_url).toBe("https://www.linkedin.com/in/beulah-lee");
  });

  it("parses phone to person", () => {
    const resp = PhoneToPersonResponse.parse(data.PHONE_TO_PERSON);
    expect(resp.person).not.toBeNull();
  });

  it("parses company enrichment", () => {
    const resp = CompanyEnrichmentResponse.parse(data.COMPANY_ENRICHMENT);
    expect(resp.company?.domain).toBe("google.com");
    expect(resp.company?.mx).toEqual(data.MX_RECORDS);
  });

  it("declares mx on the company and email models", () => {
    // `blitzObject` preserves an undeclared key, so the value assertions above would pass
    // even if `mx` were missing from the schema; check the shapes themselves.
    expect(Object.keys(Company.shape)).toContain("mx");
    expect(Object.keys(EmailMatch.shape)).toContain("mx");
    expect(Object.keys(EmailEnrichmentResponse.shape)).toContain("mx");
    expect(Object.keys(MxRecord.shape).sort()).toEqual(["host", "priority"]);
  });

  it("declares revenue_range on the company model and keeps its null", () => {
    expect(Object.keys(Company.shape)).toContain("revenue_range");
    const resp = CompanyEnrichmentResponse.parse(data.COMPANY_ENRICHMENT);
    expect(resp.company?.revenue_range).toBe("$10M-$50M");
    // `null` is "band unknown".
    expect(Company.parse({ revenue_range: null }).revenue_range).toBeNull();
  });

  it("keeps mx null, [] and absent distinct (it is not coerced like other lists)", () => {
    // company.mx: `null` = no MX data yet, `[]` = the domain takes no mail. Coercing
    // either into the other (as `blitzList` does) would make a caller read "no data" as
    // "takes no mail", so `mx` must come back exactly as sent.
    expect(Company.parse({ mx: null }).mx).toBeNull();
    expect(Company.parse({ mx: [] }).mx).toEqual([]);
    expect(Company.parse({}).mx).toBeUndefined();
    expect(EmailMatch.parse({ mx: null }).mx).toBeNull();
    expect(EmailEnrichmentResponse.parse({ mx: [] }).mx).toEqual([]);
    // Every other list still coerces: this is the single, deliberate exception.
    expect(Company.parse({ specialties: null }).specialties).toEqual([]);
  });

  it("parses domain to linkedin", () => {
    const resp = DomainToLinkedinResponse.parse(data.DOMAIN_TO_LINKEDIN);
    expect(resp.company_linkedin_url).toBe("https://www.linkedin.com/company/blitz-api");
    expect(resp.company_name).toBe("Blitz");
    expect(resp.other[0]?.company_name).toBe("Blitz Other");
  });

  it("parses linkedin to domain", () => {
    const resp = LinkedinToDomainResponse.parse(data.LINKEDIN_TO_DOMAIN);
    expect(resp.email_domain).toBe("blitz-agency.com");
  });

  it("parses current date", () => {
    const resp = CurrentDateResponse.parse(data.CURRENT_DATE);
    expect(resp.timestamp).toBe(1736385600);
    expect(resp.timezone).toBe("America/New_York");
  });

  it("parses feedback, whose spec response has no fair_usage block", () => {
    const resp = FeedbackResponse.parse(data.FEEDBACK);
    expect(resp.success).toBe(true);
    expect(resp.message).toBe("Thanks, your feedback has been sent to the Blitz team.");
    expect(Object.keys(FeedbackResponse.shape).sort()).toEqual(["message", "success"]);
  });

  it("parses a matched person, with its location and past jobs", () => {
    const resp = PersonMatchResponse.parse(data.PERSON_MATCH);
    expect(resp.status).toBe("matched");
    expect(resp.match?.confidence).toBe(0.96);
    expect(resp.match?.location?.state_code).toBe("MI");
    expect(resp.match?.past_experiences).toEqual([
      { company_name: "Acme", job_title: "Contrôleuse de gestion" },
    ]);
    expect(resp.candidates).toEqual([]);
    expect(resp.fair_usage?.records_used).toBe(1);
  });

  it("parses an ambiguous company match: no match, a candidate with an HQ location", () => {
    const resp = CompanyMatchResponse.parse(data.COMPANY_MATCH_AMBIGUOUS);
    expect(resp.status).toBe("ambiguous");
    expect(resp.match).toBeNull();
    expect(resp.candidates).toHaveLength(1);
    expect(resp.candidates[0]?.location?.state).toBe("Uttar Pradesh");
    expect(resp.candidates[0]?.location?.country_name).toBe("India");
  });

  it("parses opt-outs, whose spec response has no fair_usage block", () => {
    const resp = OptOutsResponse.parse(data.OPT_OUTS);
    const [optOut] = resp.results;
    expect(optOut?.action).toBe("delete_and_suppress");
    expect(optOut?.requested_at).toBe("2026-11-06");
    expect(optOut?.emails).toEqual(["jane.doe@example.com"]);
    expect(optOut?.phones).toEqual(["+33612345678"]);
    expect(resp.cursor).toBeNull();
    expect(Object.keys(OptOutsResponse.shape)).not.toContain("fair_usage");
    expect(Object.keys(OptOut.shape)).not.toContain("email_hashes");
    expect(Object.keys(OptOut.shape)).not.toContain("phone_hashes");
    // A missing or null list reads as [], like every other list.
    const sparse = OptOutsResponse.parse({ results: [{ id: "x", phones: null }] });
    expect(sparse.results[0]?.phones).toEqual([]);
    expect(sparse.results[0]?.emails).toEqual([]);
    expect(sparse.results[0]?.linkedin_urls).toEqual([]);
  });

  it("parses distribution by country", () => {
    const resp = CompanyDistributionByCountryResponse.parse(data.EMPLOYMENT_DISTRIBUTION);
    expect(resp.found).toBe(true);
    expect(resp.total_employees).toBe(1234);
    expect(resp.distribution[0]?.country).toBe("US");
    expect(resp.distribution[0]?.count).toBe(900);
    expect(resp.distribution[0]?.percentage_ratio).toBe(72.93);
  });

  it("parses distribution by department", () => {
    const resp = CompanyDistributionByDepartmentResponse.parse(data.DEPARTMENT_DISTRIBUTION);
    expect(resp.found).toBe(true);
    expect(resp.total_employees).toBe(1234);
    expect(resp.distribution[0]?.department).toBe("Engineering");
    expect(resp.distribution[0]?.count).toBe(320);
    expect(resp.distribution[0]?.percentage_ratio).toBe(25.93);
  });

  it.each([
    ["country", CompanyDistributionByCountryResponse],
    ["department", CompanyDistributionByDepartmentResponse],
  ])("declares `found` on the distribution-by-%s response", (_name, Response) => {
    // `blitzObject` preserves an undeclared key, so the value-based assertions above
    // would pass even if `found` were missing from the schema; check the shape itself.
    expect(Object.keys(Response.shape)).toContain("found");
  });

  it.each([
    ["country", CompanyDistributionByCountryResponse],
    ["department", CompanyDistributionByDepartmentResponse],
  ])("parses a distribution-by-%s miss (found: false) with no payload", (_name, Response) => {
    // `found: false` (unknown company, or no current employees) is free. Neither spec
    // shows what else a miss carries, so this only pins that the payload fields are
    // optional — a miss must parse to an empty distribution, never throw.
    const resp = Response.parse({ found: false });
    expect(resp.found).toBe(false);
    expect(resp.distribution).toEqual([]);
  });

  it("parses tam by jobs (a company + matched_jobs, no total_results)", () => {
    const resp = TamByJobsResponse.parse(data.TAM_BY_JOBS);
    expect(resp.results[0]?.matched_jobs).toBe(7);
    expect(resp.results[0]?.company?.name).toBe("Google");
    expect(resp.cursor).toBe("example_cursor_tam_p2");
    // The TAM envelope carries no total_results (unlike the search/jobs envelopes).
    expect((resp as Record<string, unknown>).total_results).toBeUndefined();
  });

  it("parses person enrichment (whole career on the nested person)", () => {
    const resp = PersonEnrichmentResponse.parse(data.PERSON_ENRICHMENT);
    expect(resp.found).toBe(true);
    expect(resp.person?.linkedin_url).toBe("https://www.linkedin.com/in/beulah-lee");
    expect(resp.person?.experiences[0]?.job_title).toBe("Software Engineer");
    expect(resp.person?.skills).toEqual(["python"]);
  });

  it("parses a person-enrichment miss (found: false, person: null)", () => {
    const resp = PersonEnrichmentResponse.parse(data.PERSON_ENRICHMENT_NOT_FOUND);
    expect(resp.found).toBe(false);
    expect(resp.person).toBeNull();
    expect(resp.fair_usage?.records_used).toBe(0);
  });

  it("parses tam by people (a company + matched_people, no total_results)", () => {
    const resp = TamByPeopleResponse.parse(data.TAM_BY_PEOPLE);
    expect(resp.results[0]?.matched_people).toBe(42);
    expect(resp.results[0]?.company?.name).toBe("Google");
    expect(resp.cursor).toBe("example_cursor_tam_people_p2");
    // Like the TAM-by-jobs envelope, this one carries no total_results.
    expect((resp as Record<string, unknown>).total_results).toBeUndefined();
  });

  it("parses the fair_usage block every /v2 response carries", () => {
    const resp = EmailEnrichmentResponse.parse(data.EMAIL_ENRICHMENT);
    expect(resp.fair_usage?.records_used).toBe(3);
    expect(resp.fair_usage?.records_remaining).toBe(9913547);
    expect(resp.fair_usage?.next_reset_at).toBe("2026-09-29T10:25:23.155Z");
    expect(resp.fair_usage?.rate_limit?.requests_per_second).toBe(100);
    expect(resp.fair_usage?.rate_limit?.remaining_this_second).toBe(97);
    expect(resp.fair_usage?.request_id).toBe("019bae09-0055-7441-b2ea-16086e499219");
  });

  it('parses an unlimited-plan fair_usage (records_remaining: "unlimited")', () => {
    const resp = PeopleSearchResponse.parse({
      ...data.PEOPLE_SEARCH,
      fair_usage: { ...data.FAIR_USAGE, records_remaining: "unlimited", next_reset_at: null },
    });
    expect(resp.fair_usage?.records_remaining).toBe("unlimited");
    expect(resp.fair_usage?.next_reset_at).toBeNull();
  });

  it("declares fair_usage on every /v2 response model", () => {
    // The API attaches the block to every `/v2` endpoint, and `v2_response` makes that
    // structural. This sweep is the backstop for the one way it can still be missed:
    // building a response with bare `blitzObject`.
    //
    // It is deliberately an *exemption* list, not an inclusion rule. Matching on
    // `name.endsWith("Response")` would silently skip any endpoint model named
    // otherwise — `KeyInfo` is already proof that they exist — so instead every
    // exported object schema must be either a known nested sub-model or carry
    // `fair_usage`. A new model of any name forces a choice here rather than
    // slipping through unchecked.
    const SUB_MODELS = new Set([
      "ActivePlan",
      "Certification",
      "ChangelogEntry",
      "ChangelogLink",
      "Company",
      "CompanyMatch",
      "CountryDistributionItem",
      "DepartmentDistributionItem",
      "DomainToLinkedinMatch",
      "Education",
      "EmailMatch",
      "Experience",
      "FairUsage",
      "FairUsageRateLimit",
      "GrowthMonth",
      "HQ",
      "Job",
      "Location",
      "MatchPastExperience",
      "MxRecord",
      "OptOut",
      "Person",
      "PersonMatch",
      "SearchLimit",
      "TamByJobsMatch",
      "TamByPeopleMatch",
      "WaterfallIcpMatch",
    ]);

    // Endpoint models whose spec `200` schema has no `fair_usage`: the spec for
    // `/v2/feedback` lists only `success` and `message`.
    const NO_FAIR_USAGE = new Set(["FeedbackResponse", "OptOutsResponse"]);

    const missing: string[] = [];
    const responses: string[] = [];
    for (const [name, value] of Object.entries(api)) {
      // ChangelogResponse is a top-level array, not a ZodObject, so it is skipped.
      if (!(value instanceof z.ZodObject) || SUB_MODELS.has(name) || NO_FAIR_USAGE.has(name)) {
        continue;
      }
      responses.push(name);
      if (!Object.keys(value.shape).includes("fair_usage")) missing.push(name);
    }
    expect(missing).toEqual([]);
    // Sanity-check the exemption list itself still describes real exports, so a
    // renamed or deleted sub-model can't quietly widen it.
    expect([...SUB_MODELS, ...NO_FAIR_USAGE].filter((name) => !(name in api))).toEqual([]);
    expect(responses.length).toBeGreaterThanOrEqual(20);
  });

  it("parses a response that omits fair_usage (older deployment)", () => {
    const { fair_usage, ...without } = data.EMAIL_ENRICHMENT;
    expect(fair_usage).toBeDefined();
    expect(EmailEnrichmentResponse.parse(without).fair_usage).toBeUndefined();
  });

  it("parses the changelog as a top-level array", () => {
    const resp = ChangelogResponse.parse(data.CHANGELOG);
    expect(Array.isArray(resp)).toBe(true);
    expect(resp).toHaveLength(2);
    expect(resp[0]?.type).toBe("feature");
    expect(resp[0]?.affected_endpoints).toEqual(["/v2/company/tam-by-jobs"]);
    expect(resp[0]?.links[0]?.url).toBe("https://docs.blitz-api.ai/changelog");
    // Optional lists absent on the second entry coerce to [].
    expect(resp[1]?.affected_endpoints).toEqual([]);
    expect(resp[1]?.links).toEqual([]);
  });

  it("coerces a null/absent changelog body to [] (top-level blitzList)", () => {
    expect(ChangelogResponse.parse(null)).toEqual([]);
    expect(ChangelogResponse.parse(undefined)).toEqual([]);
  });

  it("coerces null list fields to [] (top-level and nested)", () => {
    // The API returning `null` for an empty list must not break deserialization.
    const resp = PeopleSearchResponse.parse({
      total_results: 0,
      results: null,
    });
    expect(resp.results).toEqual([]);

    // Every list the spec types `array | null` must coerce, not reject. The API really
    // does send `null` for an empty list on sparse profiles, and the sibling Python SDK
    // hit a genuine ValidationError here before it grew the same coercion.
    const person = EmailToPersonResponse.parse({
      found: false,
      person: {
        full_name: "X",
        experiences: null,
        skills: null,
        education: null,
        certifications: null,
      },
    });
    expect(person.person?.experiences).toEqual([]);
    expect(person.person?.skills).toEqual([]);
    expect(person.person?.education).toEqual([]);
    expect(person.person?.certifications).toEqual([]);

    // `specialties` coerces like the other four: the runtime spec types it
    // `array | null` exactly as it types `skills`, so it gets the same treatment
    // rather than making callers write one extra null guard.
    expect(
      CompanyEnrichmentResponse.parse({ found: true, company: { specialties: null } }).company
        ?.specialties,
    ).toEqual([]);

    // An omitted list still defaults to [] (unchanged behavior).
    expect(KeyInfo.parse({ valid: true }).allowed_apis).toEqual([]);
  });

  it("preserves unknown top-level fields (forward-compatible)", () => {
    const resp = PhoneEnrichmentResponse.parse({
      ...data.PHONE_ENRICHMENT,
      confidence_score: 0.97,
    });
    expect(resp.phone).toBe("+1234567890");
    expect((resp as Record<string, unknown>).confidence_score).toBe(0.97);
  });

  it("preserves unknown nested fields (forward-compatible)", () => {
    const resp = EmailToPersonResponse.parse({
      found: true,
      person: { full_name: "X", new_nested_field: { a: 1 } },
    });
    expect(resp.person).not.toBeNull();
    expect((resp.person as Record<string, unknown>).new_nested_field).toEqual({ a: 1 });
  });
});
