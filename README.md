# Macvel Enterprise Multi-Tenant Platform
### Full Stack: Angular 22 Frontend + PHP 8.5 & Laravel 13 REST Backend

A production-grade, multi-tenant portal architecture with separate portals for **Super Admin** (platform management, tenant registration, app mapping, QR codes, batch scratch code generation) and **Company Admin** (workspace overview, KPI cards, application launch links, Content Editable toggles, user management).

---

## Architecture Overview

```
App_Builders/
├── backend/                       # PHP & Laravel 13 REST API
│   ├── app/
│   │   ├── Http/Controllers/Api/  # Auth, Company, Mapping, TenantAdmin, Profile
│   │   └── Models/                # Company, AppMapping, TenantUser, PlatformProfile
│   ├── database/                  # Migrations (MySQL)
│   ├── routes/api.php             # REST endpoints
│   ├── php.ini                    # Custom PHP INI
│   └── artisan                    # Laravel CLI
├── frontend/                      # Modern Angular 22 Single Page App
│   ├── src/app/
│   │   ├── core/                  # ApiService, AuthGuard
│   │   ├── superadmin/            # Login, Tenants, Property Mapping, Profile
│   │   ├── admin/                 # Dashboard, User Details, App Purchase, Profile
│   │   ├── home/                  # Unified Platform Portal Switcher
│   │   ├── app.routes.ts          # Angular Router configuration
│   │   └── app.config.ts          # Angular standalone application config
│   └── dist/                      # Production compiled assets
├── start-all.bat                  # One-click launcher for Windows (cmd)
├── start-all.ps1                  # One-click launcher for Windows (PowerShell)
├── start-backend.bat              # Starts Laravel Backend (Port 8000)
└── start-frontend.bat             # Starts Angular Frontend (Port 4200)
```

---

## Quick Start (எப்படி ரன் செய்வது)

### முறை 1: ஒரே கிளிக்கில் இரண்டு போர்ட்டல்களையும் தொடங்குதல் (Recommended)
`start-all.bat` ஃபைலை டபுள் கிளிக் செய்யவும் (அல்லது PowerShell-ல் `.\start-all.ps1` இயக்கவும்).
- **Backend API**: `http://localhost:8000`
- **Frontend App**: `http://localhost:4200`

### முறை 2: தனித்தனியாக இயக்குதல்

#### 0. Database (MySQL) — முதல் முறை மட்டும்
All data is stored in **MySQL** (no SQLite, no JSON files).
1. MySQL-ல் `app_builders` என்ற database உருவாக்கவும்: `CREATE DATABASE app_builders;`
2. `backend/.env`-ல்:
   ```
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=app_builders
   DB_USERNAME=root
   DB_PASSWORD=your_mysql_password
   ```
3. Tables உருவாக்க: `cd backend` → `composer install` → `php artisan migrate`

#### 1. Backend (PHP & Laravel) தொடங்குதல்:
```powershell
cd backend
php artisan serve --port=8000
```
Backend API தயார்: `http://localhost:8000/api`

#### 2. Frontend (Angular) தொடங்குதல்:
```powershell
cd frontend
npm start
```
Browser-ல் திறக்கவும்: `http://localhost:4200`

---

## Portals & Features (அம்சங்கள்)

### 1. Super Admin Portal (`http://localhost:4200/superadmin/login`)
- **Login Gate**:
  - Email: `superadmin@nexora.app`
  - Password: `admin123`
- **Tenants Directory**:
  - ஆரம்பத்தில் எந்த டம்மி நிறுவனமும் இல்லாமல் முழுமையாக காலியாக இருக்கும் (**Clean Slate**).
  - `+ Add company` கிளிக் செய்ததும் ஃபார்ம் திறக்கும்.
  - ஃபார்மில் Company Name, Domain, Email, Contact Number, Location, Assigned Apps, Admin ஆகிய அனைத்து இன்புட்களும் ஆரம்பத்தில் **முழுமையாக காலியாக (Blank)** இருக்கும் (ஆட்டோ-ஃபில் ஆகாது).
  - `Save company details` கொடுத்ததும் உடனடியாக சேவ் ஆகி, ஃபார்ம் மூடப்பட்டு, லிஸ்ட்டிலும் கவுண்டரிலும் அப்டேட் ஆகும்.
- **Property & Application Mapping**:
  - Mapping Details பகுதி ஆரம்பத்தில் **முழுமையாக மறைக்கப்பட்டிருக்கும்** (`Hidden`).
  - `+ Add mapping` அல்லது டேபிளில் உள்ள `Edit ->` பட்டனை கிளிக் செய்தவுடன் மட்டுமே Mapping Details பகுதி திறக்கும்.
  - **Live Button Preview**: `Open Application ↗`
  - **Dynamic QR Code**: Scannable QR குறியீடு லைவ் ஆக உருவாக்கப்படும் (SVG டவுன்லோட் வசதியுடன்).
  - **Batch Scratch Code Generator**: நீங்கள் குறிப்பிடும் எண்ணிற்கு ஏற்ப (`count` input) ஒரே கிளிக்கில் (`⚡ Generate Codes`) தனித்துவமான ஸ்கிராட்ச் குறியீடுகளை உருவாக்கும்; Copy All மற்றும் CSV ஏற்றுமதி வசதி உள்ளது.

### 2. Company Admin Portal (`http://localhost:4200/admin/dashboard`)
- **Workspace Switcher**: பல நிறுவனங்கள் இருக்கும்போது தேவையான நிறுவனத்தை சுலபமாக மாற்றிக் கொள்ளலாம்.
- **Dashboard**:
  - KPI கார்டுகள்: Purchased apps (03), Total users (248), Active users (216).
  - Application Overview (3 கார்டுகள்):
    1. **01 Eluthukkal app** &rarr; `https://eluthukkal.macvelsoftware.com` (Published)
    2. **02 Alphabets app** &rarr; `https://alphabets.macvelsoftware.com` (Published)
    3. **03 3d image** &rarr; unmapped (Pending)
  - ஒவ்வொரு ஆப்பிற்கும் **Content Editable** Toggle Switch.
  - `Open Application` மற்றும் `Admin Page` பட்டன்கள்.
- **User Details**:
  - பயனாளர் மேலாண்மை, தேடுதல் (`Search`), அந்தஸ்து வடிகட்டி (`Active`, `Invited`), மற்றும் புதிய பயனாளர் சேர்க்கை (`+ Add user`).
- **Profile**:
  - Display Name, Email, Password மாற்றம், Reset Link வசதிகள்.

---

## Production Build

Angular Frontend-ஐ Build செய்ய:
```powershell
cd frontend
npm run build
```
Build ஃபைல்கள் `frontend/dist/frontend/browser` டைரக்டரியில் சேமிக்கப்படும்.
