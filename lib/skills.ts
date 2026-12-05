import { compactForm, spacedForm, tokenise } from "@/lib/text/normalise";

/**
 * The skills taxonomy.
 *
 * Everything the matcher can recognise is in this file: a canonical id, a
 * display label, and the aliases people actually type. The point is that a
 * resume saying "postgres", a job ad saying "PostgreSQL" and a third document
 * saying "Postgre SQL" all resolve to the same skill — without which keyword
 * matching is just a spell-checker with opinions.
 *
 * `weight` is a skill's intrinsic informativeness, not its importance to any
 * one job. That both documents mention "communication" tells you almost
 * nothing, so it is worth 0.4 of a hit; that both mention "kubernetes" is
 * worth a full one. How much a *particular* job cares about a skill is a
 * separate question, answered in the scorer from how the job description
 * talks about it.
 */

export type SkillCategory =
  | "language"
  | "frontend"
  | "backend"
  | "database"
  | "cloud"
  | "data"
  | "analytics"
  | "mobile"
  | "testing"
  | "security"
  | "design"
  | "practice"
  | "soft";

export type Skill = {
  /** Stable, kebab-case. Stored in the database; never change one casually. */
  id: string;
  label: string;
  category: SkillCategory;
  /** Spellings seen in the wild. The id and label are indexed automatically. */
  aliases: string[];
  /** Intrinsic informativeness, 0–1. Omitted means 1. */
  weight?: number;
};

/** Human-readable category names, for grouping chips in the UI. */
export const CATEGORY_LABELS: Record<SkillCategory, string> = {
  language: "Languages",
  frontend: "Frontend",
  backend: "Backend",
  database: "Data stores",
  cloud: "Cloud and infrastructure",
  data: "Data and machine learning",
  analytics: "Analytics and BI",
  mobile: "Mobile",
  testing: "Testing",
  security: "Security",
  design: "Design",
  practice: "Ways of working",
  soft: "Working with people",
};

const LANGUAGES: Skill[] = [
  { id: "javascript", label: "JavaScript", category: "language", aliases: ["js", "ecmascript", "es6", "es2015", "vanilla js"] },
  { id: "typescript", label: "TypeScript", category: "language", aliases: ["ts"] },
  { id: "python", label: "Python", category: "language", aliases: ["python3", "py"] },
  { id: "java", label: "Java", category: "language", aliases: ["java se", "java ee", "j2ee"] },
  { id: "c", label: "C", category: "language", aliases: ["ansi c", "c language"] },
  { id: "cpp", label: "C++", category: "language", aliases: ["c++", "cplusplus", "c plus plus"] },
  { id: "csharp", label: "C#", category: "language", aliases: ["c#", "c sharp"] },
  { id: "go", label: "Go", category: "language", aliases: ["golang"] },
  { id: "rust", label: "Rust", category: "language", aliases: [] },
  { id: "ruby", label: "Ruby", category: "language", aliases: [] },
  { id: "php", label: "PHP", category: "language", aliases: [] },
  { id: "swift", label: "Swift", category: "language", aliases: [] },
  { id: "kotlin", label: "Kotlin", category: "language", aliases: [] },
  { id: "scala", label: "Scala", category: "language", aliases: [] },
  { id: "r", label: "R", category: "language", aliases: ["r language", "r lang"] },
  { id: "matlab", label: "MATLAB", category: "language", aliases: [] },
  { id: "perl", label: "Perl", category: "language", aliases: [] },
  { id: "dart", label: "Dart", category: "language", aliases: [] },
  { id: "elixir", label: "Elixir", category: "language", aliases: [] },
  { id: "haskell", label: "Haskell", category: "language", aliases: [] },
  { id: "lua", label: "Lua", category: "language", aliases: [] },
  { id: "clojure", label: "Clojure", category: "language", aliases: [] },
  { id: "objective-c", label: "Objective-C", category: "language", aliases: ["objc"] },
  { id: "bash", label: "Bash", category: "language", aliases: ["shell", "shell scripting", "sh", "zsh"] },
  { id: "powershell", label: "PowerShell", category: "language", aliases: ["pwsh"] },
  { id: "sql", label: "SQL", category: "language", aliases: ["structured query language", "ansi sql"] },
  { id: "vba", label: "VBA", category: "language", aliases: ["visual basic", "visual basic for applications"] },
  { id: "groovy", label: "Groovy", category: "language", aliases: [] },
  { id: "solidity", label: "Solidity", category: "language", aliases: [] },
  { id: "fsharp", label: "F#", category: "language", aliases: ["f#", "f sharp"] },
];

