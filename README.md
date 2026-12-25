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
