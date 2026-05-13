---
phase: 1
plan: 1
wave: 1
---

# Plan 1.1: Core Logic & Schema Updates

## Objective
Update the backend data model and route logic to support the new inventory control (visibility/suspension) system.

## Context
- .gsd/SPEC.md
- .gsd/ARCHITECTURE.md
- index.js (Main backend file)

## Tasks

<task type="auto">
  <name>Update Flat & User Schema</name>
  <files>index.js</files>
  <action>
    Modify the `FlatSchema` and `UserSchema` in `index.js`:
    - Add `visible: { type: Boolean, default: true }` to `FlatSchema`.
    - Add `manualVisibilityOverride: { type: Boolean, default: false }` to `FlatSchema` (to allow Admin to keep a property live during suspension).
    - Add `status: { type: String, enum: ['Active', 'Suspended', 'Blocked'], default: 'Active' }` to `UserSchema`.
  </action>
  <verify>Check index.js content for new schema fields.</verify>
  <done>Schema definitions include visible, manualVisibilityOverride, and status fields.</done>
</task>

<task type="auto">
  <name>Implement Suspension Logic Middleware/Logic</name>
  <files>index.js</files>
  <action>
    Update the GET `/api/flats` route and other property fetching logic:
    - Modify the query to exclude properties where `visible` is false.
    - Implement logic to set `visible: false` on all of a seller's properties when their status changes to 'Suspended', UNLESS `manualVisibilityOverride` is true.
    - Ensure properties are re-enabled when status returns to 'Active'.
  </action>
  <verify>Run a test script to check if suspended seller's flats are hidden in API response.</verify>
  <done>API correctly filters properties based on seller status and overrides.</done>
</task>

## Success Criteria
- [ ] Database models updated with visibility and status fields.
- [ ] API routes respect the suspension and visibility rules.
