/**
 * Phase 1 check: the taxonomy is big enough, internally consistent, and the
 * matcher resolves the spellings people actually write.
 *
 * Run: npx tsx scripts/verify-skills.ts
 */
import {
  CATEGORY_LABELS,
  SKILLS,
  SKILL_INDEX,
  extractSkillIds,
  extractSkills,
  skillLabel,
  skillWeight,
  type SkillCategory,
} from "@/lib/skills";

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ok    ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function has(text: string, ...ids: string[]) {
  const found = new Set(extractSkillIds(text));
  const missing = ids.filter((id) => !found.has(id));

  check(
    `"${text.slice(0, 54)}" → ${ids.join(", ")}`,
    missing.length === 0,
    missing.length ? `missing ${missing.join(", ")}; got ${[...found].join(", ") || "nothing"}` : "",
  );
}

function hasNot(text: string, ...ids: string[]) {
  const found = new Set(extractSkillIds(text));
  const wrong = ids.filter((id) => found.has(id));

  check(
    `"${text.slice(0, 54)}" does not match ${ids.join(", ")}`,
    wrong.length === 0,
    wrong.length ? `matched ${wrong.join(", ")}` : "",
  );
}

console.log("\nTaxonomy shape");

check(`${SKILLS.length} skills (needs > 200)`, SKILLS.length > 200);

const ids = SKILLS.map((skill) => skill.id);
check("ids are unique", new Set(ids).size === ids.length);
check(
  "ids are kebab-case",
  ids.every((id) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)),
  ids.filter((id) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)).join(", "),
);
check("labels are non-empty", SKILLS.every((skill) => skill.label.trim().length > 0));
check(
  "weights are within 0–1",
  SKILLS.every((skill) => skill.weight === undefined || (skill.weight > 0 && skill.weight <= 1)),
);
check(
  "every category is used",
  (Object.keys(CATEGORY_LABELS) as SkillCategory[]).every((category) =>
    SKILLS.some((skill) => skill.category === category),
  ),
);

// Loading the module at all proves there are no alias collisions: buildIndex
// throws on one. This just reports how wide the net is.
console.log(`\n  ${SKILL_INDEX.byPhrase.size} indexed phrases, longest ${SKILL_INDEX.maxPhraseTokens} tokens`);
console.log(`  ${SKILL_INDEX.guarded.size} phrases guarded as ordinary English words\n`);

console.log("Spelling variants resolve to one skill");

has("Postgres", "postgresql");
has("PostgreSQL 16", "postgresql");
has("Postgre SQL", "postgresql");
has("powerbi dashboards", "power-bi");
has("Power BI", "power-bi");
has("Power-BI reports", "power-bi");
has("Node.js", "nodejs");
has("nodejs", "nodejs");
has("node js", "nodejs");
has("Built with C++ and C#", "cpp", "csharp");
has(".NET Core", "dotnet");
has("ASP.NET", "dotnet");
has("scikit-learn and sklearn", "scikit-learn");
has("Kubernetes (K8s) on EKS", "kubernetes");
has("CI/CD pipelines", "cicd");
has("REST APIs and GraphQL", "rest-api", "graphql");
has("TypeScript, React and Tailwind CSS", "typescript", "react", "tailwind");

console.log("\nLongest phrase wins");

const aws = extractSkills("Amazon Web Services");
check("'Amazon Web Services' counts aws once", aws.get("aws") === 1, JSON.stringify([...aws]));
check("'Amazon Web Services' matches nothing else", aws.size === 1, [...aws.keys()].join(", "));
has("Spring Boot microservices", "spring-boot", "microservices");
has("Ruby on Rails", "rails");

console.log("\nRepetition is counted, because the scorer needs it");

const repeated = extractSkills("Python developer. Python tooling. Strong python skills.");
check("python counted 3 times", repeated.get("python") === 3, String(repeated.get("python")));

console.log("\nOrdinary English words do not become skills");

hasNot("We need someone who can go further with less effort", "go", "less");
hasNot("Candidates who excel at this role", "excel");
hasNot("A rough sketch of the plan", "sketch");
hasNot("Starting in the spring semester", "spring-boot");
hasNot("He will compose a reply", "jetpack-compose");
hasNot("next steps for the team", "nextjs");

console.log("\n...but the capitalised technology still does");

has("Experience with Go and Rust", "go", "rust");
has("Microsoft Excel", "excel");
has("Spring Boot", "spring-boot");
has("Sketch and Figma", "sketch", "figma");
has("Next.js App Router", "nextjs");
has("Torch and TensorFlow", "pytorch", "tensorflow");

console.log("\nWeights reflect informativeness, not importance");

check("kubernetes weighs 1", skillWeight("kubernetes") === 1);
check("communication weighs 0.4", skillWeight("communication") === 0.4);
check("an unknown id weighs 1", skillWeight("not-a-skill") === 1);
check("labels resolve", skillLabel("power-bi") === "Power BI", skillLabel("power-bi"));
check("an unknown id labels as itself", skillLabel("not-a-skill") === "not-a-skill");

console.log(`\n${passed} passed, ${failed} failed\n`);

if (failed > 0) {
  process.exit(1);
}
