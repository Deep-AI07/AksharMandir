import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Sparkles, TreePine, Award, Compass } from 'lucide-react';

export const AboutPage: React.FC = () => {
  const { websiteContent } = useApp();

  return (
    <div id="about-page" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Hero */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#fdcc87]/20 text-[#570000] text-xs font-semibold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5 text-[#d4af37]" />
          <span>Founded by Thakarshibhai D. Vadgama • Since 1996</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-serif font-bold text-[#1f1c1b] leading-tight">
          {websiteContent.artisan_story_title || 'Handcrafted Wooden Temples from Jam Khambhalia Since 1996'}
        </h1>
        <p className="text-stone-600 text-sm sm:text-base leading-relaxed">
          {websiteContent.artisan_story_text || (
            <>
              <strong>Akshar Mandir</strong> was founded in <strong>1996</strong> by <strong>Thakarshibhai D. Vadgama</strong> with a lifelong devotion to fine wooden temple craftsmanship. Carried forward today by <strong>Dipakbhai T. Vadgama</strong> (Owner) and <strong>Chirag R. Vadgama</strong> (Co-Owner), our Jam Khambhalia workshop crafts Folding Mandirs, Hand Carving shrines, N.R.I. Special Mandirs, and Customize Designs for homes across India and worldwide.
            </>
          )}
        </p>
      </div>

      {/* Founder Story Banner */}
      <div className="p-8 sm:p-10 rounded-3xl bg-white border border-[#eae5e2] shadow-xs grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
        <div className="p-5 rounded-2xl bg-[#fbf9f8] border border-[#eae5e2] space-y-1.5">
          <span className="text-[10px] uppercase font-bold tracking-widest text-[#7b581e]">Founder (Since 1996)</span>
          <h3 className="font-serif font-bold text-lg text-[#570000]">Thakarshibhai D. Vadgama</h3>
          <p className="text-gray-600 leading-relaxed">
            Founder of Akshar Mandir who established our Jam Khambhalia woodcraft atelier in 1996, passing down traditional hand-carving discipline and devotion.
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-[#fbf9f8] border border-[#eae5e2] space-y-1.5">
          <span className="text-[10px] uppercase font-bold tracking-widest text-[#7b581e]">Owner</span>
          <h3 className="font-serif font-bold text-lg text-[#570000]">Dipakbhai T. Vadgama</h3>
          <p className="text-gray-600 leading-relaxed">
            Leads temple manufacturing, seasoned timber selection, and precision Hand Carving craftsmanship. Direct: +91 9998954673.
          </p>
        </div>
        <div className="p-5 rounded-2xl bg-[#fbf9f8] border border-[#eae5e2] space-y-1.5">
          <span className="text-[10px] uppercase font-bold tracking-widest text-[#7b581e]">Co-Owner</span>
          <h3 className="font-serif font-bold text-lg text-[#570000]">Chirag R. Vadgama</h3>
          <p className="text-gray-600 leading-relaxed">
            Specializes in Folding Mandirs, N.R.I. Special export temples, and bespoke Customize Designs. Direct: +91 9898214506.
          </p>
        </div>
      </div>

      {/* Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="p-8 rounded-3xl bg-white border border-[#eae5e2] space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#570000] text-[#fdcc87] flex items-center justify-center font-bold">
            <TreePine className="w-6 h-6" />
          </div>
          <h3 className="font-serif font-bold text-lg text-[#1f1c1b]">100% Ethically Seasoned Timber</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Every mandir is carved exclusively from seasoned North Indian Sheesham (Dalbergia sissoo) and Burmese Teak, naturally moisture-cured for termite and warp resistance over decades.
          </p>
        </div>

        <div className="p-8 rounded-3xl bg-white border border-[#eae5e2] space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#570000] text-[#fdcc87] flex items-center justify-center font-bold">
            <Compass className="w-6 h-6" />
          </div>
          <h3 className="font-serif font-bold text-lg text-[#1f1c1b]">Vastu & Shilpa Shastra Proportions</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Dimensions and mandir layout follow authentic Vastu Shastra principles, ensuring idols rest at an elevated auspicious plane while harmonizing energy in North-East and East directions.
          </p>
        </div>

        <div className="p-8 rounded-3xl bg-white border border-[#eae5e2] space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#570000] text-[#fdcc87] flex items-center justify-center font-bold">
            <Award className="w-6 h-6" />
          </div>
          <h3 className="font-serif font-bold text-lg text-[#1f1c1b]">Master Artisan Heritage</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Every dome Gopuram, jharokha arch, and jaali lattice is chiseled by hereditary master craftsmen whose families have sculpted temple shrines for four generations.
          </p>
        </div>
      </div>

      {/* CTA */}
      <div className="p-8 sm:p-12 rounded-3xl bg-[#2b2422] text-white border border-[#d4af37]/30 text-center space-y-4">
        <h2 className="text-2xl sm:text-3xl font-serif font-bold">Bring a Beautiful Pooja Ghar to Your Home</h2>
        <p className="text-xs sm:text-sm text-stone-300 max-w-xl mx-auto">
          Explore our signature handcrafted mandirs or configure a bespoke temple tailored to your exact pooja room dimensions.
        </p>
        <div className="flex justify-center gap-4 pt-2">
          <Link to="/mandirs" className="px-8 py-3.5 rounded-xl bg-[#fdcc87] text-[#3e0000] text-xs font-bold hover:bg-[#ffe3b3]">
            Explore Collections
          </Link>
          <Link to="/custom-mandir" className="px-6 py-3.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-semibold hover:bg-white/20">
            Create Custom Mandir
          </Link>
        </div>
      </div>
    </div>
  );
};
