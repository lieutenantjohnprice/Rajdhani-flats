---
phase: 1
plan: 3
wave: 2
---

# Plan 1.3: Page Architecture & Landing Pages

## Objective
Complete the 12-page site architecture by creating the missing lead management and SEO-optimized landing pages.

## Context
- .gsd/SPEC.md
- index.html (personalization)
- admin_lead_manager.html (New)
- Ranchi.html, Patna.html, etc. (New)

## Tasks

<task type="auto">
  <name>Create Admin Lead Manager</name>
  <files>admin_lead_manager.html, index.js</files>
  <action>
    - Create `admin_lead_manager.html` with a table showing: Buyer Name, Phone, Property Requested, and a "Release Contact" action.
    - Implement API endpoint `/api/admin/leads` to fetch data from the `Inquiry` and `BuyerInquiry` collections.
  </action>
  <verify>Open admin_lead_manager.html and verify it loads pending leads.</verify>
  <done>Admin can view and manage leads in a dedicated interface.</done>
</task>

<task type="auto">
  <name>SEO City Landing Pages</name>
  <files>Ranchi.html, Patna.html, Kolkata.html, Dhanbad.html, Hazaribag.html, Bhubaneswar.html</files>
  <action>
    - Create a template for city landing pages with local SEO content, property highlights for that city, and city-specific keywords.
    - Generate the 6 requested city pages.
    - Link them from the homepage "City Highlights" section.
  </action>
  <verify>Check meta tags and city-specific content on each new page.</verify>
  <done>6 city landing pages created and integrated with the homepage.</done>
</task>

## Success Criteria
- [ ] Admin Lead Manager page is functional.
- [ ] All 6 city landing pages are live and SEO-optimized.
- [ ] Homepage personalization/city highlights are updated.
