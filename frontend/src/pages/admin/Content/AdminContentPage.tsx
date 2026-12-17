import React, { useState, useEffect } from 'react';
import { api } from '../../../services/api';
import { useApp } from '../../../context/AppContext';
import { Globe, Save, Upload, Sparkles, AlertCircle } from 'lucide-react';

export const AdminContentPage: React.FC = () => {
  const { showToast, refreshPublicContent } = useApp();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [heroBadge, setHeroBadge] = useState('MFG Wooden Temple • Since 1996');
  const [heroTitle, setHeroTitle] = useState('Your Pooja Ghar, Crafted Beautifully.');
  const [heroSubtitle, setHeroSubtitle] = useState('Founded in 1996 by Thakarshibhai D. Vadgama — crafting Folding Mandirs, Hand Carving temples, N.R.I. Sp. Mandirs & Custom Designs in Jam Khambhalia.');
  const [announcementText, setAnnouncementText] = useState('MFG Wooden Temple Since 1996 • Folding Mandir • Hand Carving • N.R.I. Sp. Mandir • Customize Design');
  const [artisanStoryTitle, setArtisanStoryTitle] = useState('Founded in 1996 by Thakarshibhai Vadgama');
  const [artisanStoryText, setArtisanStoryText] = useState('Akshar Mandir was founded in 1996 by Thakarshibhai D. Vadgama in Jam Khambhalia (Dist. Devbhoomi Dwarka). Carried forward by Owner Dipakbhai T. Vadgama and Co-Owner Chirag R. Vadgama, every Folding Mandir, hand-carved shrine, N.R.I. Special Mandir, and custom design is crafted with generational devotion.');

  useEffect(() => {
    setLoading(true);
    api.content.getPublic()
      .then(res => {
        if (res.success && res.data) {
          const c = res.data.content || {};
          const s = res.data.sections || {};
          if (c['hero_badge'] || s['hero_badge']?.title) setHeroBadge(c['hero_badge'] || s['hero_badge'].title);
          if (c['hero_title'] || s['hero_title']?.title) setHeroTitle(c['hero_title'] || s['hero_title'].title);
          if (c['hero_subtitle'] || s['hero_subtitle']?.title) setHeroSubtitle(c['hero_subtitle'] || s['hero_subtitle'].title);
          if (c['announcement_bar'] || s['announcement_bar']?.title) setAnnouncementText(c['announcement_bar'] || s['announcement_bar'].title);
          if (c['artisan_story_title'] || s['artisan_story_title']?.title) setArtisanStoryTitle(c['artisan_story_title'] || s['artisan_story_title'].title);
          if (c['artisan_story_text'] || s['artisan_story_text']?.title) setArtisanStoryText(c['artisan_story_text'] || s['artisan_story_text'].title);
        }
      })
      .catch(err => {
        console.error('Error fetching content:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await Promise.all([
        api.content.upsertContent('hero_badge', heroBadge, 'Home Banner Badge'),
        api.content.upsertContent('hero_title', heroTitle, 'Hero Headline'),
        api.content.upsertContent('hero_subtitle', heroSubtitle, 'Hero Subtitle'),
        api.content.upsertContent('announcement_bar', announcementText, 'Top Bar Notice'),
        api.content.upsertContent('artisan_story_title', artisanStoryTitle, 'Story Title'),
        api.content.upsertContent('artisan_story_text', artisanStoryText, 'Story Paragraph'),
      ]);
      await refreshPublicContent();
      showToast('Website content updated successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update content.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="admin-content-page" className="space-y-8 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#eae5e2]">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-[#570000]">Storefront Copy & Storytelling</span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1f1c1b] mt-0.5">
            Website Content Manager
          </h1>
          <p className="text-xs text-gray-500">Edit homepage hero text, top announcements, and artisan heritage narrative.</p>
        </div>
      </div>

      <form onSubmit={handleSaveContent} className="space-y-6 text-xs">
        {/* Section 1: Top Announcement Bar */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#eae5e2] shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-[#1f1c1b] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#570000]" />
            <span>Top Announcement Strip</span>
          </h3>
          <div>
            <label className="uppercase font-bold text-gray-500 block mb-1">Notice Text</label>
            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-semibold focus:outline-hidden"
            />
          </div>
        </div>

        {/* Section 2: Homepage Hero */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#eae5e2] shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-[#1f1c1b] flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#570000]" />
            <span>Homepage Hero Banner</span>
          </h3>

          <div>
            <label className="uppercase font-bold text-gray-500 block mb-1">Hero Pill Badge</label>
            <input
              type="text"
              value={heroBadge}
              onChange={(e) => setHeroBadge(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-semibold focus:outline-hidden"
            />
          </div>

          <div>
            <label className="uppercase font-bold text-gray-500 block mb-1">Hero Headline (H1)</label>
            <input
              type="text"
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-serif font-bold text-sm focus:outline-hidden"
            />
          </div>

          <div>
            <label className="uppercase font-bold text-gray-500 block mb-1">Hero Subtitle & Value Pitch</label>
            <textarea
              rows={3}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] focus:outline-hidden"
            />
          </div>
        </div>

        {/* Section 3: Artisan Story */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#eae5e2] shadow-xs space-y-4">
          <h3 className="font-serif font-bold text-base text-[#1f1c1b] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#570000]" />
            <span>Master Woodcraft Story</span>
          </h3>

          <div>
            <label className="uppercase font-bold text-gray-500 block mb-1">Story Section Title</label>
            <input
              type="text"
              value={artisanStoryTitle}
              onChange={(e) => setArtisanStoryTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] font-semibold focus:outline-hidden"
            />
          </div>

          <div>
            <label className="uppercase font-bold text-gray-500 block mb-1">Story Text</label>
            <textarea
              rows={4}
              value={artisanStoryText}
              onChange={(e) => setArtisanStoryText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#fbf9f8] border border-[#eae5e2] focus:outline-hidden"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || loading}
          className="px-8 py-3.5 rounded-xl bg-[#570000] text-white hover:bg-[#800000] font-bold text-xs shadow-lg flex items-center gap-2 transition-all disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Website Content'}</span>
        </button>
      </form>
    </div>
  );
};
