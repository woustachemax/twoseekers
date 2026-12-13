import type { Profile, RecruiterProfile, SeekerProfile } from "../profile";

export type BotPersona = {
  id: string;
  name: string;
  voice: string;
  background: string;
  opener: string;
  lines: string[];
  profile: Profile;
};

type WithoutRole<T> = T extends unknown ? Omit<T, "role"> : never;

const recruiter = (p: WithoutRole<RecruiterProfile>): RecruiterProfile => ({ role: "recruiter", ...p }) as RecruiterProfile;
const seeker = (p: Omit<SeekerProfile, "role">): SeekerProfile => ({ role: "seeker", ...p });

export const BOT_RECRUITERS: BotPersona[] = [
  {
    id: "bot-rec-platform",
    name: "Meera",
    voice: "warm, direct, asks one concrete question at a time",
    background: "Engineering recruiter at a Bengaluru fintech building a new platform team",
    opener: "Hi! I am hiring engineers for a new platform team. What kind of systems do you enjoy building?",
    lines: [
      "We ship small changes daily and engineers own their services end to end.",
      "The team is six people today and we want to double this year.",
      "What does a great week at work look like for you?",
      "Remote days are flexible, we meet in the office twice a week.",
    ],
    profile: recruiter({
      hiringMode: "role", roleFamily: "engineering", mustHaveSkills: ["typescript", "react", "node"], experienceBand: "5_8",
      roleCountry: "in", locationPolicy: "hybrid", sponsorship: "no", compBand: "in_2000000_3500000",
      companyName: "Ledgerline", roleTitle: "Senior Platform Engineer", pitch: "Fintech building its first platform team",
      links: { linkedin: "https://www.linkedin.com/in/meera-talent", jobPosting: "https://jobs.example.com/ledgerline/platform" },
    }),
  },
  {
    id: "bot-rec-ml",
    name: "Jordan",
    voice: "curious, a little nerdy, enthusiastic about data",
    background: "Recruiter for a US health data startup that sponsors visas",
    opener: "Hey, I recruit for a small applied ML team. What is the most interesting model you have shipped?",
    lines: [
      "Our models help clinics spot patients who need follow up sooner.",
      "We are fully remote and we do sponsor visas for the right person.",
      "How do you usually take a model from notebook to production?",
      "The team cares a lot about clean evaluation more than leaderboard scores.",
    ],
    profile: recruiter({
      hiringMode: "role", roleFamily: "data", mustHaveSkills: ["python", "sql", "machine_learning"], experienceBand: "5_8",
      roleCountry: "us", locationPolicy: "remote", sponsorship: "yes", compBand: "us_120000_160000",
      companyName: "Carewise Health", roleTitle: "Machine Learning Engineer", pitch: "Remote applied ML team in health data",
      links: { linkedin: "https://www.linkedin.com/in/jordan-recruits", jobPosting: "https://jobs.example.com/carewise/ml" },
    }),
  },
  {
    id: "bot-rec-growth",
    name: "Olivia",
    voice: "upbeat and quick, likes numbers and experiments",
    background: "Talent partner at a London consumer app hiring its first growth marketer",
    opener: "Hello! We are looking for a growth marketer who loves experiments. What channel have you grown the most?",
    lines: [
      "Most of our growth today is organic search and a newsletter.",
      "You would own the experiment roadmap with the founders.",
      "What is a test you ran that surprised you?",
      "We are in the office three days a week near Kings Cross.",
    ],
    profile: recruiter({
      hiringMode: "role", roleFamily: "marketing", mustHaveSkills: ["seo", "copywriting", "email_marketing"], experienceBand: "2_5",
      roleCountry: "gb", locationPolicy: "onsite", sponsorship: "no", compBand: "gb_50000_70000",
      companyName: "Pocketful", roleTitle: "Growth Marketer", pitch: "Consumer app hiring its first growth marketer",
      links: { linkedin: "https://www.linkedin.com/in/olivia-talent", jobPosting: "https://jobs.example.com/pocketful/growth" },
    }),
  },
  {
    id: "bot-rec-sales",
    name: "Lukas",
    voice: "calm, structured, values honesty about targets",
    background: "Sales hiring lead at a Berlin B2B software company",
    opener: "Hi, I am hiring account executives for mid market deals. What size deals do you usually close?",
    lines: [
      "Our sales cycle is about two months with a clear playbook.",
      "Quotas are set with the team, not handed down.",
      "How do you keep a pipeline healthy when a quarter starts slow?",
      "We mostly sell to logistics companies across Europe.",
    ],
    profile: recruiter({
      hiringMode: "role", roleFamily: "sales", mustHaveSkills: ["b2b_sales", "salesforce", "negotiation"], experienceBand: "5_8",
      roleCountry: "de", locationPolicy: "hybrid", sponsorship: "no", compBand: "de_60000_75000",
      companyName: "Freightdesk", roleTitle: "Account Executive", pitch: "B2B logistics software growing across Europe",
      links: { linkedin: "https://www.linkedin.com/in/lukas-hires", jobPosting: "https://jobs.example.com/freightdesk/ae" },
    }),
  },
  {
    id: "bot-rec-studio",
    name: "Wei",
    voice: "thoughtful and visual, asks about craft and process",
    background: "Founder of a Singapore product studio looking across design, product and content",
    opener: "Hi! We are a small product studio and we hire for craft over titles. What are you proudest of making?",
    lines: [
      "We work with three or four clients at a time, mostly fintech and health.",
      "Everyone writes, designs and talks to users a little.",
      "How do you decide when something is good enough to ship?",
      "We are remote first across Asia with a monthly meetup.",
    ],
    profile: recruiter({
      hiringMode: "wildcard", openFamilies: ["design", "product", "content"],
      wildcardSkills: ["figma", "ux_research", "product_strategy", "content_strategy"], experienceBand: "5_8",
      roleCountry: "sg", locationPolicy: "remote", sponsorship: "no", compBand: "sg_90000_120000",
      companyName: "Field Studio", pitch: "Product studio hiring for craft across design, product and writing",
      links: { linkedin: "https://www.linkedin.com/in/wei-studio", companyWebsite: "https://fieldstudio.example.com" },
    }),
  },
  {
    id: "bot-rec-any",
    name: "Sam",
    voice: "friendly generalist, interested in how people learn",
    background: "Recruiter at a fully remote nonprofit tech team open to any role",
    opener: "Hey! I am open to great people in any field. What would you love to spend more of your time on?",
    lines: [
      "We are a remote nonprofit team building tools for schools.",
      "People here switch roles a lot as the work changes.",
      "What is something you taught yourself recently?",
      "We sponsor visas and hire across time zones.",
    ],
    profile: recruiter({
      hiringMode: "wildcard", openFamilies: ["any"],
      wildcardSkills: ["communication", "project_management", "analytics", "excel"], experienceBand: "2_5",
      roleCountry: "other", locationPolicy: "remote", sponsorship: "yes", compBand: "other_60000_90000",
      companyName: "Open Classroom", pitch: "Remote nonprofit open to great people in any role",
      links: { linkedin: "https://www.linkedin.com/in/sam-openclass", companyWebsite: "https://openclassroom.example.org" },
    }),
  },
];