const FRONTEND: Skill[] = [
  { id: "react", label: "React", category: "frontend", aliases: ["react js", "react 18", "react 19"] },
  { id: "nextjs", label: "Next.js", category: "frontend", aliases: ["next js", "next"] },
  { id: "vue", label: "Vue", category: "frontend", aliases: ["vue js", "vue 3"] },
  { id: "nuxt", label: "Nuxt", category: "frontend", aliases: ["nuxt js"] },
  { id: "angular", label: "Angular", category: "frontend", aliases: ["angular js", "angular 2"] },
  { id: "svelte", label: "Svelte", category: "frontend", aliases: ["sveltekit", "svelte kit"] },
  { id: "solidjs", label: "SolidJS", category: "frontend", aliases: ["solid js"] },
  { id: "remix", label: "Remix", category: "frontend", aliases: ["remix run"] },
  { id: "astro", label: "Astro", category: "frontend", aliases: ["astro js"] },
  { id: "html", label: "HTML", category: "frontend", aliases: ["html5", "semantic html", "markup"] },
  { id: "css", label: "CSS", category: "frontend", aliases: ["css3", "cascading style sheets"] },
  { id: "sass", label: "Sass", category: "frontend", aliases: ["scss"] },
  { id: "less", label: "Less", category: "frontend", aliases: ["lesscss"], weight: 0.7 },
  { id: "tailwind", label: "Tailwind CSS", category: "frontend", aliases: ["tailwind", "tailwindcss"] },
  { id: "bootstrap", label: "Bootstrap", category: "frontend", aliases: ["twitter bootstrap"] },
  { id: "material-ui", label: "Material UI", category: "frontend", aliases: ["mui", "material design"] },
  { id: "chakra-ui", label: "Chakra UI", category: "frontend", aliases: ["chakra"] },
  { id: "shadcn-ui", label: "shadcn/ui", category: "frontend", aliases: ["shadcn"] },
  { id: "styled-components", label: "styled-components", category: "frontend", aliases: ["css in js", "emotion"] },
  { id: "redux", label: "Redux", category: "frontend", aliases: ["redux toolkit", "rtk"] },
  { id: "zustand", label: "Zustand", category: "frontend", aliases: [] },
  { id: "react-query", label: "React Query", category: "frontend", aliases: ["tanstack query"] },
  { id: "jquery", label: "jQuery", category: "frontend", aliases: [], weight: 0.6 },
  { id: "webpack", label: "Webpack", category: "frontend", aliases: [] },
  { id: "vite", label: "Vite", category: "frontend", aliases: ["vitejs"] },
  { id: "rollup", label: "Rollup", category: "frontend", aliases: ["rollupjs"] },
  { id: "babel", label: "Babel", category: "frontend", aliases: ["babeljs"] },
  { id: "esbuild", label: "esbuild", category: "frontend", aliases: ["swc"] },
  { id: "storybook", label: "Storybook", category: "frontend", aliases: [] },
  { id: "framer-motion", label: "Framer Motion", category: "frontend", aliases: ["framer"] },
  { id: "threejs", label: "Three.js", category: "frontend", aliases: ["three js", "webgl", "react three fiber"] },
  { id: "d3", label: "D3.js", category: "frontend", aliases: ["d3 js"] },
  { id: "web-components", label: "Web components", category: "frontend", aliases: ["custom elements", "lit", "stencil"] },
  { id: "accessibility", label: "Accessibility", category: "frontend", aliases: ["a11y", "wcag", "aria", "screen reader support"] },
  { id: "responsive-design", label: "Responsive design", category: "frontend", aliases: ["mobile first", "responsive web design"], weight: 0.7 },
  { id: "pwa", label: "Progressive web apps", category: "frontend", aliases: ["progressive web app", "service worker", "service workers"] },
  { id: "seo", label: "SEO", category: "frontend", aliases: ["search engine optimization", "search engine optimisation"], weight: 0.7 },
];

const BACKEND: Skill[] = [
  { id: "nodejs", label: "Node.js", category: "backend", aliases: ["node", "node js"] },
  { id: "express", label: "Express", category: "backend", aliases: ["express js"] },
  { id: "nestjs", label: "NestJS", category: "backend", aliases: ["nest js"] },
  { id: "fastify", label: "Fastify", category: "backend", aliases: [] },
  { id: "deno", label: "Deno", category: "backend", aliases: [] },
  { id: "bun", label: "Bun", category: "backend", aliases: [] },
  { id: "django", label: "Django", category: "backend", aliases: ["django rest framework", "drf"] },
  { id: "flask", label: "Flask", category: "backend", aliases: [] },
  { id: "fastapi", label: "FastAPI", category: "backend", aliases: ["fast api"] },
  { id: "spring-boot", label: "Spring Boot", category: "backend", aliases: ["spring", "spring framework"] },
  { id: "rails", label: "Ruby on Rails", category: "backend", aliases: ["rails", "ror"] },
  { id: "laravel", label: "Laravel", category: "backend", aliases: [] },
  { id: "symfony", label: "Symfony", category: "backend", aliases: [] },
  { id: "dotnet", label: ".NET", category: "backend", aliases: ["dot net", "net core", "dotnet core", "asp net", "asp net core"] },
  { id: "phoenix", label: "Phoenix", category: "backend", aliases: ["phoenix framework"] },
  { id: "graphql", label: "GraphQL", category: "backend", aliases: ["graph ql", "apollo", "apollo server"] },
  { id: "rest-api", label: "REST APIs", category: "backend", aliases: ["rest", "restful", "restful api", "rest api", "restful services"] },
  { id: "grpc", label: "gRPC", category: "backend", aliases: ["protobuf", "protocol buffers"] },
  { id: "websockets", label: "WebSockets", category: "backend", aliases: ["web sockets", "socket io"] },
  { id: "microservices", label: "Microservices", category: "backend", aliases: ["micro services", "service oriented architecture", "soa"] },
  { id: "serverless", label: "Serverless", category: "backend", aliases: ["faas", "function as a service", "edge functions"] },
  { id: "trpc", label: "tRPC", category: "backend", aliases: ["t rpc"] },
  { id: "kafka", label: "Apache Kafka", category: "backend", aliases: ["kafka"] },
  { id: "rabbitmq", label: "RabbitMQ", category: "backend", aliases: ["rabbit mq", "amqp"] },
  { id: "celery", label: "Celery", category: "backend", aliases: ["sidekiq", "bullmq"] },
  { id: "message-queues", label: "Message queues", category: "backend", aliases: ["message queue", "pub sub", "event driven architecture"], weight: 0.8 },
  { id: "caching", label: "Caching", category: "backend", aliases: ["cache", "memcached", "cache invalidation"], weight: 0.7 },
  { id: "cron-jobs", label: "Scheduled jobs", category: "backend", aliases: ["cron", "cron jobs", "background jobs", "batch jobs"], weight: 0.7 },
];

