# Research: Phase 1 - Site Architecture & Core Workflows

## Gap Analysis
Comparing the requested 12 pages with existing files:

| Page | Status | Action Needed |
|------|--------|---------------|
| Role-Selection Popup | Partially Implemented | Refine visual style and logic in `index.html`. |
| Admin Dashboard | Exists (`admin_sellers.html`) | Update to include suspension logic controls. |
| Sign Up / Sign In | Exists (`signin.html`, `signup.html`) | Ensure consistent styling and role handling. |
| Homepage | Exists (`index.html`) | Add city highlights and personalization. |
| Search Results | Exists (`search_results.html`) | Add "Verified" badges and filter improvements. |
| Property Detail | Exists (`flat_details.html`) | Implement "Hidden Contact" logic. |
| Post Property | Exists (Part of `seller_dashboard.html` or separate) | Verify multi-step form and legal doc upload. |
| Seller Dashboard | Exists (`seller_dashboard.html`) | Ensure Live/Pending/Rejected status tracking. |
| Admin Lead Manager | **MISSING** | Create `admin_lead_manager.html`. |
| Services Hub | Exists (`services.html`) | Update with Legal/Loans/Valuation content. |
| City Landing Pages | **MISSING** | Create template and specific pages (Ranchi, etc). |
| About & Contact | Partially Missing | Create `about.html` and `contact.html`. |

## Technical Considerations
1. **Visibility Logic**: Need to update `Flat` model in `index.js` to include `visible` field and `seller_suspended` state.
2. **Suspension Cascade**: Need a background process or hook to update property visibility when a seller's status changes.
3. **Buyer Form**: Ensure the data from the index popup is correctly saved to the `BuyerInquiry` collection.

## Proposed Waves
- **Wave 1**: Core Logic & Database (Schema updates + Visibility logic).
- **Wave 2**: Admin Enhancements (Suspension toggles + Lead Manager).
- **Wave 3**: Page Completion (Missing HTML pages + SEO Landing pages).
