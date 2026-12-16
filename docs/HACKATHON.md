# PulseCity AI — Hackathon Sprint

## Team
Team PulseCity

## Event
Calabar Build with AI Hackathon 2026

## Sprint
December 14–16, 2026

## Pre-existing baseline

PulseCity previously supported basic civic issue reporting,
map visualisation, voting and staff management.

The original pre-hackathon baseline was commit c951cbd.

## Hackathon contributions

- Secure AI-assisted civic report assessment
- Structured AI recommendations and evidence assessment
- Server-side AI assessment persistence
- Assessment failure recovery
- Geospatial and cross-category incident correlation
- Consolidated civic case management
- Human-confirmed operational risk prioritisation
- Response officer directory and case routing
- Officer acknowledgement and investigation tracking
- Independent resolution verification
- Timestamped response audit trail
- Database access controls and role isolation
- Calabar and Ogoja map localisation
- City-specific report filtering and analytics
- Engineering quality assurance documentation

## Verified engineering results

- 11 incident correlation unit tests passed
- ESLint passed
- Production build passed
- npm production dependency audit: zero vulnerabilities reported
- Complete synthetic civic case lifecycle demonstrated
- Three related reports linked to one consolidated case
- AI assessment persistence confirmed
- Response routing and audit history verified

## Responsible AI

AI assessments are unverified decision-support recommendations.
Human confirmation is required for operational prioritisation.

Demonstration reports and response exercises are synthetic.
No actual government partnership, field investigation or
infrastructure repair is claimed.

## Known limitations

- AI provider availability and rate limits
- Image-based assessment requires further acceptance testing
- Additional permission regression testing is required
- Response delivery is demonstrated through an in-app inbox
- Production bundle requires further optimisation

## Git history transparency

Historical Google API credentials were removed using git-filter-repo.
This changed commit identifiers while preserving the development
sequence and separating pre-existing work from sprint contributions.

See COMMIT_MAP.txt for original and rewritten commit identifiers.