const DATABASES: Skill[] = [
  { id: "postgresql", label: "PostgreSQL", category: "database", aliases: ["postgres", "postgre sql", "psql"] },
  { id: "mysql", label: "MySQL", category: "database", aliases: ["my sql"] },
  { id: "sqlite", label: "SQLite", category: "database", aliases: ["sq lite"] },
  { id: "mongodb", label: "MongoDB", category: "database", aliases: ["mongo", "mongo db"] },
  { id: "redis", label: "Redis", category: "database", aliases: [] },
  { id: "cassandra", label: "Cassandra", category: "database", aliases: ["apache cassandra", "scylladb"] },
  { id: "dynamodb", label: "DynamoDB", category: "database", aliases: ["dynamo db", "dynamo"] },
  { id: "elasticsearch", label: "Elasticsearch", category: "database", aliases: ["elastic search", "opensearch", "elk", "elk stack"] },
  { id: "neo4j", label: "Neo4j", category: "database", aliases: ["neo 4j", "graph database"] },
  { id: "mariadb", label: "MariaDB", category: "database", aliases: ["maria db"] },
  { id: "oracle-db", label: "Oracle Database", category: "database", aliases: ["oracle", "oracle db", "plsql", "pl sql"] },
  { id: "sql-server", label: "SQL Server", category: "database", aliases: ["mssql", "ms sql", "microsoft sql server", "tsql", "t sql"] },
  { id: "cockroachdb", label: "CockroachDB", category: "database", aliases: ["cockroach db"] },
  { id: "clickhouse", label: "ClickHouse", category: "database", aliases: ["click house"] },
  { id: "influxdb", label: "InfluxDB", category: "database", aliases: ["influx db", "time series database", "timescaledb"] },
  { id: "snowflake", label: "Snowflake", category: "database", aliases: [] },
  { id: "bigquery", label: "BigQuery", category: "database", aliases: ["big query", "google bigquery"] },
  { id: "redshift", label: "Redshift", category: "database", aliases: ["amazon redshift", "aws redshift"] },
  { id: "databricks", label: "Databricks", category: "database", aliases: ["data bricks", "delta lake"] },
  { id: "supabase", label: "Supabase", category: "database", aliases: [] },
  { id: "firebase", label: "Firebase", category: "database", aliases: ["firestore"] },
  { id: "prisma", label: "Prisma", category: "database", aliases: ["prisma orm"] },
  { id: "sqlalchemy", label: "SQLAlchemy", category: "database", aliases: ["sql alchemy", "alembic"] },
  { id: "hibernate", label: "Hibernate", category: "database", aliases: ["jpa"] },
  { id: "typeorm", label: "TypeORM", category: "database", aliases: ["type orm"] },
  { id: "drizzle", label: "Drizzle ORM", category: "database", aliases: ["drizzle"] },
  { id: "database-design", label: "Database design", category: "database", aliases: ["schema design", "data modeling", "data modelling", "normalisation", "normalization", "er diagram"] },
  { id: "query-optimisation", label: "Query optimisation", category: "database", aliases: ["query optimization", "query tuning", "indexing", "explain plan", "database indexes"] },
  { id: "migrations", label: "Schema migrations", category: "database", aliases: ["database migrations", "migration scripts", "zero downtime migration"], weight: 0.8 },
];

