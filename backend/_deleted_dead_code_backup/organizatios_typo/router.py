# app/modules/organizations/router.py

# Organizations
POST    /api/v1/organizations               # Create org (with all fields)
GET     /api/v1/organizations               # List orgs (with pagination, filters)
GET     /api/v1/organizations/{id}          # Get org details with counts
PUT     /api/v1/organizations/{id}          # Update org
DELETE  /api/v1/organizations/{id}          # Soft delete
GET     /api/v1/organizations/{id}/summary  # AI summary

# Branches
POST    /api/v1/organizations/{org_id}/branches
GET     /api/v1/organizations/{org_id}/branches
GET     /api/v1/branches/{id}
PUT     /api/v1/branches/{id}
DELETE  /api/v1/branches/{id}

# Departments
POST    /api/v1/organizations/{org_id}/departments
GET     /api/v1/organizations/{org_id}/departments
GET     /api/v1/departments/{id}/users
PUT     /api/v1/departments/{id}/manager
DELETE  /api/v1/departments/{id}

# Users
POST    /api/v1/organizations/{org_id}/users
GET     /api/v1/organizations/{org_id}/users (with filters)
POST    /api/v1/users/bulk-import
GET     /api/v1/users/{id}
PUT     /api/v1/users/{id}
DELETE  /api/v1/users/{id}
GET     /api/v1/users/filters/options  # Get available filter values

# Advanced Search
GET     /api/v1/search?q=&type=organization|department|user|branch
POST    /api/v1/search/advanced

# Import
POST    /api/v1/import/upload
GET     /api/v1/import/jobs
GET     /api/v1/import/jobs/{id}/status
GET     /api/v1/import/templates/{type}

# AI Insights
GET     /api/v1/ai/organizations/{id}/insights
GET     /api/v1/ai/dashboard/summary
GET     /api/v1/ai/suggestions/cleanup
