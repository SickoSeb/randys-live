/* =====================================================================
   RANDY'S PIZZA – DATEN FÜR DAS DIGITALE MENÜBOARD
   Preise in Euro. Hier ändern = Board ändert sich sofort (Seite neu laden).
   Stand: Online-Shop randys-pizza.de (Lightspeed), 11.10.2026 · Ehrenpizzen Dezember (Winterzauber) 01.12.2026
   ===================================================================== */
window.RANDY = {
  info: {
    phone: '05073 6753671',
    web: 'www.randys-pizza.de',
    insta: '@randys.pizza',
    instaFollower: '1.787',
    address: 'Im Nettelfelde 1 · 29690 Lindwedel',
    hours: 'Mo – Fr 11 – 21 Uhr · Sa – So 14 – 21 Uhr',
    openFrom: 11, openTo: 21, openFromWe: 14,
    boardOn: 10 + 50 / 60, boardOnWe: 13 + 50 / 60, boardOff: 21.5,
    closedDays: '24.12., 25.12., 26.12., 31.12., 01.01.',
    ehrenMonth: 'Dezember',
    googleRating: '4,8',
    googleCount: '151',
    sizes: ['20 cm', '26 cm', '32 cm'],
    lite: 'auto' // Sebastian 09.12.2026: Leistung runter; weniger Partikel, sobald die Bildrate einbricht (vorher 'nein' seit 13.11.)
  },

  // Ehrenpizzen Dezember = Winterzauber (Randy und Sandy). Zutaten: Produktliste_Randys, Blatt Ehrenpizza
  // (Rudolfs Hackfleisch / Rudolfs Haehnchen). Preise laut Flyer Dezember 2026. Herbstliebe (November) ist raus.
  winterMonth: 'Dezember',
  winter: [
    { id: 'winter_randy', name: 'Randy’s Winterzauber', figur: 'Randy', img: 'p/w2', desc: 'Bratensoße, Käse, Rinderhackfleisch, Rotkohl, rote Zwiebeln, Röstzwiebeln, Bratensoße als Topping', prices: [9.90, 12.90, 15.90], tag: 'Nur im Dezember' },
    { id: 'winter_sandy', name: 'Sandy’s Winterzauber', figur: 'Sandy', img: 'p/w1', desc: 'Bratensoße, Käse, Hähnchenstreifen, Rotkohl, rote Zwiebeln, Röstzwiebeln, Bratensoße als Topping', prices: [9.90, 12.90, 15.90], tag: 'Nur im Dezember' }
  ],

  // Ehrenpizza des Monats (im Dezember: die beiden Winterzauber oben)
  ehrenpizza: null,

  bestof: [
    { id: 'hawaii', name: 'Hawaii', img: 'p/08', prices: [8.50, 11.50, 14.50], desc: 'Tomatensoße & Käse, Schinken, Ananas', tag: 'Best of' },
    { id: 'hotdog', name: 'Hot Dog', img: 'p/09', prices: [10.80, 13.70, 15.50], desc: 'Tomatensoße & Käse, Hot-Dog-Soße, Hot-Dog-Würstchen, Gurken, Röstzwiebeln', tag: 'Best of' },
    { id: 'diablo', name: 'Diablo', img: 'p/10', prices: [8.50, 11.50, 14.90], desc: 'Tomatensoße & Käse, Salami, Zwiebeln, Jalapeños', tag: 'Hot' },
    { id: 'fajita', name: 'Chicken Fajita', img: 'p/11', prices: [9.80, 12.70, 15.50], desc: 'Tomatensoße & Käse, Hähnchenstreifen, Zwiebeln, Paprika, Chili-Mayo', tag: 'Best of' },
    { id: 'mexico', name: 'Viva la México', img: 'p/12', prices: [9.80, 12.70, 15.50], desc: 'Tomatensoße & Käse, Hähnchenstreifen, Zwiebeln, Petersilien-Pesto', tag: 'Best of' },
    { id: 'gyros', name: 'Gyros', img: 'p/13', prices: [10.80, 13.70, 15.50], desc: 'Tzatziki & Käse, Gyros, Zwiebeln, Feta', tag: 'Best of' },
    { id: 'yukon', name: 'Yukon', img: 'p/14', prices: [10.80, 13.70, 16.50], desc: 'Tomatensoße & Käse, Hollandaise, Lachs, Tasty-Tomaten, Spinat', tag: 'Premium' },
    { id: 'peperoni', name: 'Peperoni Love', img: 'p/15', prices: [8.50, 11.50, 14.90], desc: 'Tomatensoße & Käse, doppelte Peperoni-Salami', tag: 'Kundenliebling' },
    { id: 'meatlover', name: 'Meat Lover', img: 'p/16', prices: [9.80, 12.70, 15.50], desc: 'Tomatensoße & Käse, Schinken, Salami, Bacon, Zwiebeln', tag: 'Fleisch-Power' },
    { id: 'popeye', name: 'Popeye', img: 'p/17', prices: [9.80, 12.70, 15.50], desc: 'Tomatensoße & Käse, Feta, Tasty-Tomaten, Spinat', tag: 'Veggie' }
  ],

  classics: [
    { id: 'capo', name: 'Classic Capo', img: 'p/18', prices: [5.90, 7.90, 10.90], desc: 'Tomatensoße & Käse', tag: 'Preishit' },
    { id: 'salami', name: 'Salami Blaze', img: 'p/19', prices: [7.20, 9.50, 12.70], desc: 'Tomatensoße & Käse, Salami', tag: 'Bestseller' },
    { id: 'hogwild', name: 'Hog Wild', img: 'p/20', prices: [7.20, 9.50, 12.70], desc: 'Tomatensoße & Käse, Schinken', tag: 'Classic' },
    { id: 'shroom', name: 'Shroom Town', img: 'p/21', prices: [7.20, 9.50, 12.70], desc: 'Tomatensoße & Käse, Champignons', tag: 'Veggie' },
    { id: 'outlaw', name: 'Outlaw BBQ', img: 'p/22', prices: [12.10, 15.30, 19.10], desc: 'BBQ-Soße & Käse, Rinderhack, Bacon, Zwiebeln, Mais', tag: 'Classic' },
    { id: 'corny', name: 'Corny Chicken', img: 'p/23', prices: [12.10, 15.30, 19.10], desc: 'Hollandaise & Käse, Hähnchenstreifen, Brokkoli, Mais', tag: 'Einzigartig' },
    { id: 'seafarer', name: 'Seafarer’s Slice', img: 'p/24', prices: [9.80, 12.70, 15.50], desc: 'Tomatensoße & Käse, Thunfisch, Zwiebeln, Feta', tag: 'Protein-Plus' },
    { id: 'cheese', name: 'Cheese Overload', img: 'p/25', prices: [9.80, 12.70, 15.50], desc: 'Tomatensoße, Mozzarella, Gouda, Cheddar, Feta', tag: 'Veggie' },
    { id: 'seasons', name: 'Four Seasons Feast', img: 'p/26', prices: [12.10, 15.30, 19.10], desc: 'Tomatensoße & Käse, Salami, Schinken, Champignons, Paprika', tag: 'Classic' },
    { id: 'ranch', name: 'Ranch Garden', img: 'p/27', prices: [11.80, 14.70, 17.50], desc: 'Tomatensoße & Käse, Brokkoli, Tasty-Tomaten, Paprika, Mais, Spinat', tag: 'Veggie' },
    { id: 'tomato', name: 'Tomato & Leaf', img: 'p/28', prices: [8.50, 11.50, 14.90], desc: 'Tomatensoße & Käse, Tasty-Tomaten, Rucola, Parmesan', tag: 'Geschmack pur' }
  ],

  // Liefergebiet: 15 Fahrkilometer ab Im Nettelfelde 1, angeschnittene Orte komplett
  delivery: { min: 19.95, km: 15, people: '≈ 30.000', places: 39, groups: [
    ['Lindwedel', ['Lindwedel', 'Hope', 'Bahnhof Hope', 'Adolfsglück']],
    ['Schwarmstedt', ['Schwarmstedt', 'Bothmer', 'Grindau']],
    ['Essel', ['Essel', 'Engehausen']],
    ['Buchholz (Aller)', ['Buchholz (Aller)', 'Marklendorf', 'Auf der Heide']],
    ['Gilten', ['Norddrebber']],
    ['Wedemark', ['Berkhof', 'Hoheheide', 'Sprockhof', 'Plumhof', 'Elze', 'Bennemühlen', 'Hellendorf', 'Bestenbostel', 'Oegenbostel', 'Meitze', 'Gailhof', 'Mellendorf', 'Brelingen', 'Dudenbostel', 'Rodenbostel']],
    ['Burgwedel', ['Mohmühle']],
    ['Neustadt a. Rbge.', ['Vesbeck', 'Esperke', 'Warmeloh', 'Helstorf', 'Niedernstöcken', 'Dinstorf', 'Mandelsloh', 'Brase', 'Amedorf', 'Stöckendrebber']]
  ] },
  // Mittagsmenü
  lunch: { price: 6.50, text: '20er Pizza + Getränk', time: 'Mo – Fr 11 – 14 Uhr', drink: '0,33 l',
    // Beispiel-Menüs für die Werbung – Werte aus Randy’s Nährwerttabelle (Pizza 20 cm + Getränk 0,33 l)
    pairs: [
      { pizza: 'seafarer', drink: 'Coca-Cola Zero', dimg: 'c/47', kcal: 988, protein: 45.6, save: 'Cola Zero statt Cola: 137 kcal weniger' },
      { pizza: 'capo', drink: 'Coca-Cola Zero', dimg: 'c/47', kcal: 840, protein: 37.1, save: 'Cola Zero statt Cola: 137 kcal weniger' }
    ] },
  // Team-Abo (aus dem Flyer)
  teamabo: {
    text: 'Glückliche Mitarbeiter, null Aufwand. Wir liefern jede Woche pünktlich zum festen Termin – ins Büro, in die Werkstatt oder auf die Baustelle.',
    abos: [
      { name: 'Mittags-Abo', sub: '20er Pizza + Getränk je Menü', packs: [ { n: 5, price: 32.00, was: 32.50 }, { n: 10, price: 62.50, was: 65.00, hot: true, save: 2.50 }, { n: 20, price: 124.00, was: 130.00 } ] },
      { name: 'Feierabend-Abo', sub: '26er Pizza + Getränk je Menü', packs: [ { n: 5, price: 64.50, was: 69.50 }, { n: 10, price: 119.00, was: 139.00, hot: true, save: 20.00 }, { n: 20, price: 237.00, was: 278.00 } ] }
    ],
    bullets: ['Lieferung frei Haus', 'Fester Tag & Uhrzeit', 'Jede Woche andere Sorten', 'Wöchentlich abgerechnet', '4 Wochen Kündigungsfrist', 'Rechnung auf die Firma']
  },

  // Echte Pizza-Videos je Sorte (Datei liegt in clips/). Beispiel: hawaii: { src: 'kling_hawaii', len: 5 }
  pizzaClips: {},

  halfhalf: { img: 'p/73', text: 'Zwei Sorten. Zwei halbe Preise. Eine Pizza.', sub: 'Aus allen 21 Pizzen frei kombinierbar' },
  makeyourown: { prices: [6.90, 8.90, 11.90], text: 'Größe + Soße wählen, dann Toppings nach Wahl',
    // Preise oben = inkl. Pflicht-Grundsauce. Aufpreise laut Flyer:
    sauce: 1.00, veg: [1.30, 1.60, 1.80], meat: [1.90, 2.20, 2.40], extraCheese: 1.50 },

  menus: [
    { id: 'kids', name: 'Kids Menü', img: 'x/02', price: 8.50, items: ['1× Pizza 20 cm', '1× Capri-Sun 0,2 l', '1× kleine Überraschung'] },
    { id: 'sweetsingle', name: 'Sweet Single', img: 'x/03', price: 14.90, items: ['1× Pizza 26 cm', '1× Getränk 0,33 l', '1× Snack nach Wahl'] },
    { id: 'single', name: 'Single Menü', img: 'x/04', price: 19.90, items: ['1× Pizza 26 cm', '1× Getränk 0,33 l', '1× Minis inkl. Dip oder Garden-Salat'] },
    { id: 'netflix', name: 'Netflix & Chill', img: 'x/05', price: 24.90, items: ['2× Pizza 26 cm', '2× Getränk 0,33 l (alkoholfrei)', '2× Snack nach Wahl'] },
    { id: 'maedels', name: 'Mädelsabend', img: 'x/06', price: 29.90, badge: ['Spar-Tipp', 'mind. 4,70 €'], items: ['2× Pizza 26 cm', '2× Hugo Bianco oder Rosato 0,2 l', '2× Minis inkl. Dip oder Garden-Salat'] },
    { id: 'maenner', name: 'Männerabend', img: 'x/07', price: 39.90, badge: ['Größte Ersparnis', 'mind. 7,70 €'], items: ['2× Pizza 32 cm', '4× Bier 0,5 l', '2× Minis inkl. Dip oder Garden-Salat'] }
  ],

  minis: [
    { name: 'Minis Natur', img: 'x/29', price: 4.00, desc: 'Außen goldbraun, innen herrlich fluffig' },
    { name: 'Minis Käse', img: 'x/30', price: 5.00, desc: 'Außen knusprig, innen voller Käse' },
    { name: 'Minis Salami & Käse', img: 'x/31', price: 5.00, desc: 'Würzige Salami trifft geschmolzenen Käse' },
    { name: 'Minis Schinken & Käse', img: 'x/32', price: 5.00, desc: 'Der Klassiker, frisch gefüllt' },
    { name: 'Minis Bacon & Käse', img: 'x/33', price: 5.00, desc: 'Knuspriger Bacon, kräftig gefüllt' },
    { name: 'Minis Thunfisch & Käse', img: 'x/34', price: 5.00, desc: 'Herzhafter Thunfisch mit Käse' }
  ],
  dipPrice: 1.90,
  dips: [
    { name: 'Knoblauch', img: 'x/35' }, { name: 'Chili Cheese', img: 'x/36' }, { name: 'Barbecue', img: 'x/37' },
    { name: 'Petersilien-Pesto', img: 'x/38' }, { name: 'American', img: 'x/39' }, { name: 'Chili-Mayo', img: 'x/40' },
    { name: 'Hollandaise', img: 'x/41' }, { name: 'Hot Dog', img: 'x/42' }, { name: 'Tzatziki', img: 'x/43' },
    { name: 'Sour Cream', img: 'x/44' }, { name: 'Birnenmus', img: 'x/45', month: 'November' }
  ],
  drinks: [
    { name: 'Coca-Cola', size: '0,33 l', img: 'x/46', price: 2.50 }, { name: 'Coca-Cola Zero', size: '0,33 l', img: 'x/47', price: 2.50 },
    { name: 'Fanta', size: '0,33 l', img: 'x/48', price: 2.50 }, { name: 'Sprite', size: '0,33 l', img: 'x/49', price: 2.50 },
    { name: 'Mineralwasser', size: '0,5 l', img: 'x/50', price: 2.50 }, { name: 'Paulaner Spezi', size: '0,33 l', img: 'x/51', price: 2.50 },
    { name: 'Red Bull', size: '0,25 l', img: 'x/52', price: 2.50 }, { name: 'Capri-Sun Kirsch', size: '0,2 l', img: 'x/53', price: 1.90 },
    { name: 'Capri-Sun Orange', size: '0,2 l', img: 'x/54', price: 1.90 }, { name: 'Gilde Pilsener', size: '0,5 l', img: 'x/55', price: 3.50 },
    { name: 'Hugo Bianco', size: '0,2 l', img: 'x/56', price: 3.50 }, { name: 'Hugo Rosato', size: '0,2 l', img: 'x/57', price: 3.50 }
  ],
  salads: [
    { name: 'Randy’s Garden', img: 'x/58', price: 5.90, desc: 'Eisbergsalat, Tasty-Tomaten, Mais, Zwiebeln, Croûtons' },
    { name: 'Randy’s Caesar', img: 'x/59', price: 7.90, desc: 'Eisbergsalat, Tasty-Tomaten, Caesar-Dressing, Parmesan, Croûtons' },
    { name: 'Randy’s Chef', img: 'x/60', price: 7.90, desc: 'Eisbergsalat, Tasty-Tomaten, Feta, Paprika, Zwiebeln, Schinken, Käse, Petersilien-Pesto, Knoblauch-Mayo' },
    { name: 'Randy’s Tuna', img: 'x/61', price: 7.90, desc: 'Eisbergsalat, Tasty-Tomaten, Thunfisch, Zwiebeln, Paprika' },
    { name: 'Randy’s Cluck', img: 'x/62', price: 7.90, desc: 'Eisbergsalat, Tasty-Tomaten, Hähnchenstreifen, Mais, Paprika, American-Dressing' }
  ],
  snacks: [
    { name: 'Chipsfrisch Ungarisch', size: '40 g', img: 'x/63', price: 1.00 }, { name: 'Pringles Sweet Paprika', size: '40 g', img: 'x/64', price: 1.00 },
    { name: 'Pringles Sour Cream', size: '40 g', img: 'x/65', price: 1.00 }, { name: 'Pringles Original', size: '40 g', img: 'x/66', price: 1.00 },
    { name: 'M&M’s Crispy', size: '', img: 'x/67', price: 1.00 }, { name: 'M&M’s Peanut', size: '', img: 'x/68', price: 1.00 },
    { name: 'M&M’s Chocolate', size: '', img: 'x/69', price: 1.00 }
  ],
  hotsauce: [
    { name: 'Bird Eye', size: '100 ml', img: 'x/70', price: 5.90, desc: 'Feurig & direkt' },
    { name: 'Red Habanero', size: '100 ml', img: 'x/71', price: 5.90, desc: 'Fruchtig & intensiv' }
  ],

  // Echte Google-Bewertungen (Google Maps, Randy´s Pizza Lindwedel)
  reviews: [
    { name: 'Marc H.', text: 'IHR HABT EINEN NEUEN STAMMGAST! Die Peperoni Love ist genau das, was man braucht. Das Highlight sind aber die Pizzabrötchen.' },
    { name: 'Kjell D.', text: 'Angemessene Preise, super nettes Personal und brutal gute Pizzen. Sind extra aus Hannover hierher gekommen und würden das immer wieder machen.' },
    { name: 'Josi', text: 'Mein absolutes Highlight sind die Pizzabrötchen mit dem Knoblauch-Dip. Außen schön knusprig, innen weich – der Dip ist einfach unschlagbar!' },
    { name: 'Joachim L.', text: '7 Sorten Pizza für unsere Party, pünktlich und heiß angekommen und alle superlecker! Sehr gerne wieder!' },
    { name: 'Thomas I.', text: 'Die Pizza ist immer pünktlich fertig und schmeckt richtig gut. Super Service und immer freundlich vor Ort.' }
  ],

  // Verkaufsschlager laut Online-Shop
  bestseller: ['Sweet Single Menü', 'Randy’s Caesar', 'Netflix & Chill', 'Oktoberfest Pizza', 'Single Menü']
};