const CLOUD: Skill[] = [
  { id: "aws", label: "AWS", category: "cloud", aliases: ["amazon web services"] },
  { id: "azure", label: "Azure", category: "cloud", aliases: ["microsoft azure", "azure cloud"] },
  { id: "gcp", label: "Google Cloud", category: "cloud", aliases: ["gcp", "google cloud platform"] },
  { id: "docker", label: "Docker", category: "cloud", aliases: ["containers", "containerization", "containerisation", "podman"] },
  { id: "kubernetes", label: "Kubernetes", category: "cloud", aliases: ["k8s", "kube", "eks", "aks", "gke"] },
  { id: "terraform", label: "Terraform", category: "cloud", aliases: ["hcl", "infrastructure as code", "iac"] },
  { id: "pulumi", label: "Pulumi", category: "cloud", aliases: [] },
  { id: "ansible", label: "Ansible", category: "cloud", aliases: ["puppet", "chef", "configuration management"] },
  { id: "jenkins", label: "Jenkins", category: "cloud", aliases: [] },
  { id: "github-actions", label: "GitHub Actions", category: "cloud", aliases: ["gh actions", "github action"] },
  { id: "gitlab-ci", label: "GitLab CI", category: "cloud", aliases: ["gitlab ci cd", "gitlab pipelines"] },
  { id: "circleci", label: "CircleCI", category: "cloud", aliases: ["circle ci", "travis ci"] },
  { id: "argocd", label: "Argo CD", category: "cloud", aliases: ["argocd", "gitops", "flux cd"] },
  { id: "helm", label: "Helm", category: "cloud", aliases: ["helm charts", "kustomize"] },
  { id: "prometheus", label: "Prometheus", category: "cloud", aliases: [] },
  { id: "grafana", label: "Grafana", category: "cloud", aliases: [] },
  { id: "datadog", label: "Datadog", category: "cloud", aliases: ["data dog"] },
  { id: "new-relic", label: "New Relic", category: "cloud", aliases: ["newrelic", "dynatrace"] },
  { id: "sentry", label: "Sentry", category: "cloud", aliases: ["error tracking"] },
  { id: "opentelemetry", label: "OpenTelemetry", category: "cloud", aliases: ["open telemetry", "otel", "distributed tracing"] },
  { id: "observability", label: "Observability", category: "cloud", aliases: ["monitoring", "alerting", "slo", "sli"], weight: 0.8 },
  { id: "nginx", label: "NGINX", category: "cloud", aliases: ["reverse proxy"] },
  { id: "apache-httpd", label: "Apache HTTP Server", category: "cloud", aliases: ["apache httpd", "httpd"] },
  { id: "linux", label: "Linux", category: "cloud", aliases: ["unix", "ubuntu", "debian", "centos", "rhel", "red hat"] },
  { id: "vercel", label: "Vercel", category: "cloud", aliases: [] },
  { id: "netlify", label: "Netlify", category: "cloud", aliases: [] },
  { id: "heroku", label: "Heroku", category: "cloud", aliases: ["render com", "fly io", "railway app"] },
  { id: "cloudflare", label: "Cloudflare", category: "cloud", aliases: ["cloudflare workers", "cloud flare"] },
  { id: "lambda", label: "AWS Lambda", category: "cloud", aliases: ["lambda functions", "aws lambda"] },
  { id: "s3", label: "Amazon S3", category: "cloud", aliases: ["s3", "object storage", "blob storage"] },
  { id: "ec2", label: "Amazon EC2", category: "cloud", aliases: ["ec2"] },
  { id: "cloudformation", label: "CloudFormation", category: "cloud", aliases: ["cloud formation", "cdk", "aws cdk", "sam template"] },
  { id: "istio", label: "Istio", category: "cloud", aliases: ["service mesh", "envoy", "linkerd"] },
  { id: "openshift", label: "OpenShift", category: "cloud", aliases: ["open shift"] },
  { id: "sre", label: "Site reliability engineering", category: "cloud", aliases: ["sre", "incident response", "on call", "oncall", "postmortems"] },
  { id: "load-balancing", label: "Load balancing", category: "cloud", aliases: ["load balancer", "autoscaling", "auto scaling", "high availability"], weight: 0.8 },
  { id: "networking", label: "Networking", category: "cloud", aliases: ["tcp ip", "dns", "vpc", "subnets", "firewall rules"], weight: 0.8 },
];

const DATA_ML: Skill[] = [
  { id: "machine-learning", label: "Machine learning", category: "data", aliases: ["ml", "supervised learning", "unsupervised learning", "predictive modeling", "predictive modelling"] },
  { id: "deep-learning", label: "Deep learning", category: "data", aliases: ["neural networks", "neural network", "cnn", "rnn", "lstm"] },
  { id: "nlp", label: "Natural language processing", category: "data", aliases: ["nlp", "text mining", "named entity recognition", "sentiment analysis", "spacy"] },
  { id: "computer-vision", label: "Computer vision", category: "data", aliases: ["opencv", "image recognition", "object detection", "image segmentation"] },
  { id: "pytorch", label: "PyTorch", category: "data", aliases: ["py torch", "torch"] },
  { id: "tensorflow", label: "TensorFlow", category: "data", aliases: ["tensor flow"] },
  { id: "keras", label: "Keras", category: "data", aliases: [] },
  { id: "scikit-learn", label: "scikit-learn", category: "data", aliases: ["sklearn", "scikit learn", "sci kit learn"] },
  { id: "pandas", label: "pandas", category: "data", aliases: ["pandas dataframe", "polars"] },
  { id: "numpy", label: "NumPy", category: "data", aliases: ["num py"] },
  { id: "scipy", label: "SciPy", category: "data", aliases: ["sci py"] },
  { id: "matplotlib", label: "Matplotlib", category: "data", aliases: ["mat plot lib"] },
  { id: "seaborn", label: "Seaborn", category: "data", aliases: ["sea born"] },
  { id: "plotly", label: "Plotly", category: "data", aliases: ["dash plotly"] },
  { id: "jupyter", label: "Jupyter", category: "data", aliases: ["jupyter notebook", "ipython", "notebooks", "google colab"] },
  { id: "spark", label: "Apache Spark", category: "data", aliases: ["spark", "pyspark", "spark sql"] },
  { id: "hadoop", label: "Hadoop", category: "data", aliases: ["hdfs", "mapreduce", "map reduce", "hive"] },
  { id: "airflow", label: "Apache Airflow", category: "data", aliases: ["airflow", "dagster", "prefect"] },
  { id: "dbt", label: "dbt", category: "data", aliases: ["data build tool"] },
  { id: "etl", label: "ETL", category: "data", aliases: ["elt", "data pipelines", "data pipeline", "data ingestion"] },
  { id: "data-warehouse", label: "Data warehousing", category: "data", aliases: ["data warehouse", "dimensional modeling", "star schema", "data lake", "lakehouse"] },
  { id: "feature-engineering", label: "Feature engineering", category: "data", aliases: ["feature selection", "feature store"] },
  { id: "mlops", label: "MLOps", category: "data", aliases: ["ml ops", "model deployment", "model serving", "model monitoring"] },
  { id: "mlflow", label: "MLflow", category: "data", aliases: ["ml flow", "weights and biases", "wandb", "experiment tracking"] },
  { id: "huggingface", label: "Hugging Face", category: "data", aliases: ["hugging face", "transformers library"] },
  { id: "llm", label: "Large language models", category: "data", aliases: ["llm", "llms", "gpt", "generative ai", "genai", "foundation models"] },
  { id: "langchain", label: "LangChain", category: "data", aliases: ["lang chain", "llamaindex", "llama index"] },
  { id: "rag", label: "Retrieval-augmented generation", category: "data", aliases: ["rag", "vector database", "vector search", "embeddings", "pinecone", "pgvector", "weaviate"] },
  { id: "prompt-engineering", label: "Prompt engineering", category: "data", aliases: ["prompting", "few shot prompting", "evals"] },
  { id: "gradient-boosting", label: "Gradient boosting", category: "data", aliases: ["xgboost", "lightgbm", "light gbm", "catboost", "random forest"] },
  { id: "statistics", label: "Statistics", category: "data", aliases: ["statistical analysis", "hypothesis testing", "regression analysis", "bayesian"] },
  { id: "ab-testing", label: "A/B testing", category: "data", aliases: ["a b testing", "split testing", "experimentation", "experiment design"] },
  { id: "time-series", label: "Time series analysis", category: "data", aliases: ["time series", "forecasting", "arima", "prophet"] },
  { id: "recommender-systems", label: "Recommender systems", category: "data", aliases: ["recommendation systems", "recommendation engine", "collaborative filtering"] },
  { id: "reinforcement-learning", label: "Reinforcement learning", category: "data", aliases: ["rl", "q learning"] },
  { id: "data-cleaning", label: "Data cleaning", category: "data", aliases: ["data wrangling", "data quality", "data validation"], weight: 0.8 },
];

