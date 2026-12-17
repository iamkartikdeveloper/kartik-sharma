'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase/client';
import { Project, ProjectVersion, PricingType } from '@/types/database';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { slugify } from '@/lib/utils/slugify';

const ProjectMarkdown = dynamic(
  () => import('@/components/public/ProjectMarkdown').then((mod) => mod.ProjectMarkdown),
  { ssr: false }
);
import {
  FolderGit2,
  Plus,
  Trash2,
  ExternalLink,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  Edit3,
  Copy,
  Eye,
  Search,
  Upload,
  Image as ImageIcon,
  Layers,
  Smartphone,
  Download,
  Zap,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Star,
  FileArchive,
  IndianRupee,
} from 'lucide-react';
import { MOCK_PROJECTS } from '@/lib/mock-data';

type TabType = 'basic' | 'images' | 'versions';

interface VersionFormData {
  id?: string;
  version_name: string;
  version_number: string;
  version_type: 'MOD' | 'Original' | 'Beta' | 'Older' | string;
  file_size: string;
  architecture: 'Universal' | 'ARM64' | 'ARM' | 'x86' | 'Other' | string;
  root_requirement: 'Non-Root' | 'Root' | 'Both' | 'Not Applicable' | string;
  pricing_type: PricingType;
  price: number;
  downloads_enabled: boolean;
  download_url: string;
  file_path: string;
  changelog: string;
  release_date: string;
  is_latest: boolean;
  status: 'published' | 'draft';
  display_order: number;
}

