/* The 100-item demo catalogue. Prices, stock and descriptions are SAMPLES for showing the site:
   every code starts with "DEMO-" and the loader puts a demo notice on the site. Replace with the
   shop's real list (docs/catalogue-template.csv) before going live. */

const F = (label, pattern, palette, finish = 'cotton', scale = 90) => ({ label, fabric: { pattern, palette, finish, scale } });
const S = (label, kind, opts = {}) => ({ label, scene: kind, opts });
const P = (sub, name, { comp = '', width = null, unit = 'metre', price = null, qty = 0, reorder = 0, desc = '', featured = false, days = 120 }, images) =>
  ({ sub, name, comp, width, unit, price, qty, reorder, desc, featured, days, images });

export const DEMO_PRODUCTS = [
  /* ---------------------------------------------------------------- Dress fabrics (36) */
  P('prints-viscose', 'Garden Bloom Viscose', { comp: '100% viscose', width: 145, price: 109, qty: 64, reorder: 15, featured: true, days: 6, desc: 'Fluid, breathable viscose with a painterly floral. It drapes beautifully for summer dresses, wrap tops and wide-leg pants.' }, [
    F('Ivory', 'floral', ['#f6efe3', '#d94f6b', '#f2a541', '#7b4fa0', '#3f7d4f']), F('Navy', 'floral', ['#1d2a44', '#e8869a', '#f2c46b', '#9ec1e8', '#4f8a5f']), F('Sage', 'floral', ['#a9b8a0', '#f5efe6', '#d98a6c', '#f2d27b', '#4e6b47'])]),
  P('prints-viscose', 'Ditsy Floral Rayon', { comp: '100% rayon', width: 145, price: 89, qty: 80, reorder: 20, days: 12, desc: 'A small-scale floral on soft rayon. Easy to sew and perfect for children\'s wear, blouses and tiered skirts.' }, [
    F('Midnight', 'ditsy', ['#1d2a44', '#f1d6e0', '#f7e3a1', '#6aa06f']), F('Blush', 'ditsy', ['#f3d3d6', '#ffffff', '#c45b74', '#7da37c']), F('Mustard', 'ditsy', ['#d9a032', '#fff7e6', '#b23a48', '#3d6b4f'])]),
  P('prints-viscose', 'Abstract Brushstroke Viscose', { comp: '95% viscose, 5% elastane', width: 150, price: 119, qty: 38, reorder: 10, days: 20, desc: 'Bold, artistic brushstrokes on a viscose with a touch of stretch. Made for statement shirts and kaftans.' }, [
    F('Coastal', 'brush', ['#f7f3ec', '#2c5d8a', '#e07a5f', '#f2cc8f']), F('Sunset', 'brush', ['#2b2d42', '#ef476f', '#ffd166', '#f78c6b'])]),
  P('prints-viscose', 'Polka Dot Crepe', { comp: '100% polyester crepe', width: 150, price: 79, qty: 55, reorder: 15, days: 70, desc: 'Classic polka dots on a crease-resistant crepe. It\'s a forgiving fabric that suits beginners.' }, [
    F('Navy & White', 'dots', ['#13294b', '#ffffff'], 'cotton', 70), F('Black & White', 'dots', ['#151515', '#ffffff'], 'cotton', 70), F('Red & White', 'dots', ['#b3202c', '#ffffff'], 'cotton', 70)]),
  P('prints-viscose', 'Rainbow Tie-Dye Jersey', { comp: '95% polyester, 5% spandex', width: 160, price: 95, qty: 30, reorder: 10, days: 9, desc: 'Brushed, super-soft jersey printed with a bright spiral tie-dye. Great for loungewear and kids\' clothes.' }, [
    F('Rainbow', 'tiedye', ['#e94f64', '#f6a623', '#4fb3e9', '#8e5bd6'], 'knit', 120), F('Ocean', 'tiedye', ['#0b3954', '#087e8b', '#bfd7ea', '#ffffff'], 'knit', 120)]),
  P('prints-viscose', 'Leopard Print Satin', { comp: '100% polyester', width: 150, price: 99, qty: 26, reorder: 8, days: 40, desc: 'A glossy animal print for slip dresses, scarves and party wear.' }, [
    F('Classic', 'leopard', ['#d9a35b', '#2b1a0e', '#b8803f'], 'satin', 80), F('Blush', 'leopard', ['#e8c2b8', '#4a2c2a', '#c99d92'], 'satin', 80)]),
  P('prints-viscose', 'Paisley Twill', { comp: '100% polyester twill', width: 150, price: 85, qty: 42, reorder: 10, days: 90, desc: 'A rich paisley on a smooth twill. Works for shirts, linings with personality and headwraps.' }, [
    F('Indigo', 'paisley', ['#20335c', '#d9a441', '#b83b5e', '#f2efe6']), F('Burgundy', 'paisley', ['#5c1a2b', '#e2b04a', '#2f6f6b', '#f2efe6'])]),

  P('jacquards-brocades', 'Damask Brocade', { comp: 'Polyester / lurex', width: 145, price: 189, qty: 24, reorder: 8, featured: true, days: 15, desc: 'A heavyweight brocade with a metallic damask medallion. Ideal for occasion jackets, traditional two-pieces and cushions.' }, [
    F('Wine & Gold', 'damask', ['#5b0f1a', '#c9a227'], 'satin'), F('Emerald & Gold', 'damask', ['#0f4d3a', '#d4b25a'], 'satin'), F('Ivory & Silver', 'damask', ['#efe9dc', '#b9bcc2'], 'satin'), F('Black & Gold', 'damask', ['#141414', '#c9a227'], 'satin')]),
  P('jacquards-brocades', 'Stretch Jacquard', { comp: 'Polyester / rayon / spandex', width: 150, price: 149, qty: 40, reorder: 12, days: 30, desc: 'A structured jacquard with a little stretch. It holds its shape in fitted dresses and tailored two-pieces.' }, [
    F('Navy', 'houndstooth', ['#1f2d4d', '#3a4f7a'], 'satin', 60), F('Black & White', 'houndstooth', ['#f2f2f2', '#1a1a1a'], 'satin', 60)]),
  P('jacquards-brocades', 'Tapestry Jacquard', { comp: 'Cotton / polyester', width: 140, price: 169, qty: 18, reorder: 6, days: 100, desc: 'A woven paisley tapestry with real depth. Use it for waistcoats, bags and occasion skirts.' }, [
    F('Heritage', 'paisley', ['#3b1f2b', '#c58940', '#6a8d73', '#e8d9b5'], 'matte', 70)]),

  P('cottons-poplin', 'Cotton Poplin Plain', { comp: '100% cotton', width: 150, price: 69, qty: 160, reorder: 40, days: 150, desc: 'A crisp, breathable everyday poplin in 12 colours. Use it for shirts, school projects, linings and quilting.' }, [
    F('White', 'plain', ['#f8f7f3'], 'cotton'), F('Navy', 'plain', ['#1d2c4c'], 'cotton'), F('Red', 'plain', ['#b3202c'], 'cotton'), F('Yellow', 'plain', ['#f2c230'], 'cotton')]),
  P('cottons-poplin', 'Gingham Check Cotton', { comp: '65% polyester, 35% cotton', width: 150, price: 59, qty: 120, reorder: 30, featured: true, days: 18, desc: 'The school-uniform classic, in 6 mm and 12 mm checks. It washes well and doesn\'t fade.' }, [
    F('Pink', 'check', ['#ffffff', '#d6455d'], 'cotton', 36), F('Blue', 'check', ['#ffffff', '#2f6bb3'], 'cotton', 36), F('Green', 'check', ['#ffffff', '#2e8b57'], 'cotton', 36), F('Red', 'check', ['#ffffff', '#c0392b'], 'cotton', 36)]),
  P('cottons-poplin', 'Shirting Stripe', { comp: '100% cotton', width: 150, price: 79, qty: 70, reorder: 20, days: 60, desc: 'A fine-woven stripe for men\'s and women\'s shirting.' }, [
    F('Blue Stripe', 'stripe', ['#f4f6fa', '#4a78b5', '#9db6d6'], 'cotton', 40), F('Navy & Red', 'stripe', ['#f4efe6', '#1f3a5f', '#c0392b'], 'cotton', 40)]),
  P('cottons-poplin', 'Cotton Lawn Floral', { comp: '100% cotton lawn', width: 140, price: 99, qty: 35, reorder: 10, days: 25, desc: 'Lightweight, soft lawn printed with delicate flowers. Lovely for blouses, nighties and heirloom sewing.' }, [
    F('Spring', 'ditsy', ['#fbf6ee', '#e58fa3', '#f6c85f', '#7fb38f']), F('Cornflower', 'ditsy', ['#dfe9f5', '#3f5fa8', '#ffffff', '#6d9a6f'])]),
  P('cottons-poplin', 'Calico', { comp: '100% unbleached cotton', width: 150, price: 35, qty: 300, reorder: 60, days: 200, desc: 'The maker\'s staple for toiles, tote bags, craft and quilt backing.' }, [
    F('Natural', 'canvas', ['#e6dcc6'], 'coarse')]),

  P('stretch-knits', 'Scuba Crepe', { comp: '95% polyester, 5% spandex', width: 150, price: 119, qty: 48, reorder: 12, days: 28, desc: 'A thick, smooth scuba with a crepe face. It doesn\'t fray, so it\'s perfect for bodycon dresses, pencil skirts and peplums.' }, [
    F('Emerald', 'plain', ['#0f6b4f'], 'satin'), F('Cobalt', 'plain', ['#1f4fbf'], 'satin'), F('Mustard', 'plain', ['#d9a032'], 'satin'), F('Black', 'plain', ['#1a1a1a'], 'satin')]),
  P('stretch-knits', 'Ponte Roma', { comp: 'Viscose / nylon / elastane', width: 150, price: 129, qty: 36, reorder: 10, days: 75, desc: 'A firm, stable double knit that holds its shape in trousers, dresses and jackets.' }, [
    F('Charcoal', 'plain', ['#3c3f44'], 'matte'), F('Camel', 'plain', ['#b88a5a'], 'matte')]),
  P('stretch-knits', 'Rib Knit', { comp: '95% cotton, 5% elastane', width: 120, price: 89, qty: 52, reorder: 15, days: 4, desc: 'A stretchy rib for T-shirts, cuffs, neckbands and fitted tops.' }, [
    F('Rust', 'knit', ['#b5532f'], 'knit', 70), F('Oatmeal', 'knit', ['#d8cbb3'], 'knit', 70), F('Black', 'knit', ['#202020'], 'knit', 70)]),
  P('stretch-knits', 'Striped Jersey', { comp: '95% cotton, 5% elastane', width: 160, price: 95, qty: 44, reorder: 12, days: 55, desc: 'A Breton-style yarn-dyed stripe in a soft cotton jersey.' }, [
    F('Navy & White', 'knit', ['#1f2d4d', '#f4efe6'], 'knit', 70), F('Red & White', 'knit', ['#9e2a2b', '#f4efe6'], 'knit', 70)]),

  P('chiffons-crepes-satins', 'Chiffon Plain', { comp: '100% polyester', width: 150, price: 49, qty: 140, reorder: 30, days: 110, desc: 'A floaty, sheer chiffon for overlays, scarves, bridesmaid dresses and draping.' }, [
    F('Dusty Pink', 'plain', ['#d9a3a8'], 'sheer'), F('Sage', 'plain', ['#9fb29a'], 'sheer'), F('Champagne', 'plain', ['#e8d6b5'], 'sheer'), F('Royal Blue', 'plain', ['#2948a8'], 'sheer')]),
  P('chiffons-crepes-satins', 'Duchess Satin', { comp: '100% polyester', width: 150, price: 89, qty: 90, reorder: 20, featured: true, days: 14, desc: 'A heavy satin with a rich lustre and body. The go-to fabric for matric dance gowns and bridesmaid dresses.' }, [
    F('Burgundy', 'plain', ['#6b1426'], 'satin'), F('Emerald', 'plain', ['#0f5c45'], 'satin'), F('Gold', 'plain', ['#c79a3b'], 'satin'), F('Navy', 'plain', ['#1b2a4a'], 'satin')]),
  P('chiffons-crepes-satins', 'Stretch Crepe', { comp: '95% polyester, 5% elastane', width: 150, price: 79, qty: 66, reorder: 15, days: 85, desc: 'A matte crepe with a gentle stretch for workwear, church outfits and tailored dresses.' }, [
    F('Black', 'plain', ['#1b1b1b'], 'matte'), F('Navy', 'plain', ['#1f2d4d'], 'matte'), F('Wine', 'plain', ['#5e1a2a'], 'matte')]),
  P('chiffons-crepes-satins', 'Silky Charmeuse', { comp: '100% polyester', width: 150, price: 69, qty: 4, reorder: 10, days: 130, desc: 'A soft, liquid satin for slips, linings, blouses and pyjamas.' }, [
    F('Ivory', 'plain', ['#efe6d4'], 'satin'), F('Blush', 'plain', ['#e8b9b1'], 'satin')]),

  P('traditional-prints', 'Shweshwe Classic Indigo', { comp: '100% cotton', width: 90, price: 139, qty: 75, reorder: 20, featured: true, days: 10, desc: 'The iconic South African discharge print with crisp white geometrics on indigo. Ideal for traditional dresses, skirts and accessories.' }, [
    F('Indigo Rings', 'shweshwe', ['#1f3c88', '#f3efe6'], 'cotton', 46), F('Indigo Diamonds', 'shweshwe', ['#22306b', '#f3efe6'], 'cotton', 50), F('Indigo Star', 'shweshwe', ['#1b2f7a', '#f3efe6'], 'cotton', 54)]),
  P('traditional-prints', 'Shweshwe Colours', { comp: '100% cotton', width: 90, price: 139, qty: 60, reorder: 20, days: 22, desc: 'Shweshwe in brown, red and green. Wear it to weddings and celebrations, and combine colourways for panelled designs.' }, [
    F('Brown', 'shweshwe', ['#6b3e26', '#f3e6cf'], 'cotton', 48), F('Red', 'shweshwe', ['#a3242f', '#f6eadf'], 'cotton', 48), F('Green', 'shweshwe', ['#2f5d3a', '#efe8d6'], 'cotton', 48), F('Pink', 'shweshwe', ['#c95b8a', '#fbeef3'], 'cotton', 48)]),
  P('traditional-prints', 'Ankara Wax Print', { comp: '100% cotton', width: 115, unit: 'metre', price: 119, qty: 90, reorder: 24, featured: true, days: 3, desc: 'Vibrant, bold West African-style wax prints. Use them for dresses, shirts, headwraps and bags.' }, [
    F('Sunburst', 'ankara', ['#f2b705', '#d9381e', '#1b5e20', '#0d47a1']), F('Ocean Circles', 'ankara', ['#0d47a1', '#f2b705', '#ffffff', '#00897b']), F('Coral Geo', 'geometric', ['#f6e7d0', '#e2533c', '#14465f', '#f2b705'], 'cotton', 90)]),
  P('traditional-prints', 'Xhosa-Inspired Stripe', { comp: 'Cotton / polyester', width: 150, price: 99, qty: 40, reorder: 10, days: 35, desc: 'White cotton with black braid-style stripes for umbhaco-inspired skirts and wraps.' }, [
    F('White & Black', 'stripe', ['#f5f2ea', '#1a1a1a', '#1a1a1a'], 'cotton', 50), F('Ochre & Black', 'stripe', ['#d18f3c', '#1a1a1a', '#f5f2ea'], 'cotton', 50)]),
  P('traditional-prints', 'Kente-Style Print', { comp: '100% cotton', width: 115, price: 109, qty: 0, reorder: 10, days: 140, desc: 'Woven-look stripes and blocks in festive colours. The print is popular for graduation stoles and wraps.' }, [
    F('Gold & Green', 'tartan', ['#e8b322', '#1b6b3a', '#c0392b', '#141414'], 'cotton', 60)]),

  P('linings', 'Polyester Lining', { comp: '100% polyester', width: 150, price: 29, qty: 250, reorder: 50, days: 180, desc: 'An anti-static lining for skirts, jackets, dresses and curtains. Available in 20 colours.' }, [
    F('White', 'plain', ['#f5f5f2'], 'satin'), F('Black', 'plain', ['#1a1a1a'], 'satin'), F('Navy', 'plain', ['#1f2d4d'], 'satin')]),
  P('linings', 'Stretch Lining', { comp: '92% polyester, 8% spandex', width: 150, price: 45, qty: 100, reorder: 25, days: 95, desc: 'A lining with stretch for scuba, crepe and fitted garments.' }, [
    F('Nude', 'plain', ['#d9b59b'], 'satin'), F('Black', 'plain', ['#1a1a1a'], 'satin')]),

  P('winter-fabrics', 'Polar Fleece', { comp: '100% polyester anti-pill', width: 150, price: 89, qty: 85, reorder: 20, days: 50, desc: 'A warm, anti-pill fleece for blankets, hoodies, school tracksuits and pet beds.' }, [
    F('Navy', 'boucle', ['#22324f', '#2c3e5e'], 'velvet', 80), F('Red', 'boucle', ['#a3242f', '#b8333c'], 'velvet', 80), F('Grey', 'boucle', ['#8a8d91', '#9da0a4'], 'velvet', 80)]),
  P('winter-fabrics', 'Wool-Look Tweed', { comp: 'Polyester / wool blend', width: 150, price: 189, qty: 22, reorder: 6, days: 8, desc: 'A herringbone-flecked tweed for coats, blazers and pinafores.' }, [
    F('Moss', 'tweed', ['#6b6f5a', '#3b3d33', '#a39f86', '#8c4b3a'], 'coarse'), F('Charcoal', 'tweed', ['#4a4c50', '#2a2b2e', '#8b8d92', '#6e5a4a'], 'coarse')]),
  P('winter-fabrics', 'Tartan Flannel', { comp: '100% cotton brushed', width: 145, price: 99, qty: 46, reorder: 12, days: 16, desc: 'A soft, brushed flannel check for shirts, pyjamas and winter skirts.' }, [
    F('Forest', 'tartan', ['#1d3b2a', '#7a1f2b', '#e8c547', '#f2f2f2'], 'matte', 70), F('Royal Stewart', 'tartan', ['#a3202c', '#1d2c4c', '#1d3b2a', '#f2f2f2'], 'matte', 70)]),
  P('winter-fabrics', 'Bouclé Coating', { comp: 'Polyester / acrylic', width: 145, price: 229, qty: 12, reorder: 5, days: 2, desc: 'A textured, looped bouclé for jackets, coats and on-trend upholstery accents.' }, [
    F('Cream', 'boucle', ['#ede6da', '#d6cbb8'], 'matte', 80), F('Caramel', 'boucle', ['#b98a5c', '#d1a777'], 'matte', 80)]),
  P('winter-fabrics', 'Sherpa Fleece', { comp: '100% polyester', width: 150, price: 149, qty: 3, reorder: 8, days: 160, desc: 'A cosy, lamb-look sherpa for jacket linings, throws and slippers.' }, [
    F('Ivory', 'boucle', ['#f3eee4', '#e3dacb'], 'velvet', 80)]),

  /* --------------------------------------------------------------- Bridal & occasion (10) */
  P('bridal-lace', 'Corded Bridal Lace', { comp: 'Nylon / polyester', width: 130, price: 449, qty: 14, reorder: 4, featured: true, days: 5, desc: 'Re-embroidered corded lace with a scalloped edge. A showpiece fabric for bridal gowns and bodices.' }, [
    F('Ivory', 'lace', ['#7d7a76', '#f7f3ea'], 'flat', 110), F('White', 'lace', ['#6f7785', '#ffffff'], 'flat', 110), F('Champagne', 'lace', ['#8a7768', '#ead7b7'], 'flat', 110)]),
  P('bridal-lace', 'Beaded Lace', { comp: 'Polyester with glass beads', width: 130, price: 699, qty: 6, reorder: 2, days: 26, desc: 'A hand-beaded floral lace that catches the light. Sold by the metre or as motifs.' }, [
    F('Ivory Pearl', 'lace', ['#85807a', '#f3ecdc'], 'flat', 80), F('Blush', 'lace', ['#8a7a7c', '#f0c9c8'], 'flat', 80)]),
  P('bridal-lace', 'Guipure Lace', { comp: '100% polyester', width: 120, price: 389, qty: 10, reorder: 3, days: 65, desc: 'A heavy, sculpted lace with no net backing, for jackets, tops and traditional wedding attire.' }, [
    F('Gold', 'lace', ['#1e1e1e', '#d4b25a'], 'flat', 130), F('Red', 'lace', ['#f2ece2', '#a3202c'], 'flat', 130)]),
  P('tulle-netting', 'Soft Bridal Tulle', { comp: '100% nylon', width: 300, price: 59, qty: 120, reorder: 30, days: 45, desc: 'A super-soft, extra-wide tulle for veils, skirts and petticoats.' }, [
    F('Ivory', 'tulle', ['#f5efe2', '#e3d8c3'], 'sheer'), F('Blush', 'tulle', ['#f6c1d3', '#f09ab6'], 'sheer'), F('Black', 'tulle', ['#3a3a3a', '#111111'], 'sheer')]),
  P('tulle-netting', 'Rainbow Glitter Tulle', { comp: 'Nylon with glitter', width: 150, price: 69, qty: 60, reorder: 15, days: 11, desc: 'A sparkly ombré tulle for tutus, party dresses and décor.' }, [
    F('Rainbow', 'tulle', ['#ffffff', '#f7a1c4', '#ffd36e', '#9ee6a8', '#8cc8ff', '#c7a1ff'], 'sheer')]),
  P('satin-taffeta', 'Bridal Satin', { comp: '100% polyester', width: 150, price: 159, qty: 40, reorder: 10, days: 80, desc: 'A heavy, full-bodied satin with a soft sheen, for wedding gowns.' }, [
    F('Ivory', 'plain', ['#f1e9d8'], 'satin'), F('White', 'plain', ['#f8f8f6'], 'satin')]),
  P('satin-taffeta', 'Shot Taffeta', { comp: '100% polyester', width: 150, price: 99, qty: 32, reorder: 8, days: 58, desc: 'A crisp, rustling taffeta with a two-tone shimmer. It suits ball gowns and full skirts.' }, [
    F('Teal / Purple', 'plain', ['#2a6f77'], 'satin'), F('Copper', 'plain', ['#a8552b'], 'satin'), F('Silver', 'plain', ['#a9adb3'], 'satin')]),
  P('sequins-beaded', 'Sequin Mesh', { comp: 'Mesh with 5 mm sequins', width: 130, price: 249, qty: 28, reorder: 8, featured: true, days: 7, desc: 'All-over sequins on a stretch mesh, for matric dance gowns and evening wear.' }, [
    F('Gold', 'sequins', ['#d4af37', '#f1d27b', '#b8860b'], 'flat', 90), F('Silver', 'sequins', ['#c0c4ca', '#eef0f3', '#8e939a'], 'flat', 90), F('Rose Gold', 'sequins', ['#d79c8c', '#f4cfc4', '#a96f61'], 'flat', 90), F('Black', 'sequins', ['#2b2b2b', '#5a5a5a', '#111111'], 'flat', 90)]),
  P('sequins-beaded', 'Velvet Sequin', { comp: 'Stretch velvet with sequins', width: 140, price: 289, qty: 9, reorder: 4, days: 33, desc: 'Plush stretch velvet scattered with sequins, for winter occasion wear.' }, [
    F('Emerald', 'sequins', ['#0f5c45', '#2f8a6c', '#0b3d2e'], 'flat', 60)]),
  P('sequins-beaded', 'Embroidered Organza', { comp: 'Polyester organza', width: 140, price: 199, qty: 16, reorder: 4, days: 19, desc: 'A sheer organza with tonal floral embroidery for overlays, sleeves and veils.' }, [
    F('Ivory', 'lace', ['#cfc7b8', '#fbf8f1'], 'sheer', 90), F('Lilac', 'lace', ['#bba7cf', '#f4eefb'], 'sheer', 90)]),

  /* ---------------------------------------------------------------------- Upholstery (10) */
  P('velvets', 'Upholstery Velvet', { comp: '100% polyester, 100 000 rubs', width: 140, price: 249, qty: 55, reorder: 15, featured: true, days: 21, desc: 'A hard-wearing plush velvet for sofas, headboards and dining chairs. Fire retardant.' }, [
    F('Emerald', 'plain', ['#0f5c45'], 'velvet'), F('Mustard', 'plain', ['#c8962b'], 'velvet'), F('Navy', 'plain', ['#1b2a4a'], 'velvet'), F('Dusty Pink', 'plain', ['#c98f94'], 'velvet')]),
  P('velvets', 'Crushed Velvet', { comp: '100% polyester', width: 140, price: 179, qty: 30, reorder: 8, days: 72, desc: 'A shimmering crushed velvet for cushions, throws and occasion wear.' }, [
    F('Silver', 'pile', ['#a7abb1', '#d5d8dc'], 'velvet'), F('Champagne', 'pile', ['#c8b089', '#e6d3b0'], 'velvet')]),
  P('printed-upholstery', 'Botanical Upholstery', { comp: 'Cotton / linen blend', width: 140, price: 289, qty: 20, reorder: 6, days: 13, desc: 'Large leaf motifs on a linen-look base, for accent chairs and scatter cushions.' }, [
    F('Fern', 'leaves', ['#f3efe4', '#2f6f4f', '#6fa86b', '#1e4a3a'], 'coarse', 120), F('Navy Palm', 'leaves', ['#1d2c4c', '#3f8a6d', '#a5c9a1', '#e8d8b0'], 'coarse', 120)]),
  P('printed-upholstery', 'Geometric Weave', { comp: 'Polyester jacquard', width: 140, price: 229, qty: 26, reorder: 8, days: 48, desc: 'A durable woven geometric for dining chairs and ottomans.' }, [
    F('Terracotta', 'geometric', ['#efe6d6', '#1f6f6b', '#e07a5f', '#3d405b'], 'coarse', 80), F('Monochrome', 'chevron', ['#f2f2f2', '#2b2b2b', '#8c8c8c'], 'coarse', 70)]),
  P('printed-upholstery', 'Chenille Stripe', { comp: 'Chenille', width: 140, price: 259, qty: 2, reorder: 6, days: 120, desc: 'A soft chenille in a classic stripe, for lounge suites and headboards.' }, [
    F('Natural', 'stripe', ['#d9ccb4', '#a48f6c', '#ece3d1'], 'velvet', 80)]),
  P('canvas-outdoor', 'Outdoor Canvas', { comp: '100% solution-dyed acrylic', width: 150, price: 229, qty: 40, reorder: 10, days: 90, desc: 'A UV and water-resistant canvas for patio cushions, boat covers and awnings.' }, [
    F('Sand', 'canvas', ['#c8b48a'], 'coarse'), F('Navy Stripe', 'canvas', ['#f2efe6', '#1f3a5f'], 'coarse', 60), F('Charcoal', 'canvas', ['#45484d'], 'coarse')]),
  P('canvas-outdoor', 'Heavy Duck Canvas', { comp: '100% cotton, 12 oz', width: 150, price: 119, qty: 70, reorder: 15, days: 140, desc: 'A sturdy duck canvas for bags, aprons, director\'s chairs and crafts.' }, [
    F('Natural', 'canvas', ['#e3d6bb'], 'coarse'), F('Olive', 'canvas', ['#6b6f45'], 'coarse')]),
  P('foam-batting', 'High-Density Foam', { comp: 'HD foam', unit: 'each', price: 389, qty: 18, reorder: 5, days: 100, desc: 'Seat-grade foam, cut to size in-store. Priced per 50 mm sheet (1 800 × 600 mm). Ask us for other thicknesses.' }, [
    S('50 mm sheet', 'foam', { colour: '#f1d87a', depth: 90 }), S('100 mm block', 'foam', { colour: '#e9c766', depth: 170 })]),
  P('foam-batting', 'Polyester Batting', { comp: '100% polyester, 150 g', width: 150, price: 49, qty: 120, reorder: 30, days: 110, desc: 'Wadding for quilts, upholstery padding and soft toys.' }, [S('150 g', 'batting')]),
  P('foam-batting', 'Polyester Fibre Fill', { comp: 'Hollow-fibre polyester', unit: 'pack', price: 59, qty: 45, reorder: 10, days: 125, desc: 'A 500 g bag of springy fibre fill for cushions and toys.' }, [S('500 g bag', 'batting')]),

  /* ---------------------------------------------------------------------- Curtaining (9) */
  P('blockout-thermal', 'Thermal Blockout', { comp: 'Triple-weave polyester', width: 280, price: 169, qty: 110, reorder: 25, featured: true, days: 17, desc: '100% light blocking and insulating, for bedrooms and TV rooms. The 280 cm width means no joins on most windows.' }, [
    F('Charcoal', 'plain', ['#4a4d52'], 'matte'), F('Stone', 'plain', ['#b8ad9c'], 'matte'), F('Navy', 'plain', ['#1f2d4d'], 'matte'), F('White', 'plain', ['#efede7'], 'matte')]),
  P('blockout-thermal', 'Linen-Look Blockout', { comp: 'Polyester with blockout coating', width: 280, price: 199, qty: 64, reorder: 15, days: 37, desc: 'A natural linen texture on the room side with full blockout on the back.' }, [
    F('Oat', 'canvas', ['#d4c7ae'], 'coarse'), F('Grey', 'canvas', ['#9a9b98'], 'coarse')]),
  P('sheers-voiles', 'Plain Voile', { comp: '100% polyester', width: 300, price: 59, qty: 200, reorder: 40, days: 160, desc: 'A soft, light-filtering voile, extra wide for seamless sheers.' }, [
    F('White', 'plain', ['#f4f4f0'], 'sheer'), F('Ivory', 'plain', ['#efe6d2'], 'sheer')]),
  P('sheers-voiles', 'Linen-Look Sheer', { comp: '100% polyester', width: 300, price: 89, qty: 96, reorder: 20, days: 24, desc: 'A textured slub sheer with a weighted hem. It adds privacy and keeps the room bright.' }, [
    F('Natural', 'canvas', ['#e4dccb'], 'sheer'), F('Smoke', 'canvas', ['#b5b4b0'], 'sheer')]),
  P('decorative-curtaining', 'Jacquard Curtaining', { comp: 'Polyester jacquard', width: 280, price: 189, qty: 42, reorder: 10, days: 44, desc: 'A tonal damask with a soft sheen for lounges and dining rooms.' }, [
    F('Champagne', 'damask', ['#d9c7a3', '#e9dcbf'], 'satin', 120), F('Duck Egg', 'damask', ['#9fbfbf', '#b7d3d2'], 'satin', 120)]),
  P('decorative-curtaining', 'Printed Cotton Curtaining', { comp: '100% cotton', width: 140, price: 149, qty: 30, reorder: 8, days: 66, desc: 'A crisp cotton floral for kitchens, cottages and kids\' rooms.' }, [
    F('Cottage', 'floral', ['#f6f1e6', '#c8566f', '#f0a868', '#6d8fc7', '#5b8a5d'], 'cotton', 120)]),
  P('decorative-curtaining', 'Velvet Curtaining', { comp: '100% polyester', width: 280, price: 239, qty: 0, reorder: 8, days: 190, desc: 'A heavy, luxurious velvet that drapes in deep, rich folds.' }, [
    F('Teal', 'plain', ['#14535c'], 'velvet'), F('Wine', 'plain', ['#5e1a2a'], 'velvet')]),
  P('curtain-linings', 'Curtain Lining Sateen', { comp: 'Poly-cotton sateen', width: 280, price: 69, qty: 180, reorder: 40, days: 200, desc: 'A standard curtain lining that protects your face fabric from the sun.' }, [
    F('Ivory', 'plain', ['#efe6d2'], 'satin')]),
  P('curtain-linings', 'Blockout Lining', { comp: 'Three-pass coated', width: 280, price: 99, qty: 140, reorder: 30, days: 150, desc: 'Turns any curtain into a blockout curtain.' }, [
    F('White', 'plain', ['#f2f1ed'], 'matte')]),

  /* ------------------------------------------------------------------------- Blinds (3) */
  P('roller-blinds', 'Roller Blind (made to measure)', { unit: 'each', desc: 'Made to measure in blockout, light-filtering or sunscreen fabric, with a chain or spring mechanism. Quoted per window: send us your measurements.' }, [
    S('Charcoal blockout', 'roller', { colour: '#55575a', drop: 380 }), S('Linen light-filter', 'roller', { colour: '#d8cdb8', drop: 460 }), S('Navy', 'roller', { colour: '#1f2d4d', drop: 300 })]),
  P('venetian-blinds', 'Venetian Blind (made to measure)', { unit: 'each', desc: 'Aluminium (25 mm) or basswood (50 mm) slats, made to measure. Quoted per window.' }, [
    S('White aluminium', 'venetian', { colour: '#f3f1ec' }), S('Basswood oak', 'venetian', { colour: '#b88a5a' }), S('Charcoal', 'venetian', { colour: '#4a4c50' })]),
  P('vertical-blinds', 'Vertical Blind (made to measure)', { unit: 'each', desc: '89 mm or 127 mm vanes for sliding doors and wide windows. Quoted per opening.' }, [
    S('Stone', 'vertical', { colour: '#cfc6b6' }), S('White', 'vertical', { colour: '#efede8' })]),

  /* ------------------------------------------------------------- Curtain accessories (5) */
  P('tracks-rods', 'Curtain Rod Set 28 mm', { unit: 'set', price: 289, qty: 24, reorder: 6, days: 52, desc: 'A 2.5 m extendable rod with ball finials, brackets and 24 rings.' }, [
    S('Antique Brass', 'rod', { colour: '#b08d57', curtain: '#cbb79b' }), S('Satin Nickel', 'rod', { colour: '#a7abb1', curtain: '#9fa7a4' }), S('Matt Black', 'rod', { colour: '#2b2b2b', curtain: '#d8d0c2' })]),
  P('tracks-rods', 'Aluminium Curtain Track', { unit: 'each', price: 189, qty: 30, reorder: 8, days: 140, desc: 'A 2.5 m ceiling or wall track with gliders and end stops. We also cut to size.' }, [S('White', 'track', { colour: '#dfe2e6' })]),
  P('tapes-hooks', 'Pencil Pleat Tape', { comp: 'Polyester', width: 8, price: 25, qty: 300, reorder: 60, days: 170, desc: '80 mm, three-cord tape for gathered pencil-pleat headings.' }, [S('White', 'tape')]),
  P('tapes-hooks', 'Curtain Hooks', { unit: 'pack', price: 35, qty: 80, reorder: 20, days: 175, desc: 'A pack of 50 plastic or metal hooks for pleat tape.' }, [S('Pack of 50', 'tape', { hook: '#9ea3aa' })]),
  P('tie-backs', 'Tassel Tie-Backs', { unit: 'set', price: 149, qty: 20, reorder: 6, days: 29, desc: 'A pair of rope tie-backs with full tassels.' }, [
    S('Gold', 'tieback', { colour: '#b8862e' }), S('Silver', 'tieback', { colour: '#a7abb1' }), S('Cream', 'tieback', { colour: '#e3d7bf' })]),

  /* --------------------------------------------------------------------- Haberdashery (21) */
  P('buttons', 'Shirt Buttons', { unit: 'pack', price: 25, qty: 120, reorder: 30, days: 130, desc: 'A card of 12 four-hole buttons, 11 mm. Comes in white, black, navy and natural.' }, [
    S('Assorted', 'buttons', { colours: ['#f6f1e6', '#1f1f1f', '#1f3a5f', '#d9c7a3'], style: 'pearl', size: 64, count: 16 })]),
  P('buttons', 'Wooden Buttons', { unit: 'pack', price: 39, qty: 60, reorder: 15, days: 22, desc: 'A pack of 8 natural wood buttons in 15–25 mm sizes, for cardigans and coats.' }, [
    S('Natural', 'buttons', { colours: ['#a8743f', '#8b5a2b', '#c49463'], style: 'wood' })]),
  P('buttons', 'Metal Shank Buttons', { unit: 'pack', price: 45, qty: 40, reorder: 10, days: 9, desc: 'A pack of 6 embossed metal shank buttons for blazers and jackets.' }, [
    S('Gold', 'buttons', { colours: ['#c9a227', '#b8902a'], style: 'metal' }), S('Silver', 'buttons', { colours: ['#b9bcc2', '#a4a8ae'], style: 'metal' })]),
  P('buttons', 'Coat Buttons', { unit: 'pack', price: 49, qty: 5, reorder: 10, days: 150, desc: 'A pack of 4 large 30 mm buttons for coats and soft furnishings.' }, [
    S('Assorted', 'buttons', { colours: ['#2b2b2b', '#5a3e2b', '#1f2d4d', '#7a1f2b'], style: 'four', size: 96, count: 8 })]),
  P('zips', 'Nylon Dress Zip', { unit: 'each', price: 12, qty: 400, reorder: 100, days: 200, desc: 'A 20 cm closed-end zip in 40 colours.' }, [
    S('Assorted', 'zips', { colours: ['#c0392b', '#1f3a5f', '#2b2b2b', '#f1c40f', '#ffffff', '#27ae60'], teeth: '#d9dce0' })]),
  P('zips', 'Invisible Zip', { unit: 'each', price: 14, qty: 350, reorder: 80, days: 190, desc: 'A 22 cm concealed zip for dresses and skirts.' }, [
    S('Assorted', 'zips', { colours: ['#f4efe6', '#1a1a1a', '#1f2d4d', '#a3202c', '#d9a3a8'], invisible: true })]),
  P('zips', 'Metal Jacket Zip', { unit: 'each', price: 39, qty: 60, reorder: 15, days: 41, desc: 'A 60 cm open-ended brass zip for jackets and hoodies.' }, [
    S('Assorted', 'zips', { colours: ['#1a1a1a', '#1f2d4d', '#6b6f45', '#7a1f2b'], teeth: '#c9a227', len: 760 })]),
  P('threads', 'All-Purpose Thread', { unit: 'each', price: 22, qty: 600, reorder: 150, featured: true, days: 160, desc: 'A strong 100% polyester thread, 500 m spools in more than 100 colours.' }, [
    S('Rainbow', 'spools', { colours: ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#2980b9', '#8e44ad', '#2b2b2b', '#ffffff'] }), S('Neutrals', 'spools', { colours: ['#f4efe6', '#d8c7a8', '#a48f6c', '#6b5844', '#8a8d91', '#3c3f44', '#1a1a1a', '#e3d6bb'] })]),
  P('threads', 'Overlocker Thread Cones', { unit: 'each', price: 45, qty: 120, reorder: 30, days: 90, desc: '5 000 m cones for overlockers and high-volume sewing.' }, [
    S('Assorted', 'spools', { colours: ['#ffffff', '#1a1a1a', '#1f2d4d', '#a3202c', '#8a8d91', '#d8c7a8'], w: 120, h: 300, flange: '#e9e9e9' })]),
  P('threads', 'Embroidery Floss Set', { unit: 'pack', price: 89, qty: 35, reorder: 10, days: 1, desc: '36 skeins of six-strand cotton floss in a rainbow range.' }, [
    S('36 colours', 'spools', { colours: ['#e84393', '#d63031', '#e17055', '#fdcb6e', '#00b894', '#00cec9', '#0984e3', '#6c5ce7'], w: 70, h: 200 })]),
  P('elastics', 'Braided Elastic', { comp: 'Polyester / rubber', price: 9, qty: 500, reorder: 100, days: 180, desc: 'Braided elastic in 6 mm to 25 mm widths for waistbands and cuffs. Sold by the metre.' }, [
    S('White & Black', 'elastic', { colours: ['#ffffff', '#2b2b2b', '#f6f1e6'] })]),
  P('elastics', 'Knitted Waistband Elastic', { comp: 'Polyester / rubber', price: 15, qty: 260, reorder: 60, days: 95, desc: 'A soft, non-roll 38 mm elastic for waistbands.' }, [S('White', 'elastic', { colours: ['#ffffff', '#f2efe9'] })]),
  P('trims', 'Satin Ribbon', { comp: 'Polyester satin', price: 8, qty: 900, reorder: 150, days: 12, desc: 'Double-faced satin ribbon in 6 to 38 mm widths and 40 colours. Sold by the metre.' }, [
    S('Assorted', 'ribbons', { colours: ['#e84393', '#0984e3', '#fdcb6e', '#d63031', '#00b894'], satin: true })]),
  P('trims', 'Decorative Trims', { price: 25, qty: 300, reorder: 50, days: 6, desc: 'Pom-pom, braid, lace and sequin trims for hems, cushions and costumes. Sold by the metre.' }, [
    S('Mixed', 'trims', { colours: ['#e84393', '#d4af37', '#ffffff', '#0984e3', '#2d3436'], kinds: ['pompom', 'braid', 'lace', 'ribbon', 'sequin'] })]),
  P('trims', 'Bias Binding', { comp: 'Poly-cotton', price: 7, qty: 400, reorder: 80, days: 140, desc: '25 mm folded bias binding for edges, armholes and quilts.' }, [
    S('Assorted', 'trims', { colours: ['#c0392b', '#1f3a5f', '#ffffff', '#27ae60', '#1a1a1a'], kinds: ['ribbon'] })]),
  P('interfacing', 'Fusible Interfacing', { comp: 'Non-woven, iron-on', width: 90, price: 39, qty: 150, reorder: 40, days: 170, desc: 'Lightweight to heavy weights for collars, cuffs and facings.' }, [
    F('White', 'fusible', ['#fbfbf7'], 'flat'), F('Black', 'fusible', ['#262626'], 'flat')]),
  P('fasteners', 'Press Studs', { unit: 'pack', price: 29, qty: 90, reorder: 20, days: 75, desc: 'A pack of 12 sew-on press studs in 7 to 15 mm sizes.' }, [
    S('Silver & Black', 'fasteners', { colours: ['#c0c4ca', '#2b2b2b'] }), S('Gold', 'fasteners', { colours: ['#d4af37', '#c49a2c'] })]),
  P('fasteners', 'Hooks & Eyes', { unit: 'pack', price: 19, qty: 110, reorder: 25, days: 120, desc: 'A pack of 12 sets for waistbands and bodices.' }, [S('Silver', 'fasteners', { colours: ['#b9bcc2', '#9fa3a9'], kind: 'hooks' })]),
  P('beads-embellishments', 'Seed Beads', { unit: 'pack', price: 39, qty: 70, reorder: 15, days: 27, desc: 'Glass seed beads, 20 g tubes, for beadwork and embroidery.' }, [
    S('Mixed', 'beads', { colours: ['#e84393', '#0984e3', '#fdcb6e', '#ffffff', '#00b894', '#d63031'] }), S('Pearl', 'beads', { colours: ['#f6f1e6', '#e9dcc5', '#fff8ee'], size: 16, count: 420, bg: '#3a2f33' })]),
  P('needles-tools', 'Dressmaking Scissors', { unit: 'each', price: 349, qty: 12, reorder: 4, days: 60, desc: '23 cm (9") stainless-steel shears with a bent handle.' }, [S('Sewing kit', 'tools')]),
  P('needles-tools', 'Dressmaker Pins & Tape Measure', { unit: 'set', price: 79, qty: 50, reorder: 12, days: 145, desc: 'Glass-head pins in a cushion, with a 150 cm fibreglass tape measure.' }, [S('Starter set', 'tools')]),
  P('wool-knitting', 'Double Knit Yarn', { comp: '100% acrylic', unit: 'each', price: 35, qty: 240, reorder: 60, days: 15, desc: 'Soft, machine-washable 100 g balls for jerseys, beanies and blankets.' }, [
    S('Brights', 'yarn', { colours: ['#c0392b', '#f39c12', '#16a085', '#8e44ad', '#ecf0f1'] }), S('Naturals', 'yarn', { colours: ['#f3ece0', '#d8c7a8', '#a48f6c', '#6b5844', '#8a8d91'] })]),

  /* ----------------------------------------------------------------- Bedding & towels (3) */
  P('bedding-towels', 'Percale Duvet Cover Set', { comp: '200 thread-count percale', unit: 'set', price: 699, qty: 14, reorder: 4, days: 31, desc: 'A queen duvet cover with two pillowcases. It\'s also available as fabric by the metre at 240 cm wide.' }, [
    S('Botanical', 'bedding', { pattern: 'leaves', palette: ['#f3efe4', '#2f6f4f', '#6fa86b', '#1e4a3a'], scale: 70 }), S('Navy Stripe', 'bedding', { pattern: 'stripe', palette: ['#f4f6fa', '#1f3a5f', '#9db6d6'], scale: 40 })]),
  P('bedding-towels', 'Bath Towels 500 gsm', { comp: '100% cotton terry', unit: 'each', price: 189, qty: 40, reorder: 10, days: 47, desc: 'Plush, absorbent 70 × 140 cm bath towels with a dobby border.' }, [
    S('Mixed stack', 'towels', { colours: ['#2c5d8a', '#f4efe6', '#9aa39a', '#c0392b'] }), S('Neutrals', 'towels', { colours: ['#f4efe6', '#d8c7a8', '#8a8d91', '#3c3f44'] })]),
  P('bedding-towels', 'Sheeting by the Metre', { comp: 'Poly-cotton', width: 240, price: 99, qty: 85, reorder: 20, days: 135, desc: 'Extra-wide sheeting for fitted sheets, duvets and curtains.' }, [F('White', 'plain', ['#f6f6f2'], 'cotton'), F('Grey', 'plain', ['#a3a6aa'], 'cotton')]),

  /* ------------------------------------------------------------------- Carpets & rugs (3) */
  P('carpets-rugs', 'Medallion Area Rug', { comp: 'Polypropylene', unit: 'each', price: 1299, qty: 8, reorder: 2, featured: true, days: 23, desc: 'A traditional medallion rug, 160 × 230 cm.' }, [
    S('Red & Cream', 'rug', { palette: ['#8b1e2d', '#e9d8b4', '#1d3557', '#d4a373'], style: 'medallion' }), S('Navy & Gold', 'rug', { palette: ['#1d2c4c', '#d4a373', '#efe6d6', '#8b1e2d'], style: 'medallion' })]),
  P('carpets-rugs', 'Kilim-Style Rug', { comp: 'Cotton / jute', unit: 'each', price: 899, qty: 6, reorder: 2, days: 36, desc: 'A flat-weave rug with a zigzag pattern, 120 × 170 cm. Reversible.' }, [
    S('Terracotta', 'rug', { palette: ['#e8d9bd', '#c0563b', '#2d4a53', '#d9a441'], style: 'zigzag' })]),
  P('carpets-rugs', 'Loop Pile Carpet', { comp: 'Polypropylene loop', width: 400, price: 289, qty: 60, reorder: 15, days: 150, desc: 'Hard-wearing broadloom carpet off the roll, 4 m wide. We can arrange fitting.' }, [
    F('Mocha', 'pile', ['#7a6a58', '#5b4f42'], 'flat'), F('Pewter', 'pile', ['#8a8d91', '#6e7176'], 'flat')]),
];