const ANALYTICS: Skill[] = [
  { id: "power-bi", label: "Power BI", category: "analytics", aliases: ["powerbi", "power bi", "microsoft power bi"] },
  { id: "tableau", label: "Tableau", category: "analytics", aliases: [] },
  { id: "looker", label: "Looker", category: "analytics", aliases: ["looker studio", "google data studio", "data studio"] },
  { id: "metabase", label: "Metabase", category: "analytics", aliases: ["meta base"] },
  { id: "superset", label: "Apache Superset", category: "analytics", aliases: ["superset", "redash"] },
  { id: "google-analytics", label: "Google Analytics", category: "analytics", aliases: ["ga4", "google analytics 4"] },
  { id: "excel", label: "Excel", category: "analytics", aliases: ["microsoft excel", "spreadsheets", "pivot tables", "vlookup"], weight: 0.7 },
  { id: "qlik", label: "Qlik", category: "analytics", aliases: ["qlikview", "qlik sense"] },
  { id: "sas", label: "SAS", category: "analytics", aliases: [] },
  { id: "spss", label: "SPSS", category: "analytics", aliases: ["stata"] },
  { id: "dax", label: "DAX", category: "analytics", aliases: ["data analysis expressions", "power query"] },
  { id: "data-visualisation", label: "Data visualisation", category: "analytics", aliases: ["data visualization", "dashboards", "dashboarding", "reporting"] },
  { id: "product-analytics", label: "Product analytics", category: "analytics", aliases: ["amplitude", "mixpanel", "heap analytics", "posthog"] },
  { id: "kpi-reporting", label: "KPI reporting", category: "analytics", aliases: ["kpis", "metrics definition", "okrs"], weight: 0.7 },
];

const MOBILE: Skill[] = [
  { id: "react-native", label: "React Native", category: "mobile", aliases: ["react native"] },
  { id: "flutter", label: "Flutter", category: "mobile", aliases: [] },
  { id: "ios", label: "iOS development", category: "mobile", aliases: ["ios", "uikit", "xcode"] },
  { id: "android", label: "Android development", category: "mobile", aliases: ["android", "android studio"] },
  { id: "swiftui", label: "SwiftUI", category: "mobile", aliases: ["swift ui"] },
  { id: "jetpack-compose", label: "Jetpack Compose", category: "mobile", aliases: ["compose", "android jetpack"] },
  { id: "expo", label: "Expo", category: "mobile", aliases: [] },
  { id: "ionic", label: "Ionic", category: "mobile", aliases: ["capacitor", "cordova"] },
  { id: "xamarin", label: "Xamarin", category: "mobile", aliases: ["maui", "net maui"] },
  { id: "app-release", label: "App store releases", category: "mobile", aliases: ["app store", "play store", "testflight", "mobile release"], weight: 0.7 },
  { id: "push-notifications", label: "Push notifications", category: "mobile", aliases: ["fcm", "apns", "firebase messaging"], weight: 0.7 },
  { id: "offline-first", label: "Offline-first apps", category: "mobile", aliases: ["offline first", "local first", "offline sync"], weight: 0.8 },
];

const TESTING: Skill[] = [
  { id: "jest", label: "Jest", category: "testing", aliases: [] },
  { id: "vitest", label: "Vitest", category: "testing", aliases: ["vite test"] },
  { id: "playwright", label: "Playwright", category: "testing", aliases: ["play wright"] },
  { id: "cypress", label: "Cypress", category: "testing", aliases: [] },
  { id: "selenium", label: "Selenium", category: "testing", aliases: ["webdriver", "selenium webdriver"] },
  { id: "puppeteer", label: "Puppeteer", category: "testing", aliases: [] },
  { id: "testing-library", label: "Testing Library", category: "testing", aliases: ["react testing library", "rtl", "dom testing library"] },
  { id: "mocha", label: "Mocha", category: "testing", aliases: ["chai", "sinon", "jasmine"] },
  { id: "junit", label: "JUnit", category: "testing", aliases: ["j unit", "testng", "mockito"] },
  { id: "pytest", label: "pytest", category: "testing", aliases: ["py test", "unittest"] },
  { id: "rspec", label: "RSpec", category: "testing", aliases: ["r spec", "capybara"] },
  { id: "unit-testing", label: "Unit testing", category: "testing", aliases: ["unit tests"] },
  { id: "integration-testing", label: "Integration testing", category: "testing", aliases: ["integration tests", "contract testing"] },
  { id: "e2e-testing", label: "End-to-end testing", category: "testing", aliases: ["e2e testing", "end to end testing", "e2e tests"] },
  { id: "tdd", label: "Test-driven development", category: "testing", aliases: ["tdd", "test driven development", "bdd", "behaviour driven development", "behavior driven development"] },
  { id: "load-testing", label: "Load testing", category: "testing", aliases: ["performance testing", "k6", "jmeter", "locust", "stress testing"] },
  { id: "test-automation", label: "Test automation", category: "testing", aliases: ["automated testing", "qa automation"] },
  { id: "accessibility-testing", label: "Accessibility testing", category: "testing", aliases: ["axe core", "screen reader testing", "a11y testing"] },
];

