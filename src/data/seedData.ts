import type { BusinessSettings, Colony, Product } from '../types';

export const HERO_IMAGE_URL = '/src/assets/images/hero_fresh_sabzi_1796386101395.jpg';

const svgDataUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const CORIANDER_SVG = svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
  <rect width="400" height="300" fill="#F5F3EE"/>
  <circle cx="200" cy="145" r="95" fill="#DCFCE7"/>
  <path d="M200 225c-8-42-22-78-48-105M200 225c0-48 4-88 18-118M200 225c16-38 38-70 64-92" stroke="#15803D" stroke-width="6" stroke-linecap="round" fill="none"/>
  <circle cx="145" cy="112" r="24" fill="#16A34A"/>
  <circle cx="168" cy="96" r="20" fill="#22C55E"/>
  <circle cx="215" cy="95" r="26" fill="#15803D"/>
  <circle cx="242" cy="115" r="22" fill="#16A34A"/>
  <circle cx="268" cy="134" r="20" fill="#22C55E"/>
  <rect x="175" y="198" width="50" height="14" rx="7" fill="#B45309"/>
</svg>`);

const LEMON_SVG = svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
  <rect width="400" height="300" fill="#F5F3EE"/>
  <circle cx="200" cy="150" r="95" fill="#FEF9C3"/>
  <ellipse cx="168" cy="158" rx="54" ry="42" transform="rotate(-18 168 158)" fill="#FACC15"/>
  <ellipse cx="238" cy="146" rx="52" ry="40" transform="rotate(14 238 146)" fill="#EAB308"/>
  <circle cx="238" cy="146" r="30" fill="#FEF08A"/>
  <path d="M180 105c18-16 42-14 54 4-20 12-40 10-54-4z" fill="#16A34A"/>
</svg>`);

export const SAMPLE_COLONIES: Colony[] = [
  {
    id: 'bahria-town-phase-4',
    nameEn: 'Bahria Town Phase 4',
    nameUr: 'بحریہ ٹاؤن فیز 4',
    slug: 'bahria-town-phase-4',
    city: 'Rawalpindi / Islamabad',
    defaultLat: 33.5495,
    defaultLng: 73.1243,
    active: true,
  },
];

export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'tomato',
    nameEn: 'Tomato (Desi)',
    nameUr: 'ٹماٹر',
    category: 'everyday',
    pricePerUnit: 140,
    unit: 'kg',
    inStock: true,
    imageUrl: '/src/assets/images/veg_tomato_1796386101675.jpg',
    sortOrder: 1,
  },
  {
    id: 'onion',
    nameEn: 'Red Onion (Pyaz)',
    nameUr: 'پیاز',
    category: 'everyday',
    pricePerUnit: 160,
    unit: 'kg',
    inStock: true,
    imageUrl: '/src/assets/images/veg_onion_1796386101512.jpg',
    sortOrder: 2,
  },
  {
    id: 'potato',
    nameEn: 'Potato (Aloo)',
    nameUr: 'آلو',
    category: 'root',
    pricePerUnit: 110,
    unit: 'kg',
    inStock: true,
    imageUrl: '/src/assets/images/veg_potato_1796386101422.jpg',
    sortOrder: 3,
  },
  {
    id: 'spinach',
    nameEn: 'Fresh Spinach (Palak)',
    nameUr: 'پالک',
    category: 'leafy',
    pricePerUnit: 60,
    unit: 'bunch',
    inStock: true,
    imageUrl: '/src/assets/images/veg_spinach_1796386101525.jpg',
    sortOrder: 4,
  },
  {
    id: 'okra',
    nameEn: 'Okra (Bhindi)',
    nameUr: 'بھنڈی',
    category: 'seasonal',
    pricePerUnit: 220,
    unit: 'kg',
    inStock: true,
    imageUrl: '/src/assets/images/veg_okra_1796386102471.jpg',
    sortOrder: 5,
  },
  {
    id: 'green-chilli',
    nameEn: 'Green Chilli (Hari Mirch)',
    nameUr: 'ہری مرچ',
    category: 'herbs',
    pricePerUnit: 280,
    unit: 'kg',
    inStock: true,
    imageUrl: '/src/assets/images/veg_okra_1796386102471.jpg',
    sortOrder: 6,
  },
  {
    id: 'coriander',
    nameEn: 'Fresh Coriander (Dhania)',
    nameUr: 'ہرا دھنیا',
    category: 'herbs',
    pricePerUnit: 40,
    unit: 'bunch',
    inStock: true,
    imageUrl: CORIANDER_SVG,
    sortOrder: 7,
  },
  {
    id: 'lemon',
    nameEn: 'Fresh Lemon (Leemo)',
    nameUr: 'لیموں',
    category: 'herbs',
    pricePerUnit: 180,
    unit: 'dozen',
    inStock: true,
    imageUrl: LEMON_SVG,
    sortOrder: 8,
  },
];

export const DEFAULT_SETTINGS: BusinessSettings = {
  businessNameEn: 'TazaSabzi',
  businessNameUr: 'تازہ سبزی',
  whatsappNumber: '923001234567',
  deliveryFee: 50,
  freeDeliveryAbove: 1200,
};
