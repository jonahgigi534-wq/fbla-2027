# Credits and attribution

The event guidelines require that any use of copyrighted material, images, logos, or
trademarks is properly documented. This is that documentation.

## House of Pies

**House of Pies Restaurant & Bakery** is a real, family owned business that has been
trading in Houston, Texas since 1967. Everything below belongs to them.

> This is an independent student project built for an FBLA Introduction to
> Programming event. It is **not affiliated with, endorsed by, sponsored by, or
> connected to House of Pies** in any way. No part of it is a real ordering system,
> no order placed in it reaches the restaurant, and no payment is ever processed.

### What was used, and where it came from

| Material                                    | Source                     | How it is used                                                                |
| ------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------- |
| The name "House of Pies"                    | The business               | Used nominatively, to identify the real restaurant this project is about      |
| Logo                                        | <https://houseofpies.com>  | Shown in the page header and as the browser tab icon                          |
| Six storefront photographs                  | Their location pages       | One per restaurant in the Find a restaurant list                              |
| Six dish photographs                        | Their home page            | Four stand in for their category: omelettes, burgers, cream pies, and cakes   |
| Bakery, cake, and mini pie photographs      | Their bakery page          | Category images                                                               |
| 244 dish photographs                        | Their online ordering menu | Each shown on its own item, from `assets/img/menu`                            |
| Category photographs                        | Their online ordering menu | Shown for items that have no photograph of their own                          |
| Menu item names, descriptions, and prices   | Their online ordering menu | The catalog in `src/js/data/`                                                 |
| Addresses, phone numbers, and opening hours | Their location pages       | `src/js/data/locations.js`                                                    |
| Items marked out of stock                   | Their online ordering menu | Kept as the sold out items, so the inventory rules have real cases            |
| Bakery doodle background pattern            | Their home page            | Behind the guest reviews on the home screen                                   |
| Home page film, and a still from it         | Their home page            | Behind the headline on the home screen                                        |
| Five guest reviews                          | Their home page            | Quoted in the review carousel, credited to the names they are published under |

All image files are in `assets/img`, including the still, `hero-poster.webp`. The film
is `assets/video/hero.mp4`. Copyright in the logo, the film, and every photograph
except the free-license ones listed below remains with House of Pies.

### On the prices and the menu

Menu items and prices were copied from the restaurant's public ordering page while
this project was being built. They are **representative, not a live price list**, and
they will drift as the restaurant changes its menu. Nothing here should be used to
work out what a meal actually costs.

### Why a real business

The assigned topic asks for a digital ordering system for a local business. Inventing
a restaurant would have made every hard part easy: no awkward hours to model, no
catering menu with a 48 hour rule, no items that are genuinely out of stock, and no
six locations on three different schedules. A real one meant the program had to
handle all of that.

## Map data

The streets, water, parks, creeks, airport runways, and their names on the Find a
restaurant map come from **OpenStreetMap**. Map data © OpenStreetMap contributors,
available under the Open Database License (ODbL 1.0). The map shows the same credit in
its bottom corner.

The data was downloaded once and saved; `scripts/build-houston-map.mjs` turns it into
`src/js/data/houstonMap.js`, so the site never fetches map data and works offline. The
outline of Texas and the highways drawn when the map is zoomed out are hand drawn for
this project.

## Free-license photographs

House of Pies has no photograph of some sides, drinks, bakery items and catering trays.
Those items show a photograph found through Openverse, a search engine for openly
licensed images. Each one allows reuse with credit, and each is credited below by title,
author and license. The files were only resized and saved as WebP, nothing else.