export default function AdminProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [allVersions, setAllVersions] = useState<ProjectVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('basic');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);
  const [uploadingFileIdx, setUploadingFileIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [pricingFilter, setPricingFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title'>('newest');

  // Active Project Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [packageName, setPackageName] = useState('');
  const [publisher, setPublisher] = useState('Kartik Sharma');
  const [category, setCategory] = useState('Android Apps');
  const [platform, setPlatform] = useState('Android');
  const [appSize, setAppSize] = useState('45 MB');
  const [latestVersion, setLatestVersion] = useState('v1.0.0');
  const [releaseDate, setReleaseDate] = useState('');
  const [pricingType, setPricingType] = useState<PricingType>('free');
  const [price, setPrice] = useState<number>(0);
  const [isMod, setIsMod] = useState(false);
  const [downloadsEnabled, setDownloadsEnabled] = useState(true);
  const [modInfo, setModInfo] = useState('');
  const [whatsNew, setWhatsNew] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [content, setContent] = useState('');
  const [descMode, setDescMode] = useState<'write' | 'preview'>('write');
  const [iconUrl, setIconUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [screenshotInput, setScreenshotInput] = useState('');
  const [technologies, setTechnologies] = useState('Android, Kotlin');
  const [githubUrl, setGithubUrl] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [status, setStatus] = useState<'published' | 'draft'>('published');

  // Versions for the current project
  const [versions, setVersions] = useState<VersionFormData[]>([]);
  const [editingVersionIdx, setEditingVersionIdx] = useState<number | null>(null);

  // Hidden file input refs for uploads
  const iconFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);
  const screenshotFileRef = useRef<HTMLInputElement>(null);
  const descTextareaRef = useRef<HTMLTextAreaElement>(null);

  const insertMarkdownSnippet = (before: string, after = '', placeholder = '') => {
    const el = descTextareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prev && !prev.endsWith('\n') ? '\n' : ''}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const selected = content.slice(start, end) || placeholder;
    const nextValue = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(nextValue);
    setDescMode('write');
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  useEffect(() => {
    fetchProjectsAndVersions();
  }, []);

  const triggerRevalidate = (extraPaths: string[] = []) => {
    fetch('/api/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths: ['/', '/projects', ...extraPaths] }),
    }).catch(() => {});
  };

  const fetchProjectsAndVersions = async () => {
    try {
      setLoading(true);
      const [projRes, verRes] = await Promise.all([
        supabase
          .from('projects')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('project_versions')
          .select('*')
          .order('display_order', { ascending: true }),
      ]);

      const { data: projData, error: projErr } = projRes;
      if (projErr || !projData || projData.length === 0) {
        setProjects(MOCK_PROJECTS);
      } else {
        setProjects(projData);
      }

      const { data: verData, error: verErr } = verRes;
      if (!verErr && verData) {
        setAllVersions(verData);
      } else {
        setAllVersions(MOCK_PROJECTS.flatMap((p) => p.versions || []));
      }
    } catch (err) {
      console.error('Fetch projects error:', err);
      setProjects(MOCK_PROJECTS);
    } finally {
      setLoading(false);
    }
  };

  // Upload image helper
  const handleImageUpload = async (file: File, folder: 'icons' | 'banners' | 'screenshots') => {
    setUploadingImage(folder);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', folder);

      const res = await fetch('/api/admin/upload-project-image', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image upload failed');
      return data.url as string;
    } catch (err: any) {
      setErrorMsg(err.message || 'Image upload failed.');
      return null;
    } finally {
      setUploadingImage(null);
    }
  };

  // Upload APK/EXE/ZIP file helper for a specific version
  const handleAppFileUpload = async (file: File, versionIdx: number) => {
    setUploadingFileIdx(versionIdx);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/admin/upload-project-file', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'File upload failed');

      setVersions((prev) =>
        prev.map((v, i) =>
          i === versionIdx
            ? {
                ...v,
                file_path: data.file_path,
                file_size: data.file_size || v.file_size,
              }
            : v
        )
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to upload application file.');
    } finally {
      setUploadingFileIdx(null);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setPackageName('');
    setPublisher('Kartik Sharma');
    setCategory('Android Apps');
    setPlatform('Android');
    setAppSize('45 MB');
    setLatestVersion('v1.0.0');
    setReleaseDate(new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
    setPricingType('free');
    setPrice(0);
    setIsMod(false);
    setDownloadsEnabled(true);
    setModInfo('');
    setWhatsNew('');
    setShortDescription('');
    setContent('');
    setIconUrl('');
    setBannerUrl('');
    setScreenshots([]);
    setScreenshotInput('');
    setTechnologies('Android, Kotlin');
    setGithubUrl('');
    setOriginalUrl('');
    setDemoUrl('');
    setIsFeatured(false);
    setStatus('published');
    setVersions([]);
    setEditingVersionIdx(null);
    setActiveTab('basic');
    setDescMode('write');
    setErrorMsg(null);
  };

  const handleStartEdit = async (proj: Project) => {
    resetForm();
    setEditingId(proj.id);
    setTitle(proj.title);
    setSlug(proj.slug);
    setPackageName(proj.package_name || '');
    setPublisher(proj.publisher || 'Kartik Sharma');
    setCategory(proj.category || 'Android Apps');
    setPlatform(proj.platform || 'Android');
    setAppSize(proj.app_size || '45 MB');
    setLatestVersion(proj.latest_version || 'v1.0.0');
    setReleaseDate(proj.release_date || '');
    setPricingType(proj.pricing_type === 'paid' ? 'paid' : 'free');
    setPrice(Number(proj.price || 0));
    setIsMod(Boolean(proj.is_mod || proj.mod_info));
    setDownloadsEnabled(proj.downloads_enabled !== false);
    setModInfo(proj.mod_info || '');
    setWhatsNew(proj.whats_new || '');
    setShortDescription(proj.short_description || proj.description || '');
    setContent(proj.content || '');
    setIconUrl(proj.icon_url || proj.thumbnail_url || '');
    setBannerUrl(proj.banner_url || proj.thumbnail_url || '');
    setScreenshots(proj.screenshots || (proj.banner_url ? [proj.banner_url] : []));
    setTechnologies((proj.technologies || []).join(', '));
    setGithubUrl(proj.github_url || '');
    setOriginalUrl(proj.original_url || '');
    setDemoUrl(proj.demo_url || '');
    setIsFeatured(Boolean(proj.is_featured));
    setStatus(proj.status === 'draft' ? 'draft' : 'published');

    try {
      const { data: verData } = await supabase
        .from('project_versions')
        .select('*')
        .eq('project_id', proj.id)
        .order('display_order', { ascending: true });

      let fileMap: Record<string, { download_url?: string; file_path?: string }> = {};
      try {
        const { data: fileRows } = await supabase
          .from('project_version_files')
          .select('version_id, download_url, file_path')
          .in(
            'version_id',
            (verData || []).map((v: any) => v.id)
          );
        (fileRows || []).forEach((f: any) => {
          fileMap[f.version_id] = f;
        });
      } catch {}

      const sourceVersions = verData && verData.length > 0 ? verData : proj.versions || [];
      setVersions(
        sourceVersions.map((v: any) => ({
          id: v.id,
          version_name: v.version_name,
          version_number: v.version_number,
          version_type: v.version_type,
          file_size: v.file_size,
          architecture: v.architecture,
          root_requirement: v.root_requirement,
          pricing_type: v.pricing_type === 'paid' ? 'paid' : 'free',
          price: Number(v.price || 0),
          downloads_enabled: v.downloads_enabled !== false,
          download_url: fileMap[v.id]?.download_url || v.download_url || '',
          file_path: fileMap[v.id]?.file_path || v.file_path || '',
          changelog: v.changelog || '',
          release_date: v.release_date || '',
          is_latest: Boolean(v.is_latest),
          status: v.status || 'published',
          display_order: v.display_order || 0,
        }))
      );
    } catch {}

    setEditorOpen(true);
  };

  const handleDuplicateProject = (proj: Project) => {
    handleStartEdit(proj);
    setEditingId(null);
    setTitle(`${proj.title} (Copy)`);
    setSlug(slugify(`${proj.slug}-copy-${Date.now().toString().slice(-4)}`));
    setSuccessMsg(`Cloned "${proj.title}" as a new draft. Review and save below.`);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const handleTogglePublish = async (proj: Project) => {
    const newStatus = proj.status === 'published' ? 'draft' : 'published';
    try {
      const { error } = await supabase
        .from('projects')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', proj.id);

      if (error) throw error;
      setProjects((prev) =>
        prev.map((p) => (p.id === proj.id ? { ...p, status: newStatus } : p))
      );
      triggerRevalidate([`/projects/${proj.slug}`]);
      setSuccessMsg(`Project status changed to ${newStatus}`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      alert(`Update status error: ${err.message}`);
    }
  };

  const handleToggleFeatured = async (proj: Project) => {
    const newFeatured = !proj.is_featured;
    try {
      const { error } = await supabase
        .from('projects')
        .update({ is_featured: newFeatured, updated_at: new Date().toISOString() })
        .eq('id', proj.id);

      if (error) throw error;
      setProjects((prev) =>
        prev.map((p) => (p.id === proj.id ? { ...p, is_featured: newFeatured } : p))
      );
    } catch (err: any) {
      alert(`Update featured error: ${err.message}`);
    }
  };

  const handleDeleteProject = async (id: string, name: string) => {
    if (
      !window.confirm(
        `Are you sure you want to permanently delete project "${name}"?\nAll associated versions will also be removed.`
      )
    ) {
      return;
    }

    try {
      const { error } = await supabase.from('projects').delete().eq('id', id);
      if (error) throw error;

      setProjects((prev) => prev.filter((p) => p.id !== id));
      setAllVersions((prev) => prev.filter((v) => v.project_id !== id));
      triggerRevalidate();
      setSuccessMsg(`Project "${name}" was deleted successfully.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      alert(`Delete error: ${err.message}`);
    }
  };

  // Screenshot helpers
  const handleAddScreenshotUrl = () => {
    if (screenshotInput.trim()) {
      setScreenshots([...screenshots, screenshotInput.trim()]);
      setScreenshotInput('');
    }
  };

  const handleRemoveScreenshot = (idx: number) => {
    setScreenshots(screenshots.filter((_, i) => i !== idx));
  };

  const handleMoveScreenshot = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= screenshots.length) return;
    const copy = [...screenshots];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setScreenshots(copy);
  };

  // Version helpers
  const handleAddVersion = () => {
    const verPricing: PricingType = pricingType;
    const verPrice = verPricing === 'paid' ? Number(price || 49) : 0;

    const newVer: VersionFormData = {
      version_name: `${title || 'App'} ${latestVersion || 'v1.0.0'} ${isMod ? 'MOD' : ''}`.trim(),
      version_number: latestVersion.replace(/^v/, '') || '1.0.0',
      version_type: isMod ? 'MOD' : 'Original',
      file_size: appSize || '45 MB',
      architecture: 'Universal',
      root_requirement: 'Non-Root',
      pricing_type: verPricing,
      price: verPrice,
      downloads_enabled: true,
      download_url: '',
      file_path: '',
      changelog: 'Initial release package.',
      release_date:
        releaseDate || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      is_latest: versions.length === 0,
      status: 'published',
      display_order: versions.length + 1,
    };
    setVersions([newVer, ...versions]);
    setEditingVersionIdx(0);
  };

  const handleDuplicateVersion = (idx: number) => {
    const orig = versions[idx];
    const cloned: VersionFormData = {
      ...orig,
      id: undefined,
      version_name: `${orig.version_name} (Copy)`,
      is_latest: false,
      display_order: versions.length + 1,
    };
    const updated = [...versions];
    updated.splice(idx + 1, 0, cloned);
    setVersions(updated);
  };

  const handleDeleteVersion = (idx: number) => {
    setVersions(versions.filter((_, i) => i !== idx));
    if (editingVersionIdx === idx) setEditingVersionIdx(null);
  };

  const handleMoveVersion = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= versions.length) return;
    const copy = [...versions];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    copy.forEach((v, i) => (v.display_order = i + 1));
    setVersions(copy);
  };

  const handleSetLatestVersion = (idx: number) => {
    setVersions(
      versions.map((v, i) => ({
        ...v,
        is_latest: i === idx,
      }))
    );
  };

  // Main Save Project & Versions
  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim()) {
      setErrorMsg('Project title and URL slug are required.');
      return;
    }

    // Validate versions have either download_url or file_path
    for (let i = 0; i < versions.length; i++) {
      const v = versions[i];
      if (!v.version_name.trim() || !v.version_number.trim()) {
        setErrorMsg(`Version #${i + 1} requires both Version Name and Version Number.`);
        setActiveTab('versions');
        setEditingVersionIdx(i);
        return;
      }
      if (v.pricing_type === 'paid' && Number(v.price || 0) <= 0) {
        setErrorMsg(`Paid version "${v.version_name}" must have a price greater than ₹0.`);
        setActiveTab('versions');
        setEditingVersionIdx(i);
        return;
      }
    }

    try {
      setSubmitting(true);
      setErrorMsg(null);

      const techArray = technologies
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const primaryThumb =
        iconUrl.trim() ||
        bannerUrl.trim() ||
        'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=800';

      const projectPayload: any = {
        title: title.trim(),
        slug: slug.trim(),
        description: shortDescription.trim() || null,
        short_description: shortDescription.trim() || null,
        content: content.trim() || null,
        package_name: packageName.trim() || null,
        publisher: publisher.trim() || 'Kartik Sharma',
        category: category.trim() || 'Android Apps',
        platform: platform.trim() || 'Android',
        app_size: appSize.trim() || '45 MB',
        latest_version: latestVersion.trim() || 'v1.0.0',
        release_date: releaseDate.trim() || null,
        pricing_type: pricingType,
        price: pricingType === 'paid' ? Number(price || 0) : 0,
        is_mod: isMod || Boolean(modInfo.trim()),
        downloads_enabled: downloadsEnabled,
        mod_info: modInfo.trim() || null,
        whats_new: whatsNew.trim() || null,
        icon_url: iconUrl.trim() || null,
        banner_url: bannerUrl.trim() || null,
        thumbnail_url: primaryThumb,
        screenshots: screenshots.length > 0 ? screenshots : null,
        technologies: techArray,
        github_url: githubUrl.trim() || null,
        original_url: originalUrl.trim() || null,
        demo_url: demoUrl.trim() || null,
        is_featured: isFeatured,
        status: status,
        updated_at: new Date().toISOString(),
      };

      let savedProjectId = editingId;

      if (editingId) {
        const { error: updErr } = await supabase
          .from('projects')
          .update(projectPayload)
          .eq('id', editingId);

        if (updErr) throw updErr;
      } else {
        const { data: insData, error: insErr } = await supabase
          .from('projects')
          .insert([projectPayload])
          .select()
          .single();

        if (insErr) throw insErr;
        savedProjectId = insData.id;
      }

      // Sync Versions (preserve existing version IDs where possible so orders/purchases stay linked!)
      if (savedProjectId) {
        try {
          const { data: existingVers } = await supabase
            .from('project_versions')
            .select('id')
            .eq('project_id', savedProjectId);

          const existingIds = new Set((existingVers || []).map((v: any) => v.id));
          const keptIds = new Set(versions.filter((v) => v.id).map((v) => v.id));

          // Delete removed versions only
          const toDelete = Array.from(existingIds).filter((id) => !keptIds.has(id));
          if (toDelete.length > 0) {
            await supabase.from('project_versions').delete().in('id', toDelete);
          }

          for (let i = 0; i < versions.length; i++) {
            const v = versions[i];
            const isPaidVer = v.pricing_type === 'paid' && Number(v.price || 0) > 0;
            const verRow: any = {
              project_id: savedProjectId,
              version_name: v.version_name.trim(),
              version_number: v.version_number.trim(),
              version_type: v.version_type,
              file_size: v.file_size.trim() || '0 MB',
              architecture: v.architecture,
              root_requirement: v.root_requirement,
              pricing_type: isPaidVer ? 'paid' : 'free',
              price: isPaidVer ? Number(v.price) : 0,
              downloads_enabled: v.downloads_enabled !== false,
              // For paid versions, keep download_url empty in public table and store in project_version_files
              download_url: isPaidVer ? '' : v.download_url.trim() || '',
              file_path: isPaidVer ? null : v.file_path.trim() || null,
              changelog: v.changelog.trim() || null,
              release_date: v.release_date.trim() || null,
              is_latest: Boolean(v.is_latest),
              status: v.status,
              display_order: i + 1,
            };

            let verId = v.id;
            if (verId && existingIds.has(verId)) {
              const { error: uErr } = await supabase
                .from('project_versions')
                .update(verRow)
                .eq('id', verId);
              if (uErr) throw uErr;
            } else {
              const { data: insVer, error: iErr } = await supabase
                .from('project_versions')
                .insert([verRow])
                .select('id')
                .single();
              if (iErr) throw iErr;
              verId = insVer.id;
            }

            // Store actual download_url & file_path securely in admin-only project_version_files
            if (verId) {
              try {
                await supabase.from('project_version_files').upsert(
                  {
                    version_id: verId,
                    download_url: v.download_url.trim() || null,
                    file_path: v.file_path.trim() || null,
                    updated_at: new Date().toISOString(),
                  },
                  { onConflict: 'version_id' }
                );
              } catch {}
            }
          }
        } catch (verErr) {
          console.warn('Version sync warning:', verErr);
        }
      }

      triggerRevalidate([`/projects/${slug}`]);
      setSuccessMsg(`Project "${title}" and ${versions.length} versions saved successfully!`);
      setTimeout(() => setSuccessMsg(null), 4000);

      await fetchProjectsAndVersions();
      setEditorOpen(false);
      resetForm();
    } catch (err: any) {
      console.error('Save project error:', err);
      setErrorMsg(
        err.message ||
          'Failed to save project. Please run supabase/projects_paid_marketplace_migration.sql in Supabase SQL Editor.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Statistics
  const stats = useMemo(() => {
    const total = projects.length;
    const free = projects.filter((p) => p.pricing_type !== 'paid' || Number(p.price || 0) <= 0).length;
    const paid = total - free;
    const featured = projects.filter((p) => p.is_featured).length;
    const totalVers = allVersions.length;
    const totalDownloads = projects.reduce((sum, p) => sum + Number(p.total_downloads || 0), 0);
    return { total, free, paid, featured, totalVers, totalDownloads };
  }, [projects, allVersions]);

  const filteredList = useMemo(() => {
    return projects
      .filter((p) => {
        const query = searchQuery.toLowerCase();
        const matchesQuery =
          !query ||
          p.title.toLowerCase().includes(query) ||
          p.slug.toLowerCase().includes(query) ||
          (p.package_name && p.package_name.toLowerCase().includes(query)) ||
          (p.publisher && p.publisher.toLowerCase().includes(query)) ||
          (p.category && p.category.toLowerCase().includes(query));

        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'published' ? p.status === 'published' : p.status === 'draft');

        const matchesPlatform =
          platformFilter === 'all' ||
          (p.platform && p.platform.toLowerCase() === platformFilter.toLowerCase());

        const isPaidProj = p.pricing_type === 'paid' && Number(p.price || 0) > 0;
        const matchesPricing =
          pricingFilter === 'all' ||
          (pricingFilter === 'paid' && isPaidProj) ||
          (pricingFilter === 'free' && !isPaidProj);

        return matchesQuery && matchesStatus && matchesPlatform && matchesPricing;
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'oldest') {
          return new Date(a.created_at || '').getTime() - new Date(b.created_at || '').getTime();
        }
        return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime();
      });
  }, [projects, searchQuery, statusFilter, platformFilter, pricingFilter, sortBy]);

  return (
    <div className="space-y-6 sm:space-y-8 max-w-7xl mx-auto pb-16">
      {/* Page Title & Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <FolderGit2 className="w-7 h-7 text-indigo-600 shrink-0" />
            <span>Projects &amp; App Marketplace</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Upload free or paid applications, configure version-wise INR pricing, and manage releases.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/admin/payments">
            <Button size="md" variant="outline" leftIcon={<IndianRupee className="w-4 h-4" />}>
              Orders &amp; Payments
            </Button>
          </Link>
          <Button
            size="md"
            variant="primary"
            onClick={() => {
              resetForm();
              setEditorOpen(true);
            }}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add New App
          </Button>
        </div>
      </div>

      {/* Global Alerts */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shadow-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2 shadow-sm">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Dashboard Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-slate-500">Total Apps</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 font-mono">{stats.total}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-emerald-600">Free Apps</span>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono">{stats.free}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-purple-600">Paid Apps</span>
          <div className="text-2xl font-extrabold text-purple-700 mt-1 font-mono">{stats.paid}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-blue-600">Featured</span>
          <div className="text-2xl font-extrabold text-blue-700 mt-1 font-mono">{stats.featured}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-indigo-600">Versions</span>
          <div className="text-2xl font-extrabold text-indigo-700 mt-1 font-mono">{stats.totalVers}</div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-mono uppercase font-bold text-slate-500">Downloads</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 font-mono">{stats.totalDownloads}</div>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search apps by title, package name, or publisher..."
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-600 shadow-2xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={pricingFilter}
              onChange={(e: any) => setPricingFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer focus:outline-none"
            >
              <option value="all">All Pricing</option>
              <option value="free">Free Apps</option>
              <option value="paid">Paid Apps</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e: any) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="published">Published</option>
              <option value="draft">Drafts</option>
            </select>

            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer focus:outline-none"
            >
              <option value="all">All Platforms</option>
              <option value="android">Android</option>
              <option value="windows">Windows</option>
              <option value="web">Web</option>
              <option value="cross-platform">Cross-Platform</option>
            </select>

            <select
              value={sortBy}
              onChange={(e: any) => setSortBy(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="title">Alphabetical</option>
            </select>
          </div>
        </div>
      </div>

      {/* Projects Table */}
      {loading ? (
        <div className="py-20 text-center text-slate-500 text-xs">Loading applications...</div>
      ) : filteredList.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-white border border-slate-200 space-y-3">
          <FolderGit2 className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800 text-base">No matching applications found</h3>
          <p className="text-xs text-slate-500">
            Try adjusting your search criteria or click &quot;Add New App&quot; above.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3.5 px-4 font-bold">Application</th>
                  <th className="py-3.5 px-4 font-bold">Pricing</th>
                  <th className="py-3.5 px-4 font-bold">Platform / Cat.</th>
                  <th className="py-3.5 px-4 font-bold">Latest Ver.</th>
                  <th className="py-3.5 px-4 font-bold">MOD</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 font-bold text-center">Featured</th>
                  <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.map((proj) => {
                  const icon =
                    proj.icon_url ||
                    proj.thumbnail_url ||
                    'https://images.unsplash.com/photo-1607252650355-f7fd0460ccdb?auto=format&fit=crop&q=80&w=150';
                  const projVersCount = allVersions.filter((v) => v.project_id === proj.id).length;
                  const isPaid = proj.pricing_type === 'paid' && Number(proj.price || 0) > 0;

                  return (
                    <tr key={proj.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={icon}
                            alt={proj.title}
                            loading="lazy"
                            decoding="async"
                            className="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-slate-100 shrink-0 shadow-2xs"
                          />
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 text-sm truncate">{proj.title}</h4>
                            <p className="text-[11px] text-slate-400 font-mono truncate max-w-[200px]">
                              {proj.package_name || `/${proj.slug}`}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        {isPaid ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-orange-500 to-purple-600 text-white uppercase">
                            PAID • ₹{Number(proj.price)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                            FREE
                          </span>
                        )}
                        <div className="text-[10px] text-slate-400 font-mono mt-1">
                          {projVersCount} {projVersCount === 1 ? 'version' : 'versions'}
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 block">
                          {proj.platform || 'Android'}
                        </span>
                        <span className="text-[11px] text-slate-400">{proj.category || 'Android Apps'}</span>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap font-mono">
                        <span className="font-bold text-indigo-600 block">
                          {proj.latest_version || 'v1.0.0'}
                        </span>
                        <span className="text-[10px] text-slate-400">{proj.app_size || '45 MB'}</span>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        {proj.is_mod || proj.mod_info ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <Zap className="w-3 h-3 text-emerald-600 fill-emerald-600" />
                            MOD
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Standard</span>
                        )}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <button
                          onClick={() => handleTogglePublish(proj)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                            proj.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              proj.status === 'published' ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                          />
                          <span className="capitalize">{proj.status}</span>
                        </button>
                      </td>

                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <button
                          onClick={() => handleToggleFeatured(proj)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                          title={proj.is_featured ? 'Featured' : 'Mark as Featured'}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              proj.is_featured ? 'text-blue-600 fill-blue-600' : 'text-slate-300'
                            }`}
                          />
                        </button>
                      </td>

                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/projects/${proj.slug}`}
                            target="_blank"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition-colors"
                            title="Preview Public Page"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => handleDuplicateProject(proj)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            title="Duplicate Project"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleStartEdit(proj)}
                            className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                            title="Edit Project & Versions"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProject(proj.id, proj.title)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Project"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Project Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6 overflow-y-auto">
          <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-3xl p-4 sm:p-8 space-y-5 max-h-[94vh] overflow-y-auto shadow-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold shrink-0">
                    <FolderGit2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                      {editingId ? `Edit App: ${title}` : 'Add New App / Project'}
                    </h2>
                    <p className="text-xs text-slate-500 truncate">
                      Configure FREE/PAID pricing, images, APK/EXE uploads, and version-wise pricing.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setEditorOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Form Navigation Tabs */}
              <div className="flex items-center gap-1 sm:gap-2 pt-3 border-b border-slate-100 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('basic')}
                  className={`px-3 sm:px-4 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'basic'
                      ? 'border-indigo-600 text-indigo-600 bg-indigo-50/40'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  1. App Info &amp; Pricing
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('images')}
                  className={`px-3 sm:px-4 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    activeTab === 'images'
                      ? 'border-indigo-600 text-indigo-600 bg-indigo-50/40'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>2. Icon &amp; Screenshots ({screenshots.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('versions')}
                  className={`px-3 sm:px-4 py-2.5 rounded-t-xl text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    activeTab === 'versions'
                      ? 'border-indigo-600 text-indigo-600 bg-indigo-50/40'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>3. Versions &amp; Pricing ({versions.length})</span>
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveProject} className="space-y-6 flex-1 py-2">
              {/* TAB 1: BASIC INFO & APP-LEVEL PRICING */}
              {activeTab === 'basic' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="App Name / Project Title *"
                      placeholder="e.g. APK Extractor Pro"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        if (!editingId) setSlug(slugify(e.target.value));
                      }}
                      required
                    />

                    <Input
                      label="URL Slug *"
                      placeholder="e.g. apk-extractor-pro"
                      value={slug}
                      onChange={(e) => setSlug(slugify(e.target.value))}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input
                      label="Package Name"
                      placeholder="e.g. com.kartikdev.extractor"
                      value={packageName}
                      onChange={(e) => setPackageName(e.target.value)}
                    />

                    <Input
                      label="Developer / Publisher"
                      placeholder="e.g. Kartik Sharma"
                      value={publisher}
                      onChange={(e) => setPublisher(e.target.value)}
                    />

                    <Input
                      label="Category"
                      placeholder="e.g. Utilities, Tools, Music"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-800 block">Platform</label>
                      <select
                        value={platform}
                        onChange={(e) => setPlatform(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 shadow-2xs"
                      >
                        <option value="Android">Android</option>
                        <option value="Windows">Windows</option>
                        <option value="Web">Web</option>
                        <option value="Cross-Platform">Cross-Platform</option>
                      </select>
                    </div>

                    <Input
                      label="App Size"
                      placeholder="e.g. 45 MB"
                      value={appSize}
                      onChange={(e) => setAppSize(e.target.value)}
                    />

                    <Input
                      label="Latest Version"
                      placeholder="e.g. v2.0.0"
                      value={latestVersion}
                      onChange={(e) => setLatestVersion(e.target.value)}
                    />

                    <Input
                      label="Release Date"
                      placeholder="e.g. Dec 2026"
                      value={releaseDate}
                      onChange={(e) => setReleaseDate(e.target.value)}
                    />
                  </div>

                  {/* FREE / PAID App Pricing Config */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-indigo-50/40 border border-indigo-200 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-950 font-mono">
                          Default App Pricing (INR ₹)
                        </h3>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Choose FREE or PAID. You can also set individual prices per version in Tab 3.
                        </p>
                      </div>

                      <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200 shadow-2xs self-start">
                        <button
                          type="button"
                          onClick={() => {
                            setPricingType('free');
                            setPrice(0);
                          }}
                          className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                            pricingType === 'free'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          FREE (₹0)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPricingType('paid');
                            if (price <= 0) setPrice(49);
                          }}
                          className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                            pricingType === 'paid'
                              ? 'bg-gradient-to-r from-orange-500 to-purple-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          PAID (₹)
                        </button>
                      </div>
                    </div>

                    {pricingType === 'paid' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-indigo-100">
                        <Input
                          label="Default App Price (INR ₹) *"
                          type="number"
                          min="1"
                          step="1"
                          placeholder="e.g. 49"
                          value={String(price)}
                          onChange={(e) => setPrice(Number(e.target.value))}
                          required
                        />
                        <div className="flex items-end pb-2 text-xs text-slate-600">
                          Customers must complete verified payment before downloading paid versions.
                        </div>
                      </div>
                    )}
                  </div>

                  {/* MOD Status & Features */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs font-bold text-emerald-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isMod}
                          onChange={(e) => setIsMod(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <Zap className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600" />
                        <span>Mark as MOD Build (Shows green MOD badge)</span>
                      </label>
                    </div>

                    <Textarea
                      label="MOD Information (One feature per line - leave blank if none)"
                      rows={2}
                      placeholder="1. Premium Features Unlocked&#10;2. No Ads"
                      value={modInfo}
                      onChange={(e) => {
                        setModInfo(e.target.value);
                        if (e.target.value.trim()) setIsMod(true);
                      }}
                    />
                  </div>

                  {/* What's New */}
                  <Textarea
                    label="What's New / Release Highlights"
                    rows={2}
                    placeholder="• Added Android 15 support&#10;• Performance improvements"
                    value={whatsNew}
                    onChange={(e) => setWhatsNew(e.target.value)}
                  />

                  {/* Short Intro Summary & Markdown Editor */}
                  <Textarea
                    label="Short Intro Summary (Top Callout Box & Marketplace Cards)"
                    rows={2}
                    placeholder="Brief overview displayed in the top summary box and on project cards..."
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                  />

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-700">
                        Full Description / Core Features &amp; Modules (Markdown supported)
                      </label>
                      <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setDescMode('write')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            descMode === 'write'
                              ? 'bg-white text-indigo-600 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Write</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDescMode('preview')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            descMode === 'preview'
                              ? 'bg-white text-indigo-600 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
                      {descMode === 'write' ? (
                        <>
                          <div className="flex flex-wrap items-center gap-1 px-3 py-2 bg-slate-50 border-b border-slate-200">
                            <button
                              type="button"
                              onClick={() => insertMarkdownSnippet('\n## ', '', 'Core Features & Modules')}
                              className="px-2 py-1 rounded-lg text-[11px] font-bold text-slate-700 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                              H2
                            </button>
                            <button
                              type="button"
                              onClick={() => insertMarkdownSnippet('\n### ', '', 'Section Title')}
                              className="px-2 py-1 rounded-lg text-[11px] font-bold text-slate-700 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                              H3
                            </button>
                            <button
                              type="button"
                              onClick={() => insertMarkdownSnippet('**', '**', 'Bold Text')}
                              className="px-2 py-1 rounded-lg text-[11px] font-extrabold text-slate-700 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                              Bold
                            </button>
                            <button
                              type="button"
                              onClick={() => insertMarkdownSnippet('\n* **Feature:** ', '', 'Description here')}
                              className="px-2 py-1 rounded-lg text-[11px] font-bold text-slate-700 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                              • List
                            </button>
                            <button
                              type="button"
                              onClick={() => insertMarkdownSnippet('\n1. ', '', 'Step description')}
                              className="px-2 py-1 rounded-lg text-[11px] font-bold text-slate-700 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                              1. List
                            </button>
                            <button
                              type="button"
                              onClick={() => insertMarkdownSnippet('`', '`', 'SplashActivity')}
                              className="px-2 py-1 rounded-lg text-[11px] font-mono font-bold text-slate-700 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                              `Code`
                            </button>
                            <button
                              type="button"
                              onClick={() => insertMarkdownSnippet('\n```kotlin\n', '\n```\n', '// Code snippet')}
                              className="px-2 py-1 rounded-lg text-[11px] font-mono font-bold text-slate-700 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
                            >
                              Code Block
                            </button>
                          </div>
                          <textarea
                            ref={descTextareaRef}
                            rows={8}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            placeholder={'## Core Features & Modules\n* **Video Splash Screen:** Uses `SplashActivity` for smooth playback.\n1. Fast download support\n2. Clean UI'}
                            className="w-full px-4 py-3 text-sm text-slate-800 bg-white focus:outline-none resize-y font-mono leading-relaxed"
                          />
                        </>
                      ) : (
                        <div className="p-4 sm:p-5 min-h-[210px] max-h-[420px] overflow-y-auto bg-white">
                          {content.trim() ? (
                            <ProjectMarkdown content={content} />
                          ) : (
                            <p className="text-xs text-slate-400 italic">
                              Nothing to preview yet. Switch to Write to add Markdown content.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Links & Tags */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input
                      label="Primary / Fallback Download URL (Optional)"
                      placeholder="https://example.com/app.apk"
                      value={demoUrl}
                      onChange={(e) => setDemoUrl(e.target.value)}
                    />
                    <Input
                      label="GitHub Repository URL (Optional)"
                      placeholder="https://github.com/..."
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                    />
                    <Input
                      label="Official Play Store / Original App URL (Optional)"
                      placeholder="https://play.google.com/store/apps/..."
                      value={originalUrl}
                      onChange={(e) => setOriginalUrl(e.target.value)}
                    />
                  </div>

                  <Input
                    label="Technologies / Tags (Comma separated)"
                    placeholder="Android, Kotlin, Jetpack Compose"
                    value={technologies}
                    onChange={(e) => setTechnologies(e.target.value)}
                  />

                  {/* Toggles: Featured, Publish Status, Downloads & Verified Clean */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-5">
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isFeatured}
                          onChange={(e) => setIsFeatured(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 cursor-pointer"
                        />
                        <span>Featured App (Blue Badge)</span>
                      </label>

                      <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={downloadsEnabled}
                          onChange={(e) => setDownloadsEnabled(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-emerald-600 cursor-pointer"
                        />
                        <span>Verified Clean &amp; Enable Downloads</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-700">Status:</span>
                      <select
                        value={status}
                        onChange={(e: any) => setStatus(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold shadow-2xs cursor-pointer"
                      >
                        <option value="published">Published</option>
                        <option value="draft">Draft (Hidden)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: IMAGE MANAGEMENT */}
              {activeTab === 'images' && (
                <div className="space-y-6">
                  {/* App Icon */}
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-indigo-600" />
                      <span>App Icon</span>
                    </h3>
                    <div className="flex flex-col sm:flex-row items-center gap-5">
                      <div className="w-20 h-20 rounded-2xl overflow-hidden bg-white border border-slate-200 p-0.5 shadow-sm shrink-0">
                        {iconUrl ? (
                          <img src={iconUrl} alt="Icon" loading="lazy" decoding="async" className="w-full h-full object-cover rounded-[14px]" />
                        ) : (
                          <div className="w-full h-full bg-slate-100 rounded-[14px] flex items-center justify-center text-slate-400">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                        )}
                      </div>
                      <div className="space-y-3 flex-1 w-full">
                        <Input
                          placeholder="Paste icon URL or upload from device..."
                          value={iconUrl}
                          onChange={(e) => setIconUrl(e.target.value)}
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="file"
                            ref={iconFileRef}
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                const url = await handleImageUpload(f, 'icons');
                                if (url) setIconUrl(url);
                              }
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isLoading={uploadingImage === 'icons'}
                            onClick={() => iconFileRef.current?.click()}
                            leftIcon={<Upload className="w-3.5 h-3.5" />}
                          >
                            Upload Icon
                          </Button>
                          {iconUrl && (
                            <button
                              type="button"
                              onClick={() => setIconUrl('')}
                              className="text-xs text-rose-600 hover:underline font-semibold ml-2 cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Main Banner */}
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-indigo-600" />
                      <span>Main Banner / Cover Image</span>
                    </h3>
                    {bannerUrl && (
                      <div className="w-full h-36 rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 relative">
                        <img src={bannerUrl} alt="Banner" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setBannerUrl('')}
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white hover:bg-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <Input
                      placeholder="Paste banner image URL or upload..."
                      value={bannerUrl}
                      onChange={(e) => setBannerUrl(e.target.value)}
                    />
                    <div>
                      <input
                        type="file"
                        ref={bannerFileRef}
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            const url = await handleImageUpload(f, 'banners');
                            if (url) setBannerUrl(url);
                          }
                        }}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        isLoading={uploadingImage === 'banners'}
                        onClick={() => bannerFileRef.current?.click()}
                        leftIcon={<Upload className="w-3.5 h-3.5" />}
                      >
                        Upload Banner
                      </Button>
                    </div>
                  </div>

                  {/* Screenshots Gallery */}
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-indigo-600" />
                        <span>Screenshots ({screenshots.length})</span>
                      </h3>
                      <div>
                        <input
                          type="file"
                          ref={screenshotFileRef}
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const url = await handleImageUpload(f, 'screenshots');
                              if (url) setScreenshots([...screenshots, url]);
                            }
                          }}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          isLoading={uploadingImage === 'screenshots'}
                          onClick={() => screenshotFileRef.current?.click()}
                          leftIcon={<Upload className="w-3.5 h-3.5" />}
                        >
                          Upload Screenshot
                        </Button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Input
                        placeholder="Or paste screenshot URL..."
                        value={screenshotInput}
                        onChange={(e) => setScreenshotInput(e.target.value)}
                      />
                      <Button
                        type="button"
                        size="md"
                        variant="secondary"
                        onClick={handleAddScreenshotUrl}
                        disabled={!screenshotInput.trim()}
                      >
                        Add URL
                      </Button>
                    </div>

                    {screenshots.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                        {screenshots.map((sUrl, idx) => (
                          <div
                            key={idx}
                            className="relative group rounded-xl overflow-hidden bg-slate-100 border border-slate-200 aspect-video"
                          >
                            <img src={sUrl} alt={`Shot ${idx + 1}`} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveScreenshot(idx, idx - 1)}
                                  className="p-1 rounded bg-black/50 hover:bg-black cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5 -rotate-90" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveScreenshot(idx)}
                                className="p-1 rounded bg-rose-600/80 hover:bg-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              {idx < screenshots.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleMoveScreenshot(idx, idx + 1)}
                                  className="p-1 rounded bg-black/50 hover:bg-black cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5 -rotate-90" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: VERSION-WISE PRICING & FILE UPLOADS */}
              {activeTab === 'versions' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200">
                    <div>
                      <h3 className="font-bold text-indigo-950 text-sm">
                        Version-Wise Pricing &amp; Releases ({versions.length})
                      </h3>
                      <p className="text-xs text-indigo-800 mt-0.5">
                        Set FREE or PAID pricing independently for each version, and upload APK/EXE files or paste secure URLs.
                      </p>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={handleAddVersion}
                      leftIcon={<Plus className="w-4 h-4" />}
                    >
                      Add Version
                    </Button>
                  </div>

                  {versions.length === 0 ? (
                    <div className="p-10 text-center rounded-2xl border border-dashed border-slate-300 space-y-2">
                      <Download className="w-9 h-9 text-slate-400 mx-auto" />
                      <h4 className="font-bold text-slate-800 text-sm">No versions added yet</h4>
                      <p className="text-xs text-slate-500">
                        Click &quot;Add Version&quot; above to upload an APK/EXE or configure a release.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {versions.map((ver, idx) => {
                        const isExpanded = editingVersionIdx === idx;
                        const isPaidVer = ver.pricing_type === 'paid';

                        return (
                          <div
                            key={idx}
                            className={`rounded-2xl border transition-all ${
                              ver.is_latest
                                ? 'bg-indigo-50/30 border-indigo-200 shadow-sm'
                                : 'bg-slate-50/50 border-slate-200'
                            }`}
                          >
                            {/* Version Header */}
                            <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900 text-sm">
                                  {ver.version_name || `Version #${idx + 1}`}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-700 uppercase">
                                  {ver.version_type}
                                </span>
                                {isPaidVer ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gradient-to-r from-orange-500 to-purple-600 text-white uppercase">
                                    PAID • ₹{ver.price}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 uppercase">
                                    FREE
                                  </span>
                                )}
                                {ver.is_latest && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white">
                                    LATEST
                                  </span>
                                )}
                                <span className="text-xs font-mono text-slate-400">
                                  ({ver.file_size})
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleMoveVersion(idx, idx - 1)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {idx < versions.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleMoveVersion(idx, idx + 1)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateVersion(idx)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
                                  title="Duplicate Version"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVersion(idx)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                                  title="Delete Version"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingVersionIdx(isExpanded ? null : idx)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white border border-slate-200 text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                                >
                                  {isExpanded ? 'Collapse' : 'Edit'}
                                </button>
                              </div>
                            </div>

                            {/* Expanded Version Editor */}
                            {isExpanded && (
                              <div className="p-4 sm:p-5 space-y-4 bg-white rounded-b-2xl">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <Input
                                    label="Version Name *"
                                    placeholder="e.g. v1.2.0 VIP"
                                    value={ver.version_name}
                                    onChange={(e) => {
                                      const copy = [...versions];
                                      copy[idx].version_name = e.target.value;
                                      setVersions(copy);
                                    }}
                                    required
                                  />

                                  <Input
                                    label="Version Number *"
                                    placeholder="e.g. 1.2.0"
                                    value={ver.version_number}
                                    onChange={(e) => {
                                      const copy = [...versions];
                                      copy[idx].version_number = e.target.value;
                                      setVersions(copy);
                                    }}
                                    required
                                  />

                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-800">Version Type</label>
                                    <select
                                      value={ver.version_type}
                                      onChange={(e) => {
                                        const copy = [...versions];
                                        copy[idx].version_type = e.target.value;
                                        setVersions(copy);
                                      }}
                                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold shadow-2xs"
                                    >
                                      <option value="MOD">MOD</option>
                                      <option value="Original">Original</option>
                                      <option value="Beta">Beta</option>
                                      <option value="Older">Older</option>
                                    </select>
                                  </div>
                                </div>

                                {/* Version-wise FREE / PAID Pricing Box */}
                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-800 block">
                                      Version Pricing *
                                    </label>
                                    <div className="inline-flex w-full rounded-xl bg-white p-1 border border-slate-200">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const copy = [...versions];
                                          copy[idx].pricing_type = 'free';
                                          copy[idx].price = 0;
                                          setVersions(copy);
                                        }}
                                        className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                          !isPaidVer
                                            ? 'bg-emerald-600 text-white'
                                            : 'text-slate-600'
                                        }`}
                                      >
                                        FREE
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const copy = [...versions];
                                          copy[idx].pricing_type = 'paid';
                                          if (copy[idx].price <= 0) copy[idx].price = 49;
                                          setVersions(copy);
                                        }}
                                        className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                          isPaidVer
                                            ? 'bg-gradient-to-r from-orange-500 to-purple-600 text-white'
                                            : 'text-slate-600'
                                        }`}
                                      >
                                        PAID
                                      </button>
                                    </div>
                                  </div>

                                  <Input
                                    label="Version Price (INR ₹)"
                                    type="number"
                                    min="0"
                                    step="1"
                                    disabled={!isPaidVer}
                                    value={String(isPaidVer ? ver.price : 0)}
                                    onChange={(e) => {
                                      const copy = [...versions];
                                      copy[idx].price = Number(e.target.value);
                                      setVersions(copy);
                                    }}
                                  />

                                  <Input
                                    label="Release Date"
                                    placeholder="e.g. Dec 2026"
                                    value={ver.release_date}
                                    onChange={(e) => {
                                      const copy = [...versions];
                                      copy[idx].release_date = e.target.value;
                                      setVersions(copy);
                                    }}
                                  />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <Input
                                    label="File Size"
                                    placeholder="e.g. 64 MB"
                                    value={ver.file_size}
                                    onChange={(e) => {
                                      const copy = [...versions];
                                      copy[idx].file_size = e.target.value;
                                      setVersions(copy);
                                    }}
                                  />

                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-800">Architecture</label>
                                    <select
                                      value={ver.architecture}
                                      onChange={(e) => {
                                        const copy = [...versions];
                                        copy[idx].architecture = e.target.value;
                                        setVersions(copy);
                                      }}
                                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold shadow-2xs"
                                    >
                                      <option value="Universal">Universal</option>
                                      <option value="ARM64">ARM64 (v8a)</option>
                                      <option value="ARM">ARM (v7a)</option>
                                      <option value="x86">x86 / x86_64</option>
                                      <option value="Other">Other</option>
                                    </select>
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-xs font-bold text-slate-800">Root Requirement</label>
                                    <select
                                      value={ver.root_requirement}
                                      onChange={(e) => {
                                        const copy = [...versions];
                                        copy[idx].root_requirement = e.target.value;
                                        setVersions(copy);
                                      }}
                                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold shadow-2xs"
                                    >
                                      <option value="Non-Root">Non-Root</option>
                                      <option value="Root">Root Required</option>
                                      <option value="Both">Both</option>
                                      <option value="Not Applicable">Not Applicable</option>
                                    </select>
                                  </div>
                                </div>

                                {/* APK / EXE File Upload + External Download URL */}
                                <div className="p-3.5 rounded-2xl bg-indigo-50/40 border border-indigo-200 space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                                      <FileArchive className="w-4 h-4 text-indigo-600" />
                                      <span>APK / EXE File Upload or Download URL</span>
                                    </span>

                                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold cursor-pointer shadow-2xs">
                                      <Upload className="w-3.5 h-3.5" />
                                      <span>
                                        {uploadingFileIdx === idx ? 'Uploading...' : 'Upload APK / EXE'}
                                      </span>
                                      <input
                                        type="file"
                                        accept=".apk,.xapk,.apks,.aab,.exe,.msi,.zip,.rar,.7z,.dmg,.ipa"
                                        className="hidden"
                                        disabled={uploadingFileIdx === idx}
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (f) handleAppFileUpload(f, idx);
                                        }}
                                      />
                                    </label>
                                  </div>

                                  {ver.file_path && (
                                    <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] font-mono text-emerald-800 flex items-center justify-between gap-2">
                                      <span className="truncate">
                                        Secure Private File: {ver.file_path}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const copy = [...versions];
                                          copy[idx].file_path = '';
                                          setVersions(copy);
                                        }}
                                        className="text-rose-600 font-bold hover:underline shrink-0 cursor-pointer"
                                      >
                                        Remove
                                      </button>
                                    </div>
                                  )}

                                  <Input
                                    label="External / Direct Download URL (Protected for Paid versions)"
                                    placeholder="https://... (Leave blank if uploading APK/EXE file above)"
                                    value={ver.download_url}
                                    onChange={(e) => {
                                      const copy = [...versions];
                                      copy[idx].download_url = e.target.value;
                                      setVersions(copy);
                                    }}
                                  />
                                </div>

                                <Textarea
                                  label="Release Notes / Changelog"
                                  rows={2}
                                  placeholder="What changed in this specific version..."
                                  value={ver.changelog}
                                  onChange={(e) => {
                                    const copy = [...versions];
                                    copy[idx].changelog = e.target.value;
                                    setVersions(copy);
                                  }}
                                />

                                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                                  <div className="flex flex-wrap items-center gap-4">
                                    <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={ver.is_latest}
                                        onChange={() => handleSetLatestVersion(idx)}
                                        className="w-4 h-4 rounded text-indigo-600 cursor-pointer"
                                      />
                                      <span>Mark as Latest</span>
                                    </label>

                                    <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={ver.downloads_enabled !== false}
                                        onChange={(e) => {
                                          const copy = [...versions];
                                          copy[idx].downloads_enabled = e.target.checked;
                                          setVersions(copy);
                                        }}
                                        className="w-4 h-4 rounded text-emerald-600 cursor-pointer"
                                      />
                                      <span>Downloads Enabled</span>
                                    </label>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-slate-600">Status:</span>
                                    <select
                                      value={ver.status}
                                      onChange={(e: any) => {
                                        const copy = [...versions];
                                        copy[idx].status = e.target.value;
                                        setVersions(copy);
                                      }}
                                      className="px-2.5 py-1 rounded-lg text-xs bg-slate-50 border border-slate-200"
                                    >
                                      <option value="published">Published</option>
                                      <option value="draft">Draft</option>
                                    </select>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Modal Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                <div>
                  {slug && (
                    <Link
                      href={`/projects/${slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-600" />
                      <span>Preview Page</span>
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditorOpen(false);
                      resetForm();
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={submitting}
                    leftIcon={<Check className="w-4 h-4" />}
                  >
                    {editingId ? 'Save & Update App' : 'Create & Publish App'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
