/** Fictional food receivers used as clearly labelled demo data. No real organisations. */
export interface DemoNgo {
  id: string;
  name: string;
  type: 'Shelter' | 'Community Kitchen' | "Children's Home" | 'Elders Home' | 'Food Bank' | 'NGO' | "Women's Hostel";
  area: string;
  servesPerDay: number;
  hasTransport: boolean;
  needs: string[];
  about: string;
  lat: number;
  lng: number;
  /** Stock photo (Unsplash License), illustrative only. */
  image?: string;
}

export const DEMO_NGOS: DemoNgo[] = [
  {
    id: 'ngo-1',
    image: 'https://images.unsplash.com/photo-1660015154781-9ac182923e02?auto=format&fit=crop&w=800&q=70',
    name: 'Harbor Haven Shelter',
    type: 'Shelter',
    area: 'Koramangala',
    servesPerDay: 120,
    hasTransport: true,
    needs: ['Cooked meals', 'Fruit'],
    about: 'Night shelter offering dinner and breakfast to men and families.',
    lat: 12.9352,
    lng: 77.6245,
  },
  {
    id: 'ngo-2',
    image: 'https://images.unsplash.com/photo-1736240843906-f9e8b782112e?auto=format&fit=crop&w=800&q=70',
    name: 'Asha Community Kitchen',
    type: 'Community Kitchen',
    area: 'Shivajinagar',
    servesPerDay: 200,
    hasTransport: true,
    needs: ['Rice & dal', 'Vegetables'],
    about: 'Cooks one hot lunch a day for daily-wage workers nearby.',
    lat: 12.9857,
    lng: 77.6057,
  },
  {
    id: 'ngo-3',
    image: 'https://images.unsplash.com/photo-1617878227827-8360231f7f03?auto=format&fit=crop&w=800&q=70',
    name: "Little Sprouts Children's Home",
    type: "Children's Home",
    area: 'Jayanagar',
    servesPerDay: 60,
    hasTransport: false,
    needs: ['Milk', 'Bread', 'Fruit'],
    about: 'Home for 30 children aged 4 to 16, three meals a day.',
    lat: 12.925,
    lng: 77.5938,
  },
  {
    id: 'ngo-4',
    image: 'https://images.unsplash.com/photo-1511684344724-cda927f1ba0e?auto=format&fit=crop&w=800&q=70',
    name: 'Sandhya Elders Home',
    type: 'Elders Home',
    area: 'Malleshwaram',
    servesPerDay: 45,
    hasTransport: false,
    needs: ['Soft cooked meals', 'Curd'],
    about: 'Residential care for older adults, prefers mild vegetarian food.',
    lat: 13.0035,
    lng: 77.5709,
  },
  {
    id: 'ngo-5',
    image: 'https://images.unsplash.com/photo-1774025967891-b4ed833e57ac?auto=format&fit=crop&w=800&q=70',
    name: 'Nammura Night Shelter',
    type: 'Shelter',
    area: 'Majestic',
    servesPerDay: 150,
    hasTransport: true,
    needs: ['Cooked meals'],
    about: 'Open-door shelter near the bus stand for people without homes.',
    lat: 12.9767,
    lng: 77.5713,
  },
  {
    id: 'ngo-6',
    image: 'https://images.unsplash.com/photo-1593113616828-6f22bca04804?auto=format&fit=crop&w=800&q=70',
    name: 'Seva Setu Food Bank',
    type: 'Food Bank',
    area: 'Yeshwanthpur',
    servesPerDay: 300,
    hasTransport: true,
    needs: ['Packaged staples', 'Oil', 'Atta'],
    about: 'Collects dry rations and shares them with partner families weekly.',
    lat: 13.0285,
    lng: 77.5401,
  },
  {
    id: 'ngo-7',
    image: 'https://images.unsplash.com/photo-1628717341663-0007b0ee2597?auto=format&fit=crop&w=800&q=70',
    name: 'Hasiru Hands Trust',
    type: 'NGO',
    area: 'Whitefield',
    servesPerDay: 90,
    hasTransport: true,
    needs: ['Cooked meals', 'Snacks'],
    about: 'Runs evening meals for construction-site families.',
    lat: 12.9698,
    lng: 77.75,
  },
  {
    id: 'ngo-8',
    image: 'https://images.unsplash.com/photo-1509763988163-d54b5f5d5b67?auto=format&fit=crop&w=800&q=70',
    name: "Ujjwala Women's Hostel",
    type: "Women's Hostel",
    area: 'HSR Layout',
    servesPerDay: 70,
    hasTransport: false,
    needs: ['Vegetables', 'Bread'],
    about: 'Safe housing for working women and their young children.',
    lat: 12.9116,
    lng: 77.6474,
  },
];
