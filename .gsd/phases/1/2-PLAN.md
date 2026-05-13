---
phase: 1
plan: 2
wave: 1
---

# Plan 1.2: Admin Suspension Toggles

## Objective
Implement the UI controls in the Admin panel to manage seller suspension and property-level visibility overrides.

## Context
- .gsd/SPEC.md
- admin_sellers.html (Seller management)
- settings-v2-internal.html (Internal audit/settings)
- index.js (API endpoints)

## Tasks

<task type="auto">
  <name>Seller Suspension UI & API</name>
  <files>admin_sellers.html, index.js</files>
  <action>
    - Add a "Suspend/Reactivate" button to the seller cards in `admin_sellers.html`.
    - Create/Update API endpoint `/api/admin/users/:id/status` in `index.js` to handle status changes.
    - Ensure the status change triggers the visibility update on the seller's flats.
  </action>
  <verify>Toggle a seller status and check DB for property visibility changes.</verify>
  <done>Admin can suspend/reactivate sellers, and properties respond accordingly.</done>
</task>

<task type="auto">
  <name>Property Visibility Override UI</name>
  <files>settings-v2-internal.html, index.js</files>
  <action>
    - In the property audit/details view in `settings-v2-internal.html`, add a toggle for "Keep Live During Suspension".
    - Update the property update API endpoint to handle the `manualVisibilityOverride` field.
  </action>
  <verify>Set override on a property, suspend seller, and verify property remains visible.</verify>
  <done>Admin can manually override visibility for specific verified properties.</done>
</task>

## Success Criteria
- [ ] Admin can suspend sellers from the dashboard.
- [ ] Admin can override visibility for individual properties.
