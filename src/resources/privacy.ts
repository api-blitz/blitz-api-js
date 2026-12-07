/** The Privacy resource: `client.privacy`. */

import type { BlitzAPI } from "../client.js";
import type { PagePromise } from "../pagination.js";
import type { OptOutsParams, RequestOptions } from "../types/filters.js";
import { type OptOut, OptOutsResponse } from "../types/privacy.js";
import { cursor_query_page } from "./paginate.js";

const OPT_OUTS = "/v2/privacy/opt-outs";

export class PrivacyResource {
  constructor(private readonly client: BlitzAPI) {}

  /**
   * List the people your account received who asked to have their data deleted or not
   * sold or shared, and who were removed in the last 90 days, newest first. Each opt-out
   * gives only the values your account received, as plain values: LinkedIn URLs as they
   * are, emails trimmed and in lower case, phones in E.164. Put your own contacts in the same
   * form to match them. Costs 0 records, and every API key can call it. Paginated by cursor.
   */
  opt_outs(
    params: OptOutsParams = {},
    options?: RequestOptions,
  ): PagePromise<OptOut, OptOutsResponse> {
    return cursor_query_page(this.client, OPT_OUTS, params, OptOutsResponse, options);
  }
}
