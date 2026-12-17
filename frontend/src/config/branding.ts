import { BrandConfig, ShopOwner } from '../types';

export type { BrandConfig, ShopOwner };

export const DEFAULT_SHOP_OWNERS: ShopOwner[] = [
  {
    id: 'owner-1',
    name: 'Dipakbhai Vadgama',
    role: 'Founder & Owner • MFG Wooden Temple',
    experience: 'Since 1996 • Master Wooden Temple Craftsman',
    bio: 'Founder of Akshar Mandir (Since 1996) in Jam Khambhalia, crafting Folding Mandirs, intricate Hand Carving shrines, N.R.I. Special Mandirs, and Custom Designs.',
    image: '/images/mandirs/mandir_royal_sheesham.jpg',
    badge: 'Owner • Since 1996'
  },
  {
    id: 'owner-2',
    name: 'Chirag Vadgama',
    role: 'Co-Owner & Custom Mandir Specialist',
    experience: 'N.R.I. Sp. Mandir & Custom Design Lead',
    bio: 'Leading bespoke mandir design, precision Folding Mandir joinery, and export-ready N.R.I. wooden temples crafted at our Jam Khambhalia workshop.',
    image: '/images/mandirs/mandir_gilded_gopuram.jpg',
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
  footerDescription: 'Manufacturing wooden temples since 1996 — specializing in Folding Mandirs, Hand Carving, N.R.I. Special Mandirs, and Customize Designs from Jam Khambhalia.',
  copyrightText: '© 2026 Akshar Mandir (Since 1996). Handcrafted Wooden Temples by Dipakbhai & Chirag Vadgama.',
  supportPhone: '+91 9998954673',
  contactPhone: '+91 9998954673',
  supportEmail: 'vadgamadipak9696@gmail.com',
  contactEmail: 'vadgamadipak9696@gmail.com',
  workshopLocations: 'Bethak Road, Nr. Rajpoot Samaj Vadi, Jam Khambhalia, Dist. : Devbhoomi Dwarka',
  owners: DEFAULT_SHOP_OWNERS,
  ownersSectionTitle: 'OWNER & CO-OWNER'
};
