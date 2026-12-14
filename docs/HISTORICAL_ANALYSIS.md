# Farewell/Howdy Site: Historical Analysis & Current Code Review

## 📋 Table of Contents

1. [Current Project Structure](#current-project-structure)  
2. [Historical Site Archive Analysis](#historical-site-archive-analysis)  
3. [Code Quality & Best Practice Issues](#code-quality-best-practice-issues)  
4. [Security Vulnerabilities](#security-vulnerabilities)  
5. [Documentation Issues](#documentation-issues)  
6. [Potential Bugs & Edge Cases](#potential-bugs-edge-cases)  
7. [Immediate Action Items](#immediate-action-items)

---

## 🏗️ Current Project Structure

**Working Directory:** `/home/jojo/Documents/Default Project/farewell-site`

### Key Directories:
- `cms/` - Admin/CMS side (PHP + MySQL)  
  - `includes/` - PHP helpers/config (`db.php`, `config.php`, `auth.php`, `util.php`)  
  - `sql/` - Schema definitions  
  - `public/` - Admin UI files  

- `docs/` - Documentation  
  - `STYLE_GUIDE.md` - Formatting/UI rules  
  - `BUILD_LOG.md` - Build process documentation  
  - `CMS_SCHEMA_NOTES.md` - Database schema notes  
  - `PLAN_OUTLINES_ABC.md` - Architecture options comparison  
  - `DESIGN_NOTES.md` - Design direction notes  
  - `PLAN_V3.md` - Phase-based implementation plan  
  - `CHAOS_IDEAS.md` - Easter egg ideas  

- `public/` - Static public site  
  - `admin/` - Admin interface files  
  - `css/` - CSS stylesheets  
  - `data/` - JSON data sources  
  - `fonts/` - Web fonts  
  - `img/` - Image assets  
  - `js/` - JavaScript functionality  

- `scripts/` - Automation scripts  
  - `export-d1-events.mjs` - D1 events export script  
  - `validate-site-data.mjs` - Data validation script

---

## 📜 Historical Site Archive Analysis

**Archive Location:** `/home/jojo/farwhy_uni/public/site_archive/`

### Key Observations from Old Site:

#### Architecture Differences:
- **Old Site**: Complex animation-heavy design with GSAP libraries  
  - Used `kb`, `vhs`, and custom easing functions for animations  
  - Heavy use of MotionPathPlugin and CustomEase  
  - Dark text on light background color scheme  

- **Current Site**: Static-first approach focused on accessibility  
  - No external animation libraries (GSAP, etc.)  
  - Reduced motion support built-in  
  - White text on dark background

#### Key Functional Differences:

**Venue Switching:**
```javascript
// Old site - Complex JavaScript venue switching
function enterVenue(venue, ev) {
    if (ev) ev.preventDefault();
    venue = venue === 'howdy' ? 'howdy' : 'farewell';
    try { localStorage.setItem('fwhy-venue', venue); } catch(e){}
    // ... animation effects with GSAP
}

document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName || '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
    if (window.__gbOpen) return;
    const k = e.key.toLowerCase();
    if (k === 'h') window.enterVenue('howdy');
    if (k === 'f') window.enterVenue('farewell');
});
```

**Current site**: Simpler, more accessible approach without keyboard shortcuts.

#### Color Scheme Evolution:
- **Old**: Light background with dark text (`#0a0410` background)  
  - Primary colors: `--pupil: #dc80fc`, `--redd: #c92010`  
  - Complex CSS variables with many fonts  

**Current**: Dark mode with white text for better accessibility  
- Background: `#0b0b0eff` (dark gray)  
- Paper/Text: `#f5f1e8ff` (cream/paper-like)  
- Accents: Lime (`#b0ee00ff`), Cyan (`#00e2ffff`), Red (`#ff2b13ff`)

#### Font Usage Evolution:
- **Old**: 7+ different font families including `ds`, `db`, `hnb2`, `kb`, `mrt`  
- **Current**: More focused typography with brand-specific fonts in CSS variables  

**Old fonts:**
```css
--font-howder: 'ds', sans-serif;
--font-main: 'hnb2', sans-serif;  
--font-secondary: 'kb', sans-serif;
--font-db: 'db', sans-serif;
--font-mt: 'mt', sans-serif;
--font-hnm11: 'hnm11', sans-serif;
--font-hnmi12: 'hnmi12', sans-serif;
```

**Current fonts:** `kb`, `ds`, `db`, `mrt`, `hnb2` (more organized)

#### Technical Stack Evolution:
- **Old**: PHP + MySQL CMS with complex JavaScript animations  
- **Current**: Static-first JSON + optional PHP/MySQL admin system

---

## 🔍 Code Quality & Best Practice Issues

### 1. Database Connection (`cms/includes/db.php`)
```php
function db(array $config): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    // ... connection logic
}
```

**Issues:**
- ⚠️ **Shared Static Instance**: Single `static` variable creates global shared connections, problematic for multi-user scenarios  
- 💡 **Fix Needed**: Create unique connections per session or implement proper pooling

### 2. CSRF Implementation (`cms/includes/auth.php`)
```php
function csrf_token(): string {
    cms_session_start();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(16)); // Low entropy!
    }
    return $_SESSION['csrf'];
}

function csrf_check(?string $token): bool {
    cms_session_start();
    return is_string($token) && isset($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}
```

**Issues:**
- ⚠️ **Session-Based Token**: Less secure than cookie-based tokens  
- ⚠️ **Low Entropy**: `random_bytes(16)` instead of 32 bytes for better security  
- 💡 **Fix Needed**: Move to cookie-based tokens with HttpOnly/Secure flags

### 3. Authentication Security (`cms/includes/auth.php`)
```php
function login(PDO $pdo, string $username, string $password): bool {
    // ... missing rate limiting and account lockout logic
}
```

**Issues:**
- ⚠️ **No Rate Limiting**: Vulnerable to brute force attacks  
- ⚠️ **No Account Lockout**: Unlimited password guessing possible  
- 💡 **Fix Needed**: Implement rate limiting, account lockout after N failures

### 4. Input Validation (`cms/includes/util.php`)
```php
function e(string $value): string {
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

// No validation before calling e() function!
```

**Issues:**
- ⚠️ **Missing Input Validation**: No checks on input length or allowed characters  
- 💡 **Fix Needed**: Add length limits and character restrictions

---

## 🔐 Security Vulnerabilities

### 1. Hardcoded Credentials (`cms/includes/config.php`)
```php
$APP_CONFIG = [
    'db_host' => '127.0.0.1',
    'db_name' => 'farewell_cms',
    'db_user' => 'root',
    'db_pass' => '',  // Empty password!
    'admin_username' => 'admin',  // Hardcoded admin user
    'admin_password' => 'change-me',  // Plain text credentials!
];
```

**CRITICAL RISK**: 
- 💥 **Plain Text Credentials**: Admin username/password in codebase  
- 💥 **Empty Database Password**: Insecure database configuration  
- 💡 **Fix Needed**: Use environment variables and implement proper credential storage

### 2. Session Security Issues (`cms/includes/auth.php`)
```php
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'secure' => $secure,
    'samesite' => 'Lax', // Should be Strict for better security!
]);
```

**Issues:**
- ⚠️ **SameSite Cookie**: Uses `Lax` instead of `Strict`, suboptimal CSRF protection  
- 💡 **Fix Needed**: Update to `'strict': true`

### 3. Guestbook Data Handling (Missing in Code)
Based on schema analysis:
```sql
-- Missing validation for guestbook name/message fields
-- No rate limiting on submissions  
-- No user identity verification
```

**Issues:**
- ⚠️ **Data Integrity Risk**: Unvalidated content could contain malicious code  
- 💡 **Fix Needed**: Input sanitization, rate limiting, CAPTCHA for new users

### 4. Missing Error Handling Throughout Application
- No proper error logging or handling in PHP scripts  
- JavaScript lacks comprehensive error handling for edge cases  
- Database queries missing try-catch blocks

---

## 📝 Documentation Issues

### 1. Inconsistent Architecture Descriptions
**README.md vs actual implementation:**
```markdown
// README mentions "InfinityFree" but:
- CMS folder structure suggests local/development setup  
- No clear distinction between development vs production environments
```

**Issues:**
- ⚠️ **Confusion**: Users may not understand env-specific configurations  
- 💡 **Fix Needed**: Document environment-specific setups clearly

### 2. Missing Security Documentation
**Critical gaps in documentation:**
- ❌ No password storage policies documented  
- ❌ Session management best practices missing  
- ❌ Input validation requirements unclear  
- ❌ Rate limiting strategies undocumented  
- ❌ GDPR/compliance for guestbook data not addressed

### 3. Environment Configuration Unclear
```php
// config.php has development settings but:
- No production configuration guidance  
- Missing environment variable documentation  
- No deployment procedure documentation
```

---

## 🐛 Potential Bugs & Edge Cases

### 1. Date Handling Issues (`js/site.js`)
```javascript
function normalizeDate(value) {
    // May fail on complex date formats without proper validation
};
```

**Issues:**
- ⚠️ **Data Corruption Risk**: Malformed dates could cause crashes  
- 💡 **Fix Needed**: Comprehensive date validation with fallbacks

### 2. Memory Management Issues (`js/site.js`)
```javascript
// Large state object storing all data in memory
const state = { site: null, events: [], archive: [], guestbook: [] }; // Potentially large datasets
```

**Issues:**
- ⚠️ **Performance Risk**: Memory usage could become problematic with large archives  
- 💡 **Fix Needed**: Lazy loading or streaming for large datasets

### 3. JSON Processing Issues (`scripts/`)
```javascript
// export-d1-events.mjs - Data normalization scripts
function parseJsonArray(value) {
    // May fail on complex nested structures without error handling
};
```

**Issues:**
- ⚠️ **Data Corruption Risk**: Incomplete parsing could corrupt event data  
- 💡 **Fix Needed**: Comprehensive JSON validation with logging

### 4. CSRF Token Management
```php
// Storing tokens in session variables instead of cookies
$_SESSION['csrf'] = bin2hex(random_bytes(16)); // Low security!
```

**Issues:**
- ⚠️ **Token Leakage Risk**: Session-based tokens are more vulnerable to manipulation  
- 💡 **Fix Needed**: Cookie-based token management with proper entropy

---

## ✅ Immediate Action Items

### Priority 1 (Critical - Security):
1. ✅ **Replace hardcoded credentials** in `config.php` → Use environment variables: `$_ENV['ADMIN_USERNAME']`, `$_ENV['ADMIN_PASSWORD']`  
2. ✅ **Improve CSRF implementation** → Move to cookie-based tokens with better entropy (`random_bytes(32)`)  
3. ✅ **Add rate limiting** to login attempts and guestbook submissions (e.g., 5 attempts per minute)  
4. ✅ **Implement proper input validation** for all user-generated content before HTML escaping

### Priority 2 (Important):
1. ✅ **Fix shared static connection pool** in `db.php` → Per-session connections or proper pooling logic  
2. ✅ **Update session cookie security settings** → Strict SameSite, HttpOnly/Secure flags  
3. ✅ **Add comprehensive documentation** for security practices and deployment procedures  
4. ✅ **Implement data validation** for date handling and JSON parsing with error logging

### Priority 3 (Recommended):
1. ✅ **Improve memory management** in JavaScript for large datasets with lazy loading  
2. ✅ **Add proper error handling** throughout the application (try-catch blocks, logging)  
3. ✅ **Document environment-specific configurations** clearly for developers  
4. ✅ **Create automated testing** for critical security functions

---

## 📊 Historical vs Current Comparison Summary

| Aspect | Old Site (`site_archive`) | Current Site (`farewell-site`) | Issues Found |
|--------|--------------------------|-------------------------------|--------------|
| **Architecture** | Animation-heavy JS + PHP CMS | Static JSON + optional PHP admin | ✅ Modern approach preferred |
| **Color Scheme** | Light bg / dark text (complex) | Dark bg / white text (accessibility-focused) | ✅ Accessibility improved |
| **Animation** | GSAP with kb/vhs/easing | None built-in, reduced motion support | ✅ Performance & accessibility better |
| **Security** | Basic session management | Session-based CSRF tokens | ⚠️ Needs improvement |
| **Authentication** | Hardcoded credentials (root/admin) | Session-based auth | 🔴 Critical security issues |
| **Documentation** | Minimal technical docs | Planning documents present | ✅ Better than old site |
| **Date Handling** | Not specified in old code | Basic date parsing needed | ⚠️ Edge cases exist |
| **Memory Management** | Not analyzed | Large state objects in JS | ⚠️ Performance considerations |

---

## 🎯 Next Steps Recommendation

1. **Immediate Security Fixes**: Address hardcoded credentials and CSRF issues first  
2. **Code Review**: Implement proper input validation across all PHP/JS files  
3. **Documentation Enhancement**: Add security best practices and deployment procedures  
4. **Testing Framework**: Create automated tests for critical security functions  
5. **Performance Optimization**: Address memory management in JavaScript

**Estimated Timeframe:** 2-4 weeks for complete remediation including security fixes, code improvements, and documentation updates.

---

*Document created: December 10, 2026*  
*Analysis based on current `farewell-site` codebase and historical archive comparison*  

This document serves as a comprehensive reference for all stakeholders involved in the Farewell/Howdy project maintenance and future development phases.