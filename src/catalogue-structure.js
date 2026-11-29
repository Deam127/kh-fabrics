/**
 * Department → subcategory tree for the catalogue.
 * Modelled on how the strongest South African fabric retailers organise their ranges
 * (Metro Lifestyle, Fiona's Fabrics, Fabric8), adapted to what K & H stocks.
 * `range` is shown on department pages so a department is useful before every
 * individual item has been captured — haberdashery especially.
 */
export const CATALOGUE = [
  {
    name: 'Dress Fabrics', slug: 'dress-fabrics', pattern: 'print',
    blurb: 'Prints, jacquards, viscose, poplin, stretch and knits for every season.',
    children: [
      ['Prints & Viscose', 'prints-viscose', 'Printed viscose, rayon and soft prints for dresses, tops and kaftans.'],
      ['Jacquards & Brocades', 'jacquards-brocades', 'Structured TRS jacquards and brocades for tailored pieces.'],
      ['Cottons & Poplin', 'cottons-poplin', 'Poplin, cotton prints, anglaise and muslin.'],
      ['Stretch & Knits', 'stretch-knits', 'Stretch cotton, DTY brushed knits, jersey and scuba.'],
      ['Chiffons, Crepes & Satins', 'chiffons-crepes-satins', 'Flowing chiffon, crepe and satin.'],
      ['Traditional & African Prints', 'traditional-prints', 'Shweshwe, Ankara / wax prints and traditional fabrics.'],
      ['Linings', 'linings', 'Dress linings, taffeta lining and polyester lining.'],
      ['Winter Fabrics', 'winter-fabrics', 'Polar fleece, melton, minky and warm knits.'],
    ],
  },
  {
    name: 'Bridal & Occasion', slug: 'bridal-occasion', pattern: 'lace',
    blurb: 'Corded and beaded lace, tulle, satin and sequins for the big day.',
    children: [
      ['Bridal Lace', 'bridal-lace', 'Corded, beaded and embroidered lace.'],
      ['Tulle & Netting', 'tulle-netting', 'Soft tulle, bridal netting and veiling.'],
      ['Satin & Taffeta', 'satin-taffeta', 'Duchess satin, bridal satin and taffeta.'],
      ['Sequins & Beaded', 'sequins-beaded', 'Sequinned and beaded fabrics for evening and matric dance.'],
    ],
  },
  {
    name: 'Upholstery', slug: 'upholstery', pattern: 'velvet',
    blurb: 'Velvets, printed upholstery and heavy-weight weaves built to last.',
    children: [
      ['Velvets', 'velvets', 'Upholstery velvet in rich, durable colours.'],
      ['Printed & Woven Upholstery', 'printed-upholstery', 'Patterned and textured upholstery fabrics.'],
      ['Canvas & Outdoor', 'canvas-outdoor', 'Canvas, duck and outdoor-rated fabrics.'],
      ['Foam & Batting', 'foam-batting', 'Foam cut to size, wadding and batting.'],
    ],
  },
  {
    name: 'Curtaining', slug: 'curtaining', pattern: 'stripe',
    blurb: 'Blockouts, sheers, voiles and decorative curtain fabrics by the metre.',
    children: [
      ['Blockout & Thermal', 'blockout-thermal', 'Light-blocking and thermal curtain fabrics.'],
      ['Sheers & Voiles', 'sheers-voiles', 'Plain, textured and embroidered sheers.'],
      ['Decorative Curtaining', 'decorative-curtaining', 'Extra-wide 280 cm and patterned curtain fabrics.'],
      ['Curtain Linings', 'curtain-linings', 'Standard, blockout and thermal linings.'],
    ],
  },
  {
    name: 'Blinds', slug: 'blinds', pattern: 'slat',
    blurb: 'Roller, venetian and vertical blinds made to your window.',
    range: 'All blinds are made to measure. Ask for a free quote — we can measure on site.',
    children: [
      ['Roller Blinds', 'roller-blinds', 'Blockout, light-filtering and screen rollers.'],
      ['Venetian Blinds', 'venetian-blinds', 'Aluminium and wood-look venetians.'],
      ['Vertical Blinds', 'vertical-blinds', 'Ideal for sliding doors and wide windows.'],
    ],
  },
  {
    name: 'Curtain Accessories', slug: 'curtain-accessories', pattern: 'weave',
    blurb: 'Tracks, rods, tapes, hooks and finishing touches.',
    children: [
      ['Tracks & Rods', 'tracks-rods', 'Curtain tracks, rods, brackets and finials.'],
      ['Tapes, Hooks & Rings', 'tapes-hooks', 'Pencil-pleat and eyelet tape, hooks, gliders and rings.'],
      ['Tie-backs & Holdbacks', 'tie-backs', 'Tassels, tie-backs and holdbacks.'],
    ],
  },
  {
    name: 'Haberdashery', slug: 'haberdashery', pattern: 'dots',
    blurb: 'Buttons, zips, threads, trims, elastics and every notion in between.',
    range: 'Our haberdashery wall carries thousands of small items — it is quicker to ask than to list them all. Send us a photo on WhatsApp and we will match it.',
    children: [
      ['Buttons', 'buttons', 'Shirt, coat, shank, pearl, wooden, metal and novelty buttons in every size.'],
      ['Zips', 'zips', 'Invisible, nylon, metal and open-ended zips, plus zip by the metre.'],
      ['Threads', 'threads', 'Sewing, overlocker, embroidery and heavy-duty threads.'],
      ['Elastics', 'elastics', 'Flat, braided, knitted, shirring and waistband elastic.'],
      ['Ribbons, Trims & Lace Trims', 'trims', 'Satin and grosgrain ribbon, braid, fringe, pom-pom and lace trims.'],
      ['Interfacing & Fusing', 'interfacing', 'Woven and non-woven fusing, Vilene and stabilisers.'],
      ['Fasteners', 'fasteners', 'Hooks & eyes, press studs, Velcro, eyelets and buckles.'],
      ['Beads & Embellishments', 'beads-embellishments', 'Beads, sequins, diamanté, appliqués and motifs.'],
      ['Needles, Pins & Tools', 'needles-tools', 'Hand and machine needles, pins, scissors, tape measures and chalk.'],
      ['Wool & Knitting', 'wool-knitting', 'Knitting yarn, crochet cotton, needles and hooks.'],
    ],
  },
  {
    name: 'Bedding & Towels', slug: 'bedding-towels', pattern: 'weave',
    blurb: 'Duvet sets, sheeting, throws and quality towelling.',
    children: [],
  },
  {
    name: 'Carpets & Rugs', slug: 'carpets-rugs', pattern: 'rug',
    blurb: 'Rugs, runners and carpeting for every room.',
    children: [],
  },
];
