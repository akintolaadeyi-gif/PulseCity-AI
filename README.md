# PulseCity AI

### From community reports to coordinated civic response.

PulseCity AI is a civic intelligence and incident response
platform designed for Cross River State, Nigeria.

It helps communities report infrastructure hazards, identify
related incidents and coordinate accountable human-led responses.

**Calabar Build with AI Hackathon 2026**

## Live application

https://pulse-city-ai.vercel.app/

## The problem

Infrastructure concerns such as blocked drainage, flooding,
erosion and unsafe structures are often reported in isolation.

Without structured evidence, geographic context and accountable
response workflows, recurring concerns can remain unresolved.

PulseCity connects citizen observations with actionable
information for human decision-makers.

## Core capabilities

### Citizen reporting

- Interactive map-based reporting
- Cross River State locality selection
- Secure photographic evidence
- AI-assisted report assessment
- Community voting and discussion
- Report status tracking
- Account registration and password recovery

### Civic intelligence

- Structured AI report assessment
- Evidence quality and missing information
- Explainable geographic incident correlation
- Consolidation of related reports into cases
- Human-confirmed operational risk prioritisation
- Rule-based screening during AI provider outages

### Response coordination

- Staff and administrator dashboards
- Response officer directory
- Case assignment and acknowledgement
- Investigation and resolution tracking
- Independent resolution verification
- Timestamped accountability trail

## How it works

Citizen report
  -> Structured assessment
  -> Related incident detection
  -> Human risk prioritisation
  -> Response assignment
  -> Investigation
  -> Independent resolution verification

AI assists decision-making. Authorised humans retain
responsibility for operational decisions.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Mapping | MapLibre GL, OpenStreetMap |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Photo storage | Supabase private Storage |
| Backend | Supabase Edge Functions |
| AI | Gemini, OpenRouter |
| Hosting | Vercel |

## Security and responsible AI

- Authentication and role-based access controls
- Database Row Level Security
- Private photographic evidence
- Short-lived signed image URLs
- Server-side AI input validation and quotas
- Explicit uncertainty and human verification
- Transparent rule-based fallback

The system does not predict structural collapse or certify
infrastructure safety.

## Hackathon sprint

December 14–16, 2026

PulseCity existed as a basic civic reporting MVP before
the hackathon. The sprint introduced civic intelligence,
incident correlation, risk triage, response coordination,
security improvements and resilient assessment workflows.

See:

- [Hackathon contributions](docs/HACKATHON.md)
- [Release documentation](docs/RELEASE.md)
- [Commit history transparency](docs/COMMIT_MAP.txt)

## Engineering validation

- 11 incident correlation unit tests passed
- ESLint passed
- Production build passed
- Production dependency audit reported zero vulnerabilities
- AI assessment persistence demonstrated
- Three related reports consolidated into one case
- Synthetic response lifecycle demonstrated
- Secure photo upload and retrieval demonstrated
- Unrelated citizen report and photo access denied
- Automated provider failure fallback demonstrated

## Local development

git clone https://github.com/akintolaadeyi-gif/PulseCity-AI.git

cd PulseCity-AI

npm ci

Create a local environment file using .env.example.

Required frontend configuration:

    VITE_SUPABASE_URL=your_project_url
    VITE_SUPABASE_ANON_KEY=your_publishable_key

Configure Supabase database migrations, authentication,
storage policies and Edge Functions.

AI provider credentials belong in server-side secrets,
never in frontend environment variables or Git history.

    npm run dev
    npm run lint
    npm run build

## Current limitations

PulseCity is a functional hackathon prototype.

Gemini free-tier usage is restricted to a controlled
synthetic demonstration. General AI and visual assessment
depend on external provider availability.

The rule-based fallback does not analyse images or
determine hazard severity.

Demonstration incidents and response teams are synthetic.
No actual government partnership or infrastructure
repair is claimed.

Additional security, accessibility and performance
validation is required before public production rollout.

## Team

Team PulseCity

Akinola Adeyi

Built for safer, more responsive communities.