| File                                 | Title                                                          | Author                                        | License                                                               | Source                                                                     |
| ------------------------------------ | -------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `free/avocado.webp`                  | `Sliced Avocado on White Ceramic Plate - Credit to http://hom` | `Homedust`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/159630537@N08/28169857227)        |
| `free/bacon.webp`                    | `Bacon strips`                                                 | `Didriks from Cambridge, MA, USA`             | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://commons.wikimedia.org/w/index.php?curid=34969758)       |
| `free/bagel.webp`                    | `bagels`                                                       | `Muffet`                                      | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/53133240@N00/11424426503)         |
| `free/banana.webp`                   | `banana`                                                       | `keepon`                                      | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/44124364575@N01/15288615)         |
| `free/bavarian-chocolate-pie.webp`   | `Chocolate Mousse Pie with Chocolate Covered Strawberries`     | `Msmirlie2863 at English Wikipedia`           | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en/) | [original](https://commons.wikimedia.org/w/index.php?curid=25318294)       |
| `free/beef-fajitas.webp`             | `Beef Fajita`                                                  | `mastermaq`                                   | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/24311648@N00/2415579684)          |
| `free/biscuits.webp`                 | `Mmm... Buttermilk biscuits`                                   | `jeffreyw`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/7927684@N03/6340812760)           |
| `free/black-coffee.webp`             | `White cup of black coffee`                                    | `Jon-Isac Lindberg`                           | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en/) | [original](https://commons.wikimedia.org/w/index.php?curid=22722371)       |
| `free/blueberries.webp`              | `Yogurt Parfait with Blueberries`                              | `Pen Waggener`                                | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/46286575@N00/4903134042)          |
| `free/blueberry-muffin.webp`         | `Muffins aux myrtilles - Blueberry muffins`                    | `balise42`                                    | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/22722986@N08/7590898848)          |
| `free/bottled-water.webp`            | `Bottled water`                                                | `TheDigitel Myrtle Beach`                     | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/63360473@N08/6972595593)          |
| `free/brownie.webp`                  | `Chocolate Fudge Brownies`                                     | `startcooking kathy & amandine`               | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/70893713@N00/2760563950)          |
| `free/carrot-muffin.webp`            | `Carrot Muffins`                                               | `realfoodforager`                             | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/64326243@N07/8552975848)          |
| `free/cauliflower-wings.webp`        | `buffalo cauliflower 'wings'`                                  | `rjw1`                                        | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/48524258@N00/49587715152)         |
| `free/chicken-baked-potato.webp`     | `Untitled`                                                     | `MattCC716`                                   | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/27874898@N00/51712535060)         |
| `free/chicken-fajitas.webp`          | `Flickr elisart 324248450--Beef and chicken fajitas`           | `Elisa Arteaga from Caracas, Venezuela`       | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://commons.wikimedia.org/w/index.php?curid=2207963)        |
| `free/chicken-salad.webp`            | `Sorta' guacamole chicken salad 1`                             | `Kimtaro`                                     | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/51035729853@N01/3051140856)       |
| `free/chocolate-chip-cookie.webp`    | `Browned butter chocolate chip cookies`                        | `grongar`                                     | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/70757891@N00/7133349441)          |
| `free/coconut-macaroon.webp`         | `coconut macaroons`                                            | `Stacy Spensley`                              | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/21001756@N06/3396616267)          |
| `free/coffee-carafe.webp`            | `Gradiations on Coffee Carafe`                                 | `squirrelismyfriend`                          | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)       | [original](https://commons.wikimedia.org/w/index.php?curid=54704802)       |
| `free/cookies-and-milk.webp`         | `Cookies and Milk`                                             | `Skley`                                       | [CC BY-ND 2.0](https://creativecommons.org/licenses/by-nd/2.0/)       | [original](https://www.flickr.com/photos/49842283@N04/5425592753)          |
| `free/corned-beef-hash.webp`         | `Corned Beef Hash`                                             | `elsie.hui`                                   | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/91188380@N05/9037141055)          |
| `free/cottage-cheese.webp`           | `Cottage cheese`                                               | `stu_spivack`                                 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/35034346243@N01/12335426)         |
| `free/cottage-fries.webp`            | `oven-baked cottage fries`                                     | `Stacy Spensley`                              | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/21001756@N06/3521951977)          |
| `free/cream-puff.webp`               | `cream puff`                                                   | `stu_spivack`                                 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/35034346243@N01/193471590)        |
| `free/dinner-rolls.webp`             | `Mmm... fresh hot dinner rolls`                                | `jeffreyw`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/7927684@N03/8214213532)           |
| `free/english-muffin.webp`           | `Flickr jspatchwork 146937146--Making English muffins 03`      | `Jennifer from Columbia, South Carolina, USA` | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://commons.wikimedia.org/w/index.php?curid=2211095)        |
| `free/fish-fillet.webp`              | `Fried Fish Fillet`                                            | `chooyutshing`                                | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/25802865@N08/52508340602)         |
| `free/flour-tortillas.webp`          | `Flour tortillas`                                              | `Burger Baroness`                             | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/66787975@N00/2798034597)          |
| `free/french-fries.webp`             | `french fries`                                                 | `stu_spivack`                                 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/35034346243@N01/2932206250)       |
| `free/garden-salad.webp`             | `garden salad`                                                 | `tadd_debbie`                                 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/30304782@N00/2664190472)          |
| `free/garlic-toast.webp`             | `Home-made garlic bread`                                       | `visualdensity`                               | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/95436929@N00/262952165)           |
| `free/grilled-shrimp.webp`           | `The best grilled shrimp`                                      | `joebeone`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/71753172@N00/156550031)           |
| `free/grits.webp`                    | `Creamy coconut grits`                                         | `moonlightbulb`                               | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/24532534@N02/6838754547)          |
| `free/ham-and-eggs.webp`             | `Mmm... ham 'n eggs over easy`                                 | `jeffreyw`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/7927684@N03/5533239258)           |
| `free/ham-steak.webp`                | `ham steak`                                                    | `jeffreyw`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/7927684@N03/35366233895)          |
| `free/hash-browns.webp`              | `Hash Browns in Coconut Oil`                                   | `cheeseslave`                                 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/19359283@N00/7159593410)          |
| `free/hot-tea.webp`                  | `Fresh cup of tea`                                             | `DarkAura`                                    | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/81194226@N07/7740077532)          |
| `free/ice-cream-scoop.webp`          | `Mocha Ice cream`                                              | `gordonramsaysubmissions`                     | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/54397539@N06/5033870005)          |
| `free/iced-coffee.webp`              | `Cold-Brewed Iced Coffee`                                      | `thebittenword.com`                           | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/22198928@N00/2574630081)          |
| `free/key-lime-cheesecake.webp`      | `•Key Lime Cheesecake• Buy 1, Get 1 Cheesecake free using The` | `debbietingzon`                               | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/32031278@N03/26486222451)         |
| `free/mac-and-cheese.webp`           | `Macaroni and Cheese`                                          | `kalleboo`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/82365211@N00/2383484064)          |
| `free/mashed-potatoes.webp`          | `mashed potatoes with mushroom gravy`                          | `robanhk`                                     | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/35747367@N00/3078527658)          |
| `free/melon.webp`                    | `Sliced Open`                                                  | `Bruno Girin`                                 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/16405999@N00/74503976)            |
| `free/mexican-rock-cookie.webp`      | `lemon coconut snowballs`                                      | `Stacy Spensley`                              | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/21001756@N06/4162584598)          |
| `free/milk.webp`                     | `Glass of milk`                                                | `Marina Shemesh`                              | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/52743784@N05/6331771638)          |
| `free/mixed-cookies.webp`            | `Assorted Cookies`                                             | `JL7978`                                      | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/135471297@N08/22443542406)        |
| `free/mixed-vegetables.webp`         | `Sauteed Vegetables for Pasta`                                 | `Merelymel13`                                 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/62967061@N00/2455627047)          |
| `free/mushrooms.webp`                | `Garlic Sauteed Mushrooms`                                     | `mia3mom`                                     | [CC BY-ND 2.0](https://creativecommons.org/licenses/by-nd/2.0/)       | [original](https://www.flickr.com/photos/81316471@N00/369050122)           |
| `free/oatmeal.webp`                  | `Oatmeal, Part 2`                                              | `emmadiscovery`                               | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/8174757@N02/6835999820)           |
| `free/oatmeal-raisin-cookie.webp`    | `Chewy Vegan Oatmeal Raisin Cookies`                           | `Veganbaking.net`                             | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/31104779@N02/5580608975)          |
| `free/obrien-potatoes.webp`          | `Glazed Roots and Potatoes OBrien`                             | `Jamie from Toronto, ON`                      | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://commons.wikimedia.org/w/index.php?curid=11041377)       |
| `free/peaches.webp`                  | `[food] Apple pie with peach slices and whipped cream in a wh` | `David Jackmanson`                            | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/58301516@N00/39918324771)         |
| `free/philly-meat.webp`              | `Mmm... cheesesteak fries`                                     | `jeffreyw`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/7927684@N03/8577810803)           |
| `free/pickles.webp`                  | `We didn't have time to make fermented dill pickles, so we ma` | `izik`                                        | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/48889038283@N01/35774771041)      |
| `free/pineapple.webp`                | `Pineapple chunks`                                             | `andrewmalone`                                | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/41894170049@N01/2221241582)       |
| `free/pumpkin-cheesecake.webp`       | `pumpkin cheesecake`                                           | `Muffet`                                      | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/53133240@N00/11133921764)         |
| `free/raisin-toast.webp`             | `cinnamon raisin bread`                                        | `stu_spivack`                                 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/35034346243@N01/565550165)        |
| `free/red-velvet-cake.webp`          | `Red Velvet Cake`                                              | `Southern Foodways Alliance`                  | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/25257922@N07/2610840815)          |
| `free/refried-beans.webp`            | `refried beans`                                                | `goodiesfirst`                                | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/49215102@N00/2337473419)          |
| `free/ribeye-steak.webp`             | `Grilled grass-fed ribeye steak`                               | `SaucyGlo`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/67238971@N04/6893013551)          |
| `free/root-beer-float.webp`          | `alcoholic root beer floats`                                   | `Stacy Spensley`                              | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/21001756@N06/9198956404)          |
| `free/sandwich-platter.webp`         | `Bebe's Kosher sandwich platter`                               | `kurmanstaff`                                 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/62558987@N07/49494387337)         |
| `free/sausage-patties.webp`          | `Sausage patties`                                              | `stu_spivack`                                 | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/35034346243@N01/3954304)          |
| `free/scrambled-eggs.webp`           | `Scrambled eggs`                                               | `vidalia_11`                                  | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/56832361@N00/144821744)           |
| `free/single-pancake.webp`           | `Tempo Pancakes`                                               | `orijinal`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/48600098077@N01/6202277505)       |
| `free/smoked-sausage.webp`           | `Munich-Style Smoked Sausage and Sauerkraut at the Jägerhoff ` | `sillygwailo`                                 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/35034348378@N01/194228005)        |
| `free/sparkling-water.webp`          | `Water Pouring Over Glass of Ice`                              | `StockPhotosforFree.com`                      | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/79249118@N05/7190209429)          |
| `free/spinach.webp`                  | `Sauteed Spinach`                                              | `Laurel Fan`                                  | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/18295242@N00/2128310714)          |
| `free/strawberries.webp`             | `Fresh Strawberries Bowl`                                      | `Untitled`                                    | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)         | [original](https://www.rawpixel.com/image/5967039/fresh-strawberries-bowl) |
| `free/strawberry-lemonade.webp`      | `Strawberry Lemonade (7.365)`                                  | `twodolla`                                    | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/76991932@N00/5914072267)          |
| `free/strawberry-spinach-salad.webp` | `Strawberry + Spinach Salad (Shot B)`                          | `Plat`                                        | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/21993940@N00/3435147507)          |
| `free/strawberry-sundae.webp`        | `Strawberry ice cream sundae`                                  | `Ben Sutherland`                              | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/60179301@N00/38902692)            |
| `free/sweet-potato-fries.webp`       | `sweet potato fries`                                           | `Stacy Spensley`                              | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/21001756@N06/3001628444)          |
| `free/texas-toast.webp`              | `Dunkin' Donuts Texas Toast Grilled Cheese Sandwich`           | `theimpulsivebuy`                             | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/27410581@N07/6617348909)          |
| `free/tomatoes.webp`                 | `fresh sliced tomatoes and lettuce`                            | `Geoff Peters 604`                            | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/54359128@N00/3312910735)          |
| `free/turkey-sandwich.webp`          | `Mesquite Turkey Sandwich - 1`                                 | `The Marmot`                                  | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/38142119@N00/15046644535)         |
| `free/utensils.webp`                 | `An Empty Plate`                                               | `Karithina`                                   | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)       | [original](https://www.flickr.com/photos/40562633@N06/4063027269)          |
| `free/wheat-toast.webp`              | `Whole Wheat Toast`                                            | `gavinmahalo`                                 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/144095318@N08/27430309262)        |
| `free/white-toast.webp`              | `Buttered toast`                                               | `Kai Hendry`                                  | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/16105436@N00/964165148)           |
| `free/yogurt.webp`                   | `start with yogurt`                                            | `Stacy Spensley`                              | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)             | [original](https://www.flickr.com/photos/21001756@N06/3478324539)          |

## Everything else

**Code.** Every line was written for this project. No template, starter, boilerplate,
or example project was used, and nothing was copied from another codebase.

**Libraries.** None at runtime. See [LIBRARIES.md](LIBRARIES.md) for the full list and
for the one optional development tool.

**Learning.** **W3Schools** was the reference for HTML, CSS, and JavaScript, and **YouTube**
tutorials helped along the way.

**AI model.** When AI answers are switched on, the Pie Assistant's replies are written
by **Llama 3.3 70B**, made by Meta and used under the Llama 3.3 Community License, and
reached through **OpenRouter**, which passes each request to a hosting company such as
Groq. The assistant says "Built with Llama 3.3" whenever AI answers are switched on. The
prompt it is given, the rules it answers under, and everything around it were written
for this project; the model itself is theirs.

**Fonts.** Two, both the ones House of Pies uses on its own site, and both under the
SIL Open Font License 1.1, which permits redistribution:

| Face       | Designer                       | Source       |
| ---------- | ------------------------------ | ------------ |
| Bebas Neue | Ryoichi Tsunekawa, Dharma Type | Google Fonts |
| Parkinsans | Commissioned by Parkinson's UK | Google Fonts |

The two Latin subsets ship in `assets/fonts` and total 42 KB. They are served from
there rather than from Google because the program has to work with no internet, and a
webfont that fails to arrive would drop the whole interface back to a system sans.

The license requires the copyright notice and license text to travel with the font
files, so both sit beside them, unedited and named after the face they cover:

| File                              | Covers                   | Copyright                            |
| --------------------------------- | ------------------------ | ------------------------------------ |
| `assets/fonts/OFL-BebasNeue.txt`  | `bebas-neue-latin.woff2` | Dharma Type, 2010                    |
| `assets/fonts/OFL-Parkinsans.txt` | `parkinsans-latin.woff2` | The Parkinsans Project Authors, 2024 |

`npm run build` copies the whole `assets` folder next to `dist/standalone.html`, so
the licenses travel with the offline build as well as with the repository.

**Guest reviews.** The five reviews in the carousel are real reviews House of Pies
publishes on its own home page, reproduced in full and credited to the
name the restaurant displays each one under.

Four changes. Taman's review separates two clauses with a hanging dash and Ymelis's
with three hyphens, and each is written as a comma so it does not read as a rendering
fault. Two guests misspelled a dish, "calm chowder" and "Bayoo goo", and each is
corrected inside square brackets, the usual mark for a word changed in a quote, since
a judge reading the screen cannot tell a guest's typo from ours. Nothing else is
altered.

Copyright in the words remains with the people who wrote them. The screen says
underneath where they came from, so nobody reads them as reviews of this program.

**Icons.** The small pictures on tiles with no photograph are standard Unicode emoji,
rendered by the reader's own device. No icon set was downloaded or bundled.

**Colors.** Taken by eye from the restaurant's own signage and menu boards, and
defined in `src/css/tokens.css`.

**Sales figures.** Every number in the reports is generated by
`src/js/data/seedOrders.js` from a fixed seed. None of it is real House of Pies
trading data, and none of it is claimed to be.
