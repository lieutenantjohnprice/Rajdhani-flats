# Project Specification: Rajdhani Flat

> Status: FINALIZED
> Last Updated: 2026-05-13

## 🎯 Project Vision
Rajdhani Flat is a specialized real estate platform for East India, focusing on transparency, verified listings, and a streamlined connection between buyers, sellers, and administrators.

## 👥 User Roles & Segmentation
1. **Buyers**: Looking for verified properties. Must fill a lightweight onboarding form (Name, Phone, Address, Location of Interest).
2. **Sellers**: Property owners/agents. Must create an account and have their listings vetted by Admin.
3. **Admin**: Oversees the entire platform, manages verification queues, and vets leads before releasing seller contact info.

## 🏗️ Site Architecture (12 Key Pages)
1.  **Role Selection Popup**: Initial gateway for new visitors.
2.  **Homepage**: Discovery hub with city highlights and personalized content.
3.  **Search Results**: Filtered grid with "Verified" status indicators.
4.  **Property Detail**: Detailed view with hidden contact details (Lead Generation).
5.  **Post Property**: Multi-step form for sellers to upload details and legal docs.
6.  **Seller Dashboard**: Management portal for Live/Pending/Rejected listings.
7.  **Admin Dashboard**: Verification queue and seller management interface.
8.  **Admin Lead Manager**: Interface for vetting leads and matching buyers to sellers.
9.  **Sign Up / Sign In**: Secure authentication for sellers and admins.
10. **Services Hub**: Access to legal help, loans, and valuation services.
11. **City Landing Pages**: SEO-optimized pages for Ranchi, Hazaribag, Dhanbad, Patna, Kolkata, and Bhubaneswar.
12. **About & Contact**: Transparency information and brand contact details.

## 🔄 Core Functional Workflows
### 1. User Onboarding (Role Gateway)
- **Buyer Path**: Direct access to search after filling a short identity form.
- **Seller Path**: Forced authentication before listing property.

### 2. Lead Acquisition & Vetting
- Buyer requests property details → Admin receives lead (Buyer Info + Property Ref) → Admin vets and decides whether to release contact info.

### 3. Inventory Control & Suspension
- **Audit**: Every listing must be audited by Admin before publication.
- **Suspension Logic**:
    - Seller Suspended → All properties hidden by default.
    - Admin Exception → Admin can manually toggle specific verified properties to remain live during seller suspension.
    - Reactivation → All previously verified properties go live automatically.

## 🛠️ Technical Requirements
- **Database Schema**:
    - Properties need a `visible: Boolean` field.
    - Users need `status` (Active/Suspended/Blocked) and `showPropertiesDuringSuspension` override.
- **Frontend**: Multi-page HTML/JS with Tailwind CSS.
- **Backend**: Node.js/Express with MongoDB.
