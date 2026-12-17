# 🚀 Kartik Sharma — Developer Portfolio & YouTube Tutorial Platform

A production-ready, full-stack Developer Portfolio, YouTube Educational Platform, and Admin Content Management Dashboard built with **Next.js 14/16 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase (PostgreSQL, Auth, Storage, and Row Level Security)**.

---

## 🌟 Key Features

### 💻 Public Website
- **Home Page**: Hero section with profile photo, dynamic tagline, real-time statistics (YouTube subscribers, views), core tech stack badges, latest tutorials, topic explorer, featured projects, and newsletter subscription.
- **Tutorials Library (`/tutorials`)**: Interactive search bar with debounce, category tabs, difficulty filter, latest/in-depth sorting, and suggested search tags (`AdMob`, `Banner Ads`, `Firebase`, `Flutter`, `Kotlin`).
- **Individual Tutorial Detail Page (`/tutorials/[slug]`)**:
  - SEO-friendly URL slug.
  - Responsive 16:9 YouTube video player with poster fallback and direct YouTube shortcut.
  - Sticky Table of Contents (desktop) & collapsible contents drawer (mobile) with active scroll spy.
  - Full step-by-step markdown documentation.
  - Syntax-highlighted code blocks with language badges, line numbers, and 1-click **Copy Code** button.
  - Standalone Code Snippets section with explanations.
  - Downloadable resources (starter ZIP files, GitHub links).
  - Helpfulness feedback voting (*"Was this tutorial helpful? Yes / No"*).
  - Moderated community comments section with anti-bot honeypot protection.
  - Dynamic Open Graph metadata and `TechArticle` JSON-LD structured data.
- **Projects Portfolio (`/projects` & `/projects/[slug]`)**: Case study portfolio showcasing mobile apps and open source systems with screenshots, tech badges, live demo, and GitHub links.
- **About Page (`/about`)**: Developer bio, technical skills matrix, professional career timeline, and social links.
- **Contact Page (`/contact`)**: Validated contact form with anti-bot honeypot, response guarantee, direct contact info, and persistence in Supabase `contact_messages`.
- **Search System (`/api/search`)**: Real Supabase search across tutorial titles, descriptions, and content.
- **Dynamic SEO**: `sitemap.xml` and `robots.txt` automatically generated from database records.

---

### 🛡️ Protected Admin Dashboard (`/admin`)
- **Supabase Authentication**: Secured via Supabase Auth with server & database level verification against `admin_users` table.
- **Dashboard Overview (`/admin`)**: Authentic, non-fabricated metrics (Total Tutorials, Published vs Draft counts, Projects count, Unread Inquiries, Pending Comments, Verified Subscribers).
- **Tutorial Management (`/admin/tutorials`)**: Full CRUD table, instant Publish/Unpublish toggle, preview links, and permanent delete with confirmation.
- **Tutorial Creator & Editor (`/admin/tutorials/new` & `/admin/tutorials/[id]/edit`)**:
  - Title & auto-generating SEO slug with collision detection.
  - Live Preview tab (switch between Markdown editor and rendered preview).
  - YouTube URL input with auto-extraction of Video ID and high-res thumbnail.
  - Category and difficulty selector (Beginner, Intermediate, Advanced, All Levels).
  - Code Snippets builder (Language, Title, Code, Explanation).
  - Downloadable Resources builder (ZIP, GitHub, PDF, Link).
  - Prerequisites and reading time estimator.
- **Projects Manager (`/admin/projects`)**: Full project CRUD with live demo and GitHub repository links.
- **Categories & Tags (`/admin/categories`)**: Manage programming categories and tag pills.
- **Comment Moderation (`/admin/comments`)**: Review queue to approve, reject, or delete visitor comments.
- **Contact Messages (`/admin/messages`)**: View incoming inquiries, mark read/unread, and reply via mailto.
- **Subscribers (`/admin/subscribers`)**: Audience viewer with 1-click CSV export for email tools.
- **Settings & Profile (`/admin/settings`)**: Update developer display name, bio, avatar, skills, social profiles, and homepage announcement banner.

### . Run Database Migrations in Supabase
1. Open your **Supabase Dashboard** (`https://supabase.com/dashboard/ect`).
2. Go to the **SQL Editor** on the left menu.
3. Open `supabase/schema.sql`, copy all contents, paste into the SQL Editor, and click **Run**.
4. Open `supabase/seed.sql`, paste into the SQL Editor, and click **Run**.


### . Install Dependencies & Start Dev Server
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🚀 Production Deployment to Vercel

1. Push your code to your GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "feat: complete developer portfolio and youtube tutorial platform"
   git remote add origin https://github.com/your-username/kartik-portfolio-platform.git
   git push -u origin main
   ```

---

## 🔒 Security & Row Level Security (RLS)

- **RLS is strictly enforced on every table**:
  - Public visitors can only query published tutorials, published projects, and approved comments.
  - Public visitors can insert contact messages, comments (marked `pending`), feedback votes, and newsletter subscriptions.
  - Private administrative records (unread contact messages, subscribers list, drafts, moderation queues) are strictly inaccessible to unauthenticated visitors.
  - Administrative mutations (`INSERT`, `UPDATE`, `DELETE`) require verification via the `public.is_admin()` database security definer function.
- **Never expose service role secrets**: The application only uses the publishable client key on the frontend.

---
