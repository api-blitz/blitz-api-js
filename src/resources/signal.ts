/** The Signal resource: `client.signal`. */

import type { BlitzAPI } from "../client.js";
import type {
  EmployeeGrowthByJobTitleParams,
  EmployeeGrowthParams,
  JobPostingGrowthByJobTitleParams,
  JobPostingGrowthParams,
  RequestOptions,
} from "../types/filters.js";
import {
  EmployeeGrowthByJobTitleResponse,
  EmployeeGrowthResponse,
  JobPostingGrowthByJobTitleResponse,
  JobPostingGrowthResponse,
} from "../types/signal.js";

const EMPLOYEE_GROWTH = "/v2/signal/company-employee-growth";
const EMPLOYEE_GROWTH_BY_JOB_TITLE = "/v2/signal/company-employee-growth-by-job-title";
const JOB_POSTING_GROWTH = "/v2/signal/company-job-posting-growth";
const JOB_POSTING_GROWTH_BY_JOB_TITLE = "/v2/signal/company-job-posting-growth-by-job-title";

export class SignalResource {
  constructor(private readonly client: BlitzAPI) {}

  /**
   * Get the number of employees of a company at the end of each month, for the 12 months
   * that end two months ago (in December: November to October). Filter by job function, by
   * country, or both. Costs 1 record when at least one month is above zero.
   */
  employee_growth(
    params: EmployeeGrowthParams,
    options?: RequestOptions,
  ): Promise<EmployeeGrowthResponse> {
    return this.client.request("POST", EMPLOYEE_GROWTH, params, EmployeeGrowthResponse, options);
  }

  /**
   * Get the number of employees of a company who hold one of the job titles and live in one
   * of the countries, at the end of each month, for the 12 months that end two months ago
   * (in December: November to October). Costs 1 record when at least one month is above
   * zero.
   */
  employee_growth_by_job_title(
    params: EmployeeGrowthByJobTitleParams,
    options?: RequestOptions,
  ): Promise<EmployeeGrowthByJobTitleResponse> {
    return this.client.request(
      "POST",
      EMPLOYEE_GROWTH_BY_JOB_TITLE,
      params,
      EmployeeGrowthByJobTitleResponse,
      options,
    );
  }

  /**
   * Get the number of jobs a company posted each month, for the last 12 months (the current
   * month is counted up to today). Filter by job location country. Costs 1 record when at
   * least one month is above zero.
   */
  job_posting_growth(
    params: JobPostingGrowthParams,
    options?: RequestOptions,
  ): Promise<JobPostingGrowthResponse> {
    return this.client.request(
      "POST",
      JOB_POSTING_GROWTH,
      params,
      JobPostingGrowthResponse,
      options,
    );
  }

  /**
   * Get the number of jobs a company posted with one of the job titles and a job location in
   * one of the countries, each month, for the last 12 months (the current month is counted
   * up to today). Costs 1 record when at least one month is above zero.
   */
  job_posting_growth_by_job_title(
    params: JobPostingGrowthByJobTitleParams,
    options?: RequestOptions,
  ): Promise<JobPostingGrowthByJobTitleResponse> {
    return this.client.request(
      "POST",
      JOB_POSTING_GROWTH_BY_JOB_TITLE,
      params,
      JobPostingGrowthByJobTitleResponse,
      options,
    );
  }
}
