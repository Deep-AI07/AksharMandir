import { BrandConfig, ShopOwner } from '../types';

export type { BrandConfig, ShopOwner };

export const DEFAULT_SHOP_OWNERS: ShopOwner[] = [
  {
    id: 'owner-1',
    name: 'Thakarshibhai D. Vadgama',
    role: 'Founder of Akshar Mandir',
    experience: 'Established 1996 • Foundational Woodcraft Legacy',
    bio: 'Visionary founder of Akshar Mandir (Since 1996) in Jam Khambhalia, whose dedication to authentic wooden temple craftsmanship laid the foundation for generations of sacred home mandirs.',
    image: '/images/default-avatar.svg',
    badge: 'Founder • Since 1996'
  },
  {
    id: 'owner-2',
    name: 'Dipakbhai T. Vadgama',
    role: 'Owner • MFG Wooden Temple',
    experience: 'Master Wooden Temple Craftsman • +91 9998954673',
    bio: 'Leading Akshar Mandir workshops in Jam Khambhalia, specializing in Folding Mandirs, traditional Hand Carving shrines, N.R.I. Special Mandirs, and Custom Designs.',
    image: '/images/default-avatar.svg',
    badge: 'Owner'
  },
  {
    id: 'owner-3',
    name: 'Chirag R. Vadgama',
    role: 'Co-Owner • Custom & N.R.I. Mandir Specialist',
    experience: 'Custom Design & Folding Mandir Lead • +91 9898214506',
    bio: 'Spearheading bespoke mandir design, precision Folding Mandir joinery, and export-ready N.R.I. wooden temples crafted at our Jam Khambhalia workshop.',
    image: '/images/default-avatar.svg',
    badge: 'Co-Owner'
  }
];

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  name: 'AKSHAR MANDIR',
  brandName: 'AKSHAR MANDIR',
  tagline: 'MFG Wooden Temple • Since 1996',
  subTagline: 'Folding Mandir • Hand Carving • N.R.I. Sp. Mandir • Customize Design',
  logoUrl: '/images/akshar_mandir_logo.jpg',
  logoAltText: 'Akshar Mandir Logo',
  logoIcon: 'temple',
  primaryColor: '#570000',
  accentColor: '#fdcc87',
  footerDescription: 'Founded by Thakarshibhai D. Vadgama in 1996 — manufacturing Folding Mandirs, Hand Carving temples, N.R.I. Special Mandirs, and Customize Designs from Jam Khambhalia.',
  copyrightText: '© 2026 Akshar Mandir (Since 1996). Founded by Thakarshibhai D. Vadgama • Dipakbhai T. Vadgama & Chirag R. Vadgama.',
  supportPhone: '+91 9998954673',
  secondaryPhone: '+91 9898214506',
  contactPhone: '+91 9998954673',
  supportEmail: 'vadgamadipak9696@gmail.com',
  contactEmail: 'vadgamadipak9696@gmail.com',
  workshopLocations: 'Bethak Road, Nr. Rajpoot Samaj Vadi, Jam Khambhalia, Dist. : Devbhoomi Dwarka',
  owners: DEFAULT_SHOP_OWNERS,
  ownersSectionTitle: 'FOUNDER, OWNER & CO-OWNER'
};
