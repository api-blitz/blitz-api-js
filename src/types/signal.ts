/** Response models for the Signal resource. */

import * as z from "zod";
import { v2_response } from "./envelopes.js";
import { blitzList, blitzObject } from "./models.js";

/** One month of a growth series: the month and its count. */
export const GrowthMonth = blitzObject({
  /** Calendar month, `YYYY-MM`. */
  month: z.string().nullish(),
  /** The count of the month. Each response model says what it counts. */
  count: z.number().nullish(),
});
export type GrowthMonth = z.infer<typeof GrowthMonth>;

/**
 * Result of `signal.employee_growth`.
 *
 * `found` is `false` when the company is unknown: `months` is then empty and no record is
 * charged. A known company gets its 12 months, zeros included.
 */
export const EmployeeGrowthResponse = v2_response({
  found: z.boolean().nullish(),
  company_linkedin_url: z.string().nullish(),
  /** The requested job function, or `All` when the count is not filtered by job function. */
  job_function: z.string().nullish(),
  /**
   * The requested ISO 3166-1 alpha-2 country code, in upper case (`UK` is read as `GB`), or
   * `World` when the count is not filtered by country.
   */
  country_code: z.string().nullish(),
  /**
   * One entry per month. `count` is the people at the company on the last day of the month
   * who count under the job function and live in the country.
   */
  months: blitzList(GrowthMonth),
});
export type EmployeeGrowthResponse = z.infer<typeof EmployeeGrowthResponse>;

/**
 * Result of `signal.employee_growth_by_job_title`.
 *
 * `found` is `false` when the company is unknown: `months` is then empty and no record is
 * charged. A known company gets its 12 months, zeros included.
 */
export const EmployeeGrowthByJobTitleResponse = v2_response({
  found: z.boolean().nullish(),
  company_linkedin_url: z.string().nullish(),
  /** The requested job titles. */
  job_titles: blitzList(z.string()),
  /**
   * The requested ISO 3166-1 alpha-2 country codes, in upper case and without duplicates
   * (`UK` is read as `GB`), or the one value `World` when the count is not filtered by
   * country.
   */
  country_codes: blitzList(z.string()),
  /**
   * One entry per month. `count` is the people with one of the job titles at the company on
   * the last day of the month who live in one of the countries.
   */
  months: blitzList(GrowthMonth),
});
export type EmployeeGrowthByJobTitleResponse = z.infer<typeof EmployeeGrowthByJobTitleResponse>;

/**
 * Result of `signal.job_posting_growth`.
 *
 * `found` is `false` when the company is unknown: `months` is then empty and no record is
 * charged. A known company gets its 12 months, zeros included.
 */
export const JobPostingGrowthResponse = v2_response({
  found: z.boolean().nullish(),
  company_linkedin_url: z.string().nullish(),
  /**
   * The requested ISO 3166-1 alpha-2 country code, in upper case (`UK` is read as `GB`), or
   * `World` when the count is not filtered by country.
   */
  country_code: z.string().nullish(),
  /**
   * One entry per month. `count` is the job postings of the company posted in the month,
   * with a job location in the country when there is one. Each job counts once.
   */
  months: blitzList(GrowthMonth),
});
export type JobPostingGrowthResponse = z.infer<typeof JobPostingGrowthResponse>;

/**
 * Result of `signal.job_posting_growth_by_job_title`.
 *
 * `found` is `false` when the company is unknown: `months` is then empty and no record is
 * charged. A known company gets its 12 months, zeros included.
 */
export const JobPostingGrowthByJobTitleResponse = v2_response({
  found: z.boolean().nullish(),
  company_linkedin_url: z.string().nullish(),
  /** The requested job titles. */
  job_titles: blitzList(z.string()),
  /**
   * The requested ISO 3166-1 alpha-2 country codes, in upper case and without duplicates
   * (`UK` is read as `GB`), or the one value `World` when the count is not filtered by
   * country.
   */
  country_codes: blitzList(z.string()),
  /**
   * One entry per month. `count` is the job postings of the company posted in the month with
   * one of the job titles and a job location in one of the countries. Each job counts once.
   */
  months: blitzList(GrowthMonth),
});
export type JobPostingGrowthByJobTitleResponse = z.infer<typeof JobPostingGrowthByJobTitleResponse>;
