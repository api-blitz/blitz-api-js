/** Response models for the Privacy resource. */

import * as z from "zod";
import { cursor_fields } from "./envelopes.js";
import { blitzList, blitzObject } from "./models.js";

/**
 * A person your account received who asked to have their data deleted or not sold or
 * shared. Only the values your account received are listed, as plain values: an email is
 * trimmed and in lower case, a phone is in E.164 (`+` and digits only), or digits only when
 * it was sent without a country code.
 */
export const OptOut = blitzObject({
  /** The id of this opt-out, the same on every call. Store it to skip opt-outs you applied. */
  id: z.string().nullish(),
  /** The UTC day the person made the request, `YYYY-MM-DD`. */
  requested_at: z.string().nullish(),
  /**
   * What you must do for this contact. `delete_and_suppress`: delete the data you received
   * and add these identifiers to your suppression list. A loose string, not a `z.enum`, so a
   * new value never breaks parsing, the same posture as `ChangelogEntry.type`.
   */
  action: z.string().nullish(),
  /** The person's LinkedIn profile URLs that your account received. */
  linkedin_urls: blitzList(z.string()),
  /** Each email your account received, trimmed and in lower case. */
  emails: blitzList(z.string()),
  /**
   * Each phone your account received, in E.164 (`+`, country code, number). A number sent
   * without a country code comes as digits only, as it was sent.
   */
  phones: blitzList(z.string()),
});
export type OptOut = z.infer<typeof OptOut>;

/**
 * One page of `privacy.opt_outs`, newest first. Not built with `cursor_envelope`: the
 * spec's `200` schema for `/v2/privacy/opt-outs` has no `fair_usage` block.
 */
export const OptOutsResponse = blitzObject(cursor_fields(OptOut));
export type OptOutsResponse = z.infer<typeof OptOutsResponse>;