const SECURITY: Skill[] = [
  { id: "oauth", label: "OAuth", category: "security", aliases: ["oauth2", "oauth 2", "openid connect", "oidc", "sso", "single sign on"] },
  { id: "jwt", label: "JWT", category: "security", aliases: ["json web token", "json web tokens"] },
  { id: "saml", label: "SAML", category: "security", aliases: [] },
  { id: "owasp", label: "OWASP", category: "security", aliases: ["owasp top 10", "xss", "csrf", "sql injection"] },
  { id: "penetration-testing", label: "Penetration testing", category: "security", aliases: ["pen testing", "pentest", "pentesting", "ethical hacking", "red team"] },
  { id: "cryptography", label: "Cryptography", category: "security", aliases: ["encryption", "aes", "rsa", "hashing", "key management"] },
  { id: "tls", label: "TLS", category: "security", aliases: ["ssl", "https", "certificates", "mtls"] },
  { id: "iam", label: "Identity and access management", category: "security", aliases: ["iam", "rbac", "role based access control", "access control", "authorisation", "authorization"] },
  { id: "zero-trust", label: "Zero trust", category: "security", aliases: ["zero trust architecture"] },
  { id: "soc2", label: "SOC 2", category: "security", aliases: ["soc 2", "soc 2 type 2", "iso 27001"] },
  { id: "gdpr", label: "GDPR", category: "security", aliases: ["data protection", "privacy by design", "ccpa"] },
  { id: "hipaa", label: "HIPAA", category: "security", aliases: ["phi", "protected health information"] },
  { id: "siem", label: "SIEM", category: "security", aliases: ["splunk", "security monitoring", "soc analyst"] },
  { id: "threat-modelling", label: "Threat modelling", category: "security", aliases: ["threat modeling", "risk assessment", "security review"] },
  { id: "secrets-management", label: "Secrets management", category: "security", aliases: ["hashicorp vault", "key vault", "secret rotation", "kms"] },
  { id: "dependency-scanning", label: "Dependency scanning", category: "security", aliases: ["sast", "dast", "snyk", "dependabot", "supply chain security"] },
];

const DESIGN: Skill[] = [
  { id: "figma", label: "Figma", category: "design", aliases: [] },
  { id: "sketch", label: "Sketch", category: "design", aliases: [] },
  { id: "adobe-xd", label: "Adobe XD", category: "design", aliases: ["adobe experience design"] },
  { id: "photoshop", label: "Photoshop", category: "design", aliases: ["adobe photoshop"] },
  { id: "illustrator", label: "Illustrator", category: "design", aliases: ["adobe illustrator"] },
  { id: "ui-design", label: "UI design", category: "design", aliases: ["user interface design", "visual design", "interface design"] },
  { id: "ux-research", label: "UX research", category: "design", aliases: ["user research", "usability testing", "user interviews"] },
  { id: "wireframing", label: "Wireframing", category: "design", aliases: ["wireframes", "low fidelity mockups"] },
  { id: "prototyping", label: "Prototyping", category: "design", aliases: ["prototypes", "interactive prototype"] },
  { id: "design-systems", label: "Design systems", category: "design", aliases: ["design system", "component library", "style guide"] },
  { id: "typography", label: "Typography", category: "design", aliases: ["type scale", "font pairing"] },
  { id: "motion-design", label: "Motion design", category: "design", aliases: ["after effects", "lottie", "micro interactions"] },
];