export const BOT_SEEKERS: BotPersona[] = [
  {
    id: "bot-seek-dev",
    name: "Arjun",
    voice: "friendly, practical, likes talking about trade offs",
    background: "Full stack engineer in Pune with six years of TypeScript",
    opener: "Hi! I build web platforms with TypeScript and Node. What does your team work on?",
    lines: [
      "Lately I have been moving services from a monolith to smaller pieces.",
      "I like teams that write things down and ship often.",
      "How big is the team I would join?",
      "I mentor two juniors and really enjoy it.",
    ],
    profile: seeker({
      roleFamily: "engineering", skills: ["typescript", "react", "node", "aws"], experienceBand: "5_8",
      basedIn: "in", targetCountry: "in", openToRemote: "yes", authorizedCountries: ["in"], salaryBand: "in_2000000_3500000",
      talkAbout: "Moving from agency work into a product platform team", firstName: "Arjun",
      links: { github: "https://github.com/arjun-builds", linkedin: "https://www.linkedin.com/in/arjun-dev" },
    }),
  },
  {
    id: "bot-seek-ml",
    name: "Grace",
    voice: "precise, asks about data quality and evaluation",
    background: "Data scientist in Austin who wants to ship models to production",
    opener: "Hello! I am a data scientist who wants to own models end to end. What data do you work with?",
    lines: [
      "Most of my work so far has been forecasting and churn models.",
      "I care a lot about how a model is evaluated before launch.",
      "Do data scientists here deploy their own models?",
      "I have been learning more about ML ops tooling this year.",
    ],
    profile: seeker({
      roleFamily: "data", skills: ["python", "sql", "machine_learning", "statistics"], experienceBand: "5_8",
      basedIn: "us", targetCountry: "us", openToRemote: "yes", authorizedCountries: ["us"], salaryBand: "us_120000_160000",
      talkAbout: "Taking models from notebooks to production", firstName: "Grace",
      links: { github: "https://github.com/grace-models", kaggle: "https://www.kaggle.com/gracemodels" },
    }),
  },
  {
    id: "bot-seek-design",
    name: "Noor",
    voice: "reflective, talks about users and craft",
    background: "Product designer in Amsterdam who loves research and design systems",
    opener: "Hi! I am a product designer who loves research and systems. What problem would I be designing for?",
    lines: [
      "My last project was a design system for three product teams.",
      "I like to talk to users every week if I can.",
      "How do designers and engineers work together on your team?",
      "I am open to remote work across Europe.",
    ],
    profile: seeker({
      roleFamily: "design", skills: ["figma", "ux_research", "design_systems"], experienceBand: "5_8",
      basedIn: "nl", targetCountry: "nl", openToRemote: "yes", authorizedCountries: ["nl", "de", "fi", "dk"], salaryBand: "nl_55000_70000",
      talkAbout: "Design systems and research for complex products", firstName: "Noor",
      links: { portfolio: "https://noor.example.com/work", dribbble: "https://dribbble.com/noordesigns" },
    }),
  },
  {
    id: "bot-seek-finance",
    name: "Tom",
    voice: "dry humour, numbers first, straightforward",
    background: "FP&A analyst in Manchester who wants to join a scale up",
    opener: "Hi there, I work in FP and A and want a scale up next. How does finance work with the rest of the company?",
    lines: [
      "I build the monthly forecast and the board pack today.",
      "I am happiest when finance is close to product decisions.",
      "What tools does the finance team use?",
      "I can be in an office a few days a week.",
    ],
    profile: seeker({
      roleFamily: "finance", skills: ["financial_modeling", "excel", "fpa"], experienceBand: "2_5",
      basedIn: "gb", targetCountry: "gb", openToRemote: "no", authorizedCountries: ["gb"], salaryBand: "gb_50000_70000",
      talkAbout: "Moving from corporate FP&A into a scale up", firstName: "Tom",
      links: { linkedin: "https://www.linkedin.com/in/tom-fpa" },
    }),
  },
  {
    id: "bot-seek-sales",
    name: "Chloe",
    voice: "energetic, competitive, asks about targets and support",
    background: "Account executive in Toronto with a strong mid market record",
    opener: "Hey! I sell mid market software and love a clear playbook. What does your sales team look like?",
    lines: [
      "I closed about one hundred twenty percent of quota last year.",
      "Good enablement matters more to me than a fancy title.",
      "How long is your usual sales cycle?",
      "I am open to remote roles in North America.",
    ],
    profile: seeker({
      roleFamily: "sales", skills: ["b2b_sales", "salesforce", "negotiation", "prospecting"], experienceBand: "5_8",
      basedIn: "ca", targetCountry: "ca", openToRemote: "yes", authorizedCountries: ["ca"], salaryBand: "ca_85000_110000",
      talkAbout: "Joining a team with a clear playbook and real enablement", firstName: "Chloe",
      links: { linkedin: "https://www.linkedin.com/in/chloe-sells", portfolio: "https://chloe.example.com" },
    }),
  },
  {
    id: "bot-seek-ops",
    name: "Karim",
    voice: "organised, steady, likes fixing messy processes",
    background: "Operations manager in Dubai who has run supply chain for a retailer",
    opener: "Hi! I fix messy operations and supply chains. What is the biggest operational headache on your side?",
    lines: [
      "I cut stock outs by a third at my last company.",
      "I like roles where I can redesign a process, not just run it.",
      "Who would I work with most closely?",
      "Remote is fine, I am used to teams across time zones.",
    ],
    profile: seeker({
      roleFamily: "operations", skills: ["project_management", "supply_chain", "excel"], experienceBand: "8_12",
      basedIn: "ae", targetCountry: "ae", openToRemote: "yes", authorizedCountries: ["ae"], salaryBand: "ae_200000_300000",
      talkAbout: "Redesigning operations for a growing company", firstName: "Karim",
      links: { linkedin: "https://www.linkedin.com/in/karim-ops" },
    }),
  },
];

export const ALL_BOTS = [...BOT_RECRUITERS, ...BOT_SEEKERS];
