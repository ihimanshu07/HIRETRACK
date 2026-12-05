import { describe, expect, it } from "vitest";

import { emphasisBySkill, isHeading, toneOfLine } from "./emphasis";
import { FRONTEND_REACT_JD, PLATFORM_DEVOPS_JD } from "./fixtures";

describe("toneOfLine", () => {
  it("reads explicit requirement language", () => {
    expect(toneOfLine("Requirements:")).toBe("required");
    expect(toneOfLine("- Kubernetes is a must have")).toBe("required");
    expect(toneOfLine("Minimum qualifications")).toBe("required");
    expect(toneOfLine("You must have shipped a production service")).toBe("required");
  });

  it("treats a stated number of years as a requirement wherever it appears", () => {
    expect(toneOfLine("- 5+ years building production web applications")).toBe("required");
    expect(toneOfLine("At least 3 years with Terraform")).toBe("required");
  });

  it("reads optional language", () => {
    expect(toneOfLine("Nice to have:")).toBe("preferred");
    expect(toneOfLine("- Go would be a plus")).toBe("preferred");
    expect(toneOfLine("Bonus points:")).toBe("preferred");
    expect(toneOfLine("Desirable:")).toBe("preferred");
  });

  it("says nothing about an ordinary line", () => {
    expect(toneOfLine("You will own the component library.")).toBe("neutral");
    expect(toneOfLine("")).toBe("neutral");
  });

  /*
   * "Preferred but not required" is optional: the "not" negates *required*.
   * "Not a nice-to-have" is the opposite: the "not" negates *preferred*.
   * Both contain the same two words, so order of testing alone cannot
   * separate them.
   */
  it("distinguishes negated optionality from negated requirement", () => {
    expect(toneOfLine("Kubernetes experience preferred but not required")).toBe("preferred");
    expect(toneOfLine("TypeScript, not as a nice-to-have but as how you write code")).toBe(
      "neutral",
    );
    expect(toneOfLine("Docker is not a bonus, it is the job")).toBe("neutral");
    expect(toneOfLine("This is more than a nice to have")).toBe("neutral");
  });
});

describe("isHeading", () => {
  it("treats a line ending in a colon as a heading", () => {
    expect(isHeading("Requirements:")).toBe(true);
    expect(isHeading("What we need from you:")).toBe(true);
  });

  it("treats a short toned line without punctuation as a heading", () => {
    expect(isHeading("Nice to have")).toBe(true);
    expect(isHeading("Bonus points")).toBe(true);
  });

  it("does not treat an ordinary sentence as a heading", () => {
    expect(isHeading("You will own the component library and work with our designer.")).toBe(false);
    expect(isHeading("")).toBe(false);
  });
});

describe("emphasisBySkill", () => {
  it("carries a heading's tone down to the bullets under it", () => {
    const tones = emphasisBySkill(
      ["Requirements:", "- Kubernetes", "- Terraform", "", "Nice to have:", "- Go", "- Rust"].join(
        "\n",
      ),
    );

    expect(tones.get("kubernetes")).toBe("required");
    expect(tones.get("terraform")).toBe("required");
    expect(tones.get("go")).toBe("preferred");
    expect(tones.get("rust")).toBe("preferred");
  });

  it("lets a heading reset the section tone", () => {
    const tones = emphasisBySkill(
      ["Nice to have:", "- Redis", "", "About the role:", "- Docker"].join("\n"),
    );

    expect(tones.get("redis")).toBe("preferred");
    expect(tones.get("docker")).toBe("neutral");
  });

  it("lets a line's own wording beat the heading above it", () => {
    const tones = emphasisBySkill(
      ["Nice to have:", "- Redis", "- Docker is required, no exceptions"].join("\n"),
    );

    expect(tones.get("redis")).toBe("preferred");
    expect(tones.get("docker")).toBe("required");
  });

  it("takes the strongest tone when a skill appears more than once", () => {
    const tones = emphasisBySkill(
      ["Nice to have:", "- Python", "", "Requirements:", "- Python, daily"].join("\n"),
    );

    expect(tones.get("python")).toBe("required");
  });

  it("prefers a neutral mention over an optional one", () => {
    const tones = emphasisBySkill(
      ["Nice to have:", "- Python", "", "We write Python every day."].join("\n"),
    );

    expect(tones.get("python")).toBe("neutral");
  });

  it("classifies the real job descriptions the way a reader would", () => {
    const frontend = emphasisBySkill(FRONTEND_REACT_JD);

    expect(frontend.get("react")).toBe("required");
    expect(frontend.get("typescript")).toBe("required");
    expect(frontend.get("nextjs")).toBe("required");
    expect(frontend.get("jest")).toBe("preferred");
    expect(frontend.get("storybook")).toBe("preferred");
    expect(frontend.get("graphql")).toBe("preferred");

    const platform = emphasisBySkill(PLATFORM_DEVOPS_JD);

    expect(platform.get("terraform")).toBe("required");
    expect(platform.get("kubernetes")).toBe("required");
    expect(platform.get("go")).toBe("preferred");
    expect(platform.get("prometheus")).toBe("preferred");
  });

  it("returns nothing for a job description that names no skill", () => {
    expect(emphasisBySkill("We need a calm person for the late shift.").size).toBe(0);
  });
});
