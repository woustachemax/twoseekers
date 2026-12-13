import { describe, expect, it } from "vitest";
import { BLOCKED_NOTICE, mentionsCompany, moderateMessage } from "../src";

const ctx = (stage: 0 | 1 | 2) => ({ stage, companyName: "Northwind Labs Pvt Ltd" });

describe("links and emails", () => {
  it.each([
    "see https://example.com",
    "my site is jane.dev",
    "www.example.org",
    "github.com/jane",
    "my site is jane dot dev",
    "my site is asha.work",
    "portfolio: jane.studio",
    "short link x.ly/abc",
    "see acme.co.uk/jobs",
  ])("blocks the link in %j before stage 2", (text) => {
    expect(moderateMessage(text, ctx(1))).toEqual({ ok: false, reason: "link", notice: BLOCKED_NOTICE });
  });

  it.each(["jane@example.com", "jane (at) example (dot) com", "jane at example dot com"])("blocks the email %j", (text) => {
    expect(moderateMessage(text, ctx(1))).toMatchObject({ ok: false, reason: "email" });
  });

  it("allows links and emails at stage 2", () => {
    expect(moderateMessage("jane@example.com or jane.dev", ctx(2))).toEqual({ ok: true });
  });

  it("does not flag ordinary sentences", () => {
    for (const text of [
      "I have 5.5 years in Node.js... e.g. backends",
      "We use Next and React, sounds good?",
      "Let us talk at 3pm",
      "Check the README.md and config.py, then main.go and app.ts",
      "Next.js, Vue.js and .NET Core, i.e. web stacks",
      "U.S. based, Ph.D. in stats, 9 a.m. starts",
    ]) {
      expect(moderateMessage(text, ctx(0))).toEqual({ ok: true });
    }
  });
});

describe("company name", () => {
  it("blocks the company name before stage 1 and allows it after", () => {
    expect(moderateMessage("I work at Northwind Labs", ctx(0))).toEqual({ ok: false, reason: "company", notice: BLOCKED_NOTICE });
    expect(moderateMessage("I work at Northwind Labs", ctx(1))).toEqual({ ok: true });
  });

  it("catches common variations, best effort", () => {
    for (const text of ["northwind labs!", "NORTHWIND-LABS", "it's NorthwindLabs", "n o r t h w i n d labs"]) {
      expect(mentionsCompany(text, "Northwind Labs Pvt Ltd")).toBe(true);
    }
  });

  it("ignores partial words and very short names", () => {
    expect(mentionsCompany("the north wind is cold", "Northwind")).toBe(false);
    expect(mentionsCompany("metadata pipelines", "Meta")).toBe(false);
    expect(mentionsCompany("an ab test", "AB")).toBe(false);
  });
});
