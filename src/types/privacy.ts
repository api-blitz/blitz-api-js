/** Response models for the Privacy resource. */

import * as z from "zod";
import { cursor_fields } from "./envelopes.js";
import { blitzList, blitzObject } from "./models.js";

/**
 * A person your account received who asked to have their data deleted or not sold or
 * shared. Only the values your account received are listed. Emails and phones come only
 * as SHA-256 hashes (lower-case hex): an email is trimmed and put in lower case before
 * hashing, a phone is written in E.164 (`+` and digits only), or as digits only when it was
 * sent without a country code.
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
  /** SHA-256 (lower-case hex) of each email your account received. */
  email_hashes: blitzList(z.string()),
  /** SHA-256 (lower-case hex) of each phone your account received. */
  phone_hashes: blitzList(z.string()),
});
export type OptOut = z.infer<typeof OptOut>;

/**
 * One page of `privacy.opt_outs`, newest first. Not built with `cursor_envelope`: the
 * spec's `200` schema for `/v2/privacy/opt-outs` has no `fair_usage` block.
 */
export const OptOutsResponse = blitzObject(cursor_fields(OptOut));
export type OptOutsResponse = z.infer<typeof OptOutsResponse>;
