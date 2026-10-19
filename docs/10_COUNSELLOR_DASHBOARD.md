# Feature: Counsellor Dashboard & Cohort Analytics

## Overview
A privacy-compliant dashboard for campus counsellors showing anonymized wellbeing heatmaps, cohort mental health trends, and consented emergency alerts — with k-anonymity enforcement.

## Privacy Architecture

### k-Anonymity Compliance
- Wellbeing band data is only shown when cohort size >= 5
- Individual student data is never exposed without explicit consent
- All counsellor-visible data is aggregated at group level

### Consent Model
`json
{
  "wellbeing": true,         // General wellbeing analytics
  "behaviour": true,         // Academic behavior patterns
  "counsellorShare": false   // Must be explicitly opted-in
}
`

## Dashboard Metrics

### Cohort Wellbeing Overview
- Total active students count
- Wellbeing band distribution (Green/Amber/Red counts)
- 7-day trend sparkline per band

### Crisis Alert Feed
- Shows only students with counsellorShare: true AND is_crisis: true
- Alert contains: anonymized ID, date, band level, trigger type
- No journal content, no personal identifiers without consent

### Academic Risk Indicators
- Students with Red band AND low roadmap completion
- Correlation between quiz performance and wellbeing band
- Average session engagement metrics

## API Endpoint
`
GET /api/counsellor/cohort
Authorization: Bearer <counsellor_jwt>

Response:
{
  "cohort_total": 52,
  "wellbeing_bands": { "Green": 38, "Amber": 10, "Red": 4 },
  "consented_alerts": [
    { "id": "chk-xxx", "userName": "Student A", "band": "Red", "support_triggered": true }
  ]
}
`

## Role-Based Access Control
Only users with ole: counsellor or ole: admin can access:
- /api/counsellor/cohort endpoint
- Counsellor Dashboard tab in the UI