const PRACTICES: Skill[] = [
  { id: "agile", label: "Agile", category: "practice", aliases: ["agile methodology", "agile development"], weight: 0.6 },
  { id: "scrum", label: "Scrum", category: "practice", aliases: ["sprint planning", "standups", "retrospectives", "scrum master"], weight: 0.7 },
  { id: "kanban", label: "Kanban", category: "practice", aliases: [], weight: 0.6 },
  { id: "cicd", label: "CI/CD", category: "practice", aliases: ["ci cd", "cicd", "continuous integration", "continuous delivery", "continuous deployment", "build pipeline"] },
  { id: "git", label: "Git", category: "practice", aliases: ["version control", "git flow", "branching strategy", "rebasing"], weight: 0.7 },
  { id: "github", label: "GitHub", category: "practice", aliases: ["git hub"], weight: 0.6 },
  { id: "gitlab", label: "GitLab", category: "practice", aliases: ["git lab"], weight: 0.6 },
  { id: "bitbucket", label: "Bitbucket", category: "practice", aliases: ["bit bucket"], weight: 0.6 },
  { id: "jira", label: "Jira", category: "practice", aliases: ["atlassian jira", "linear app"], weight: 0.6 },
  { id: "confluence", label: "Confluence", category: "practice", aliases: ["notion workspace"], weight: 0.6 },
  { id: "code-review", label: "Code review", category: "practice", aliases: ["peer review", "pull request review", "pr review"], weight: 0.7 },
  { id: "pair-programming", label: "Pair programming", category: "practice", aliases: ["mob programming"], weight: 0.7 },
  { id: "system-design", label: "System design", category: "practice", aliases: ["distributed systems", "architecture design", "software architecture", "scalability"] },
  { id: "api-design", label: "API design", category: "practice", aliases: ["api versioning", "openapi", "swagger", "api documentation"] },
  { id: "technical-writing", label: "Technical writing", category: "practice", aliases: ["documentation", "runbooks", "design docs", "architecture decision records"], weight: 0.7 },
  { id: "oop", label: "Object-oriented programming", category: "practice", aliases: ["oop", "object oriented", "solid principles"], weight: 0.7 },
  { id: "functional-programming", label: "Functional programming", category: "practice", aliases: ["fp", "immutability", "pure functions"], weight: 0.7 },
  { id: "design-patterns", label: "Design patterns", category: "practice", aliases: ["architectural patterns", "gang of four"], weight: 0.7 },
  { id: "refactoring", label: "Refactoring", category: "practice", aliases: ["legacy code", "technical debt", "code quality"], weight: 0.7 },
  { id: "performance-optimisation", label: "Performance optimisation", category: "practice", aliases: ["performance optimization", "profiling", "latency reduction", "core web vitals"] },
  { id: "feature-flags", label: "Feature flags", category: "practice", aliases: ["feature toggles", "launchdarkly", "progressive rollout", "canary release"], weight: 0.7 },
  { id: "monorepo", label: "Monorepo tooling", category: "practice", aliases: ["monorepo", "turborepo", "nx workspace", "lerna", "pnpm workspaces"], weight: 0.7 },
  { id: "i18n", label: "Internationalisation", category: "practice", aliases: ["internationalization", "i18n", "localisation", "localization", "l10n"] },
];

const SOFT: Skill[] = [
  { id: "communication", label: "Communication", category: "soft", aliases: ["written communication", "verbal communication", "communication skills"], weight: 0.4 },
  { id: "leadership", label: "Leadership", category: "soft", aliases: ["team leadership", "tech lead", "leading teams"], weight: 0.5 },
  { id: "mentoring", label: "Mentoring", category: "soft", aliases: ["coaching", "mentorship", "onboarding engineers"], weight: 0.5 },
  { id: "stakeholder-management", label: "Stakeholder management", category: "soft", aliases: ["stakeholder communication", "managing stakeholders", "client facing"], weight: 0.5 },
  { id: "project-management", label: "Project management", category: "soft", aliases: ["delivery management", "roadmap planning", "programme management", "program management"], weight: 0.5 },
  { id: "problem-solving", label: "Problem solving", category: "soft", aliases: ["analytical thinking", "critical thinking", "troubleshooting", "debugging"], weight: 0.4 },
  { id: "collaboration", label: "Collaboration", category: "soft", aliases: ["teamwork", "cross functional", "cross functional collaboration"], weight: 0.4 },
  { id: "presenting", label: "Presenting", category: "soft", aliases: ["presentation skills", "public speaking", "running demos"], weight: 0.4 },
  { id: "negotiation", label: "Negotiation", category: "soft", aliases: ["influencing", "conflict resolution"], weight: 0.4 },
  { id: "time-management", label: "Time management", category: "soft", aliases: ["prioritisation", "prioritization", "self management"], weight: 0.4 },
  { id: "ownership", label: "Ownership", category: "soft", aliases: ["self starter", "autonomy", "proactive", "bias for action"], weight: 0.4 },
  { id: "customer-focus", label: "Customer focus", category: "soft", aliases: ["customer obsession", "user empathy", "customer facing"], weight: 0.4 },
  { id: "hiring", label: "Hiring and interviewing", category: "soft", aliases: ["interviewing candidates", "technical interviews", "recruiting"], weight: 0.5 },
];

/** Every skill the matcher knows about, in category order. */
export const SKILLS: Skill[] = [
  ...LANGUAGES,
  ...FRONTEND,
  ...BACKEND,
  ...DATABASES,
  ...CLOUD,
  ...DATA_ML,
  ...ANALYTICS,
  ...MOBILE,
  ...TESTING,
  ...SECURITY,
  ...DESIGN,
  ...PRACTICES,
  ...SOFT,
];

export const SKILL_BY_ID: ReadonlyMap<string, Skill> = new Map(
  SKILLS.map((skill) => [skill.id, skill]),
);

/** The display label for a stored id, falling back to the id itself. */
export function skillLabel(id: string): string {
  return SKILL_BY_ID.get(id)?.label ?? id;
}

/** A skill's intrinsic informativeness, defaulting to 1. */
export function skillWeight(id: string): number {
  return SKILL_BY_ID.get(id)?.weight ?? 1;
}

export function skillCategory(id: string): SkillCategory | null {
  return SKILL_BY_ID.get(id)?.category ?? null;
}

/**
 * Terms that are also ordinary English words.
 *
 * "We need someone who can go further with less" is not a Go and Less
 * developer, and "candidates who excel at this" has not used Excel. These
 * phrases only count when the raw text capitalises them, which resumes and
 * job ads do essentially without exception for a technology's name. Longer
 * forms are unaffected: "spring boot" and "pytorch" are never ambiguous,
 * only the bare "spring" and "torch".
 */
