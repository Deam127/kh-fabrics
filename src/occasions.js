/**
 * Occasion hubs. General sewing guidance only — no claims about specific stock or prices.
 * `categories` are catalogue slugs whose products are shown on the hub.
 */
export const OCCASIONS = [
  {
    slug: 'matric-dance', name: 'Matric Dance', season: 'Peak season: July – October', pattern: 'lace',
    tagline: 'Make the entrance they’ll talk about for years.',
    intro: 'From fitted mermaid gowns to flowing A-lines, the right fabric makes the dress. Bring your designer’s sketch or your inspiration photos and we’ll help you choose fabric, lining and finishings in one visit.',
    categories: ['sequins-beaded', 'satin-taffeta', 'bridal-lace', 'tulle-netting', 'chiffons-crepes-satins'],
    tips: [
      ['Start early', 'Dressmakers get fully booked from July. Choose your fabric 8–10 weeks before the dance so there is time for fittings.'],
      ['Think about drape', 'Satin and crepe skim the body; tulle and organza add volume; beaded lace makes a statement bodice.'],
      ['Don’t forget the inside', 'Lining, boning, invisible zips, hooks and eyes and horsehair braid for hems all come from our haberdashery wall.'],
    ],
    faq: [
      ['How much fabric do I need for a matric dance dress?', 'Most full-length gowns need 3–5 metres of main fabric, and more for big skirts, trains or 112 cm-wide fabric. Use our fabric calculator or bring your pattern in and we will work it out with you.'],
      ['Can I bring my dressmaker’s sketch?', 'Yes, please do. It helps us suggest fabrics with the right weight and stretch.'],
    ],
  },
  {
    slug: 'weddings', name: 'Weddings & Bridal', season: 'All year', pattern: 'lace',
    tagline: 'Lace, tulle and satin for the most important dress you’ll ever make.',
    intro: 'Corded and beaded laces, soft tulle for veils and petticoats, and satins with a beautiful hand. For the bride, the bridal party and the mothers of the couple.',
    categories: ['bridal-lace', 'tulle-netting', 'satin-taffeta', 'sequins-beaded'],
    tips: [
      ['See lace in daylight', 'Ivory, champagne and white look very different under shop lights. We’re happy to take a swatch outside with you.'],
      ['Order a little extra', 'Lace motifs are often cut out and appliquéd — an extra half-metre gives your dressmaker room to place them beautifully.'],
      ['Match the bridal party', 'Bring a swatch of the main colour and we’ll help coordinate bridesmaids, ties and décor.'],
    ],
    faq: [
      ['Can I get a swatch of bridal lace?', 'Yes. Add it to your swatch list on the product page, or ask us in store.'],
      ['How much tulle do I need for a veil?', 'A fingertip veil typically needs about 2–3 m of 150 cm+ tulle; a cathedral veil 4–5 m.'],
    ],
  },
  {
    slug: 'traditional-wear', name: 'Traditional Wear', season: 'Weddings, imbeleko, heritage month & festivals', pattern: 'print',
    tagline: 'Shweshwe, African prints, umbhaco and braid trims.',
    intro: 'Celebrate in style. Whether you’re dressing for umgidi, a traditional wedding or Heritage Day, we stock prints, plains and the braid and bead trims that finish traditional garments.',
    categories: ['traditional-prints', 'trims', 'beads-embellishments', 'jacquards-brocades'],
    tips: [
      ['Wash shweshwe first', 'Genuine shweshwe has a starch finish that softens after washing and can shrink slightly, so pre-wash before cutting.'],
      ['Plan the trims', 'Black braid and beadwork are what make umbhaco pieces. Measure the hem and borders so you buy enough in one go.'],
      ['Matching outfits', 'Dressing a family or a wedding party? Tell us how many people and we’ll help work out total metres.'],
    ],
    faq: [
      ['Do you have umbhaco fabric and braid?', 'Ask us in store or on WhatsApp — stock varies, and we’ll tell you what is on the shelf this week.'],
      ['How much fabric for a traditional dress?', 'Usually 3–6 metres depending on the style and skirt fullness. Our fabric calculator gives a quick estimate.'],
    ],
  },
  {
    slug: 'home-makeover', name: 'Home Makeover', season: 'Any time — especially before the festive season', pattern: 'stripe',
    tagline: 'Curtains, upholstery and cushions that change a room.',
    intro: 'New curtains and re-covered furniture make a room feel brand new for a fraction of the cost of new furniture. Choose from curtaining, sheers, blockouts and hard-wearing upholstery fabrics.',
    categories: ['blockout-thermal', 'sheers-voiles', 'decorative-curtaining', 'velvets', 'printed-upholstery'],
    tips: [
      ['Layer sheers and curtains', 'A sheer for daytime privacy plus a lined curtain for evenings is the most flexible combination.'],
      ['Check the rub count', 'For sofas used every day, choose upholstery rated 30 000+ rubs. Ask us for the rating on any fabric.'],
      ['Try it on screen', 'Use our room visualiser to see a fabric as curtains or on a sofa before you buy.'],
    ],
    faq: [
      ['Do you make curtains to measure?', 'Yes — see Curtains & Blinds to request a quote.'],
      ['How much fabric to re-cover a couch?', 'Roughly 6–8 m for an armchair-plus-cushions, 8–10 m for a two-seater and 10–14 m for a three-seater in 140 cm fabric.'],
    ],
  },
];

export const occasionBySlug = (slug) => OCCASIONS.find((o) => o.slug === slug);
