# PulseCity AI — Hackathon Release

## Project

PulseCity is a civic intelligence and incident response
prototype for Cross River State, Nigeria.

## Hackathon sprint contributions

- Authentication and role-based access hardening
- Password recovery
- AI-assisted citizen report assessment
- Explainable geographic incident correlation
- Human-led risk prioritisation
- Response routing and accountability
- Independent resolution verification
- Cross River State locality coverage
- Citizen and staff interface improvements
- Private photo storage and signed image retrieval
- Rule-based fallback during AI provider outages

## Architecture

React, Vite, MapLibre GL, OpenStreetMap, Supabase
PostgreSQL, Auth, Storage, Row Level Security and
Edge Functions.

AI providers: Gemini and OpenRouter.

## Validation completed

- ESLint passed
- Production build passed
- Production dependency audit: zero known vulnerabilities
- Citizen report creation verified
- AI assessment persistence verified
- Incident correlation demonstrated
- Response coordination lifecycle demonstrated
- Password recovery verified
- Photo upload and storage linkage verified
- Automated assessment fallback verified

## Known limitations

- Gemini free-tier access is restricted to a controlled
  synthetic demonstration.
- General AI and visual assessment depend on provider
  availability.
- Rule-based screening does not analyse images or
  establish hazard severity.
- Human verification is required.
- Demonstration response teams and incidents are synthetic.
- No government response integration is claimed.
- Selected synthetic reports are explicitly shared for
  demonstration purposes.
- Signed photo URLs are short-lived.
- Additional security, performance and accessibility
  testing is required before public production rollout.

## Live application

https://pulse-city-ai.vercel.app/

## Source repository

https://github.com/akintolaadeyi-gif/PulseCity-AI