const AMBIGUOUS_TERMS: ReadonlySet<string> = new Set([
  "c",
  "r",
  "go",
  "less",
  "rust",
  "swift",
  "dart",
  "ruby",
  "java",
  "spring",
  "excel",
  "sketch",
  "helm",
  "sentry",
  "mocha",
  "chai",
  "chef",
  "puppet",
  "prophet",
  "torch",
  "compose",
  "remix",
  "bun",
  "phoenix",
  "flutter",
  "ionic",
  "astro",
  "next",
  "sas",
  "dash plotly",
  "hive",
  "linear app",
  "render com",
]);

type SkillIndex = {
  /** Normalised phrase → canonical skill id. */
  byPhrase: ReadonlyMap<string, string>;
  /** The phrases that need a capitalised mention, by their indexed form. */
  guarded: ReadonlySet<string>;
  /** The longest phrase, in tokens, so the matcher knows how far to look. */
  maxPhraseTokens: number;
};

/**
 * Builds the lookup once, at module load.
 *
 * Each term is registered under both its spaced and compact forms, so
 * "node js", "node.js" and "nodejs" all land on the same id. A collision —
 * two skills claiming one phrase — is a bug in the taxonomy, so this throws
 * rather than silently preferring whichever was declared first.
 */
function buildIndex(): SkillIndex {
  const byPhrase = new Map<string, string>();
  const guarded = new Set<string>();
  let maxPhraseTokens = 1;

  const register = (phrase: string, skill: Skill) => {
    const spaced = spacedForm(phrase);

    if (!spaced) {
      return;
    }

    const ambiguous = AMBIGUOUS_TERMS.has(spaced);

    for (const form of new Set([spaced, compactForm(phrase)])) {
      const existing = byPhrase.get(form);

      if (existing && existing !== skill.id) {
        throw new Error(
          `Skill alias collision: "${form}" is claimed by both "${existing}" and "${skill.id}"`,
        );
      }

      byPhrase.set(form, skill.id);

      if (ambiguous) {
        guarded.add(form);
      }
    }

    maxPhraseTokens = Math.max(maxPhraseTokens, spaced.split(" ").length);
  };

  for (const skill of SKILLS) {
    register(skill.id.replace(/-/g, " "), skill);
    register(skill.label, skill);

    for (const alias of skill.aliases) {
      register(alias, skill);
    }
  }

  return { byPhrase, guarded, maxPhraseTokens };
}

export const SKILL_INDEX: SkillIndex = buildIndex();

/** Cached per guarded phrase: does the raw text capitalise it anywhere? */
const capitalisedCache = new Map<string, RegExp>();

function capitalisedPattern(phrase: string): RegExp {
  const cached = capitalisedCache.get(phrase);

  if (cached) {
    return cached;
  }

  // Words may be separated by anything non-alphanumeric in the raw text, so
  // "power bi" also matches "Power-BI". The leading guard keeps the match on
  // a word boundary, which a regex word-boundary escape cannot do next to
  // a "+" or a "#".
  const body = phrase
    .split(" ")
    .map((word) => word.replace(/[^a-zA-Z0-9]/g, (char) => "\\" + char))
    .join("[^a-zA-Z0-9]{0,2}");

  const pattern = new RegExp(`(^|[^a-zA-Z0-9])(${body})(?![a-zA-Z0-9])`, "gi");

  capitalisedCache.set(phrase, pattern);

  return pattern;
}

function hasCapitalisedMention(rawText: string, phrase: string): boolean {
  const pattern = capitalisedPattern(phrase);

  pattern.lastIndex = 0;

  let match = pattern.exec(rawText);

  while (match) {
    const term = match[2];

    // An all-caps or title-cased occurrence is a name, not a sentence word.
    if (term && term[0] !== term[0]?.toLowerCase()) {
      return true;
    }

    match = pattern.exec(rawText);
  }

  return false;
}

/**
 * Finds every skill mentioned in a piece of text, with how many times.
 *
 * Longest phrases win: "amazon web services" resolves to `aws` once, not to
 * `aws` plus whatever "services" might be, because tokens consumed by a long
 * match are not offered to a shorter one. Counts matter to the scorer — a
 * skill a job description repeats is one it cares about.
 */
export function extractSkills(text: string): Map<string, number> {
  const tokens = tokenise(text);
  const counts = new Map<string, number>();
  const consumed = new Array<boolean>(tokens.length).fill(false);

  for (let size = Math.min(SKILL_INDEX.maxPhraseTokens, tokens.length); size >= 1; size -= 1) {
    for (let start = 0; start + size <= tokens.length; start += 1) {
      if (isConsumed(consumed, start, size)) {
        continue;
      }

      const window = tokens.slice(start, start + size);
      const spaced = window.join(" ");
      const compact = window.join("");
      const form = SKILL_INDEX.byPhrase.has(spaced) ? spaced : compact;
      const id = SKILL_INDEX.byPhrase.get(form);

      if (!id) {
        continue;
      }

      if (SKILL_INDEX.guarded.has(form) && !hasCapitalisedMention(text, spaced)) {
        continue;
      }

      counts.set(id, (counts.get(id) ?? 0) + 1);

      for (let offset = 0; offset < size; offset += 1) {
        consumed[start + offset] = true;
      }
    }
  }

  return counts;
}

function isConsumed(consumed: boolean[], start: number, size: number): boolean {
  for (let offset = 0; offset < size; offset += 1) {
    if (consumed[start + offset]) {
      return true;
    }
  }

  return false;
}

/** Just the ids, for callers that do not care how often a skill appeared. */
export function extractSkillIds(text: string): string[] {
  return [...extractSkills(text).keys()];
}
