# User guide

Inside the program, **Help** has short articles on the same topics. That is the place
to look during a demonstration.

## Ordering

**Pick a restaurant first.** The first time you open the menu, your order, or checkout,
the site asks which restaurant you are ordering from. Find a restaurant lists all six
with a live open or closed badge, hours, and phone numbers, beside a map of Texas with
each one marked. Type a town or a ZIP code to sort them nearest first, or press a pin.
Once you choose, you go straight on to where you were headed, and the choice is
remembered. To change it later, press the restaurant name in the header. Hours differ: Fuqua never closes, Katy runs around the clock on weekends, and
the other four run 7:00 AM to midnight. Delivery areas differ too, so the choice
changes where you can have it delivered and which times you can pick.

**Find something.** The menu holds 426 items across 34 categories.

- The menu opens on the house favorites. The strip under the header lists every
  category. Press one to see it, or use the arrows at either end to scroll the strip.
- The magnifying glass at the start of the strip opens search. It offers a few
  suggested searches and every category before you type. It matches item names
  first and ingredients second, so searching `pecan` puts the pecan pies above a
  burger that happens to mention pecans. A one letter typo still finds the dish, and
  a diet such as `vegetarian` finds everything tagged with it.
- The filters above the items narrow to vegetarian, vegan, sugar free, or seasonal,
  and **Available now** hides anything sold out. Sort by best match, price either way,
  or name.

**Add it.** Press **Add** on any tile to put one in your order straight away. Open an
item instead to see the price, ingredients, dietary tags, and allergens.
Choose a quantity and add it. The stepper will not go past what the restaurant has
left, and it says how many that is.

If something is sold out it stays on the menu, grayed out, and its page offers three
alternatives from the same part of the menu at a similar price.

**About the photos.** Most items show a photo of that exact dish, from the
restaurant's own online menu or, where it had none, a free-license photo of the same
food, credited in [CREDITS.md](CREDITS.md). A couple show their category's photo
instead, and say so under the picture. The rest get a drawn tile, because a drawing is
better than a photo of the wrong food.

**Set a spending limit, if you want one.** Press the bag icon at the top right, type
what you want to stay under in **Spending limit**, and press **Set limit**. The limit
is measured against the full total including tax, because that is the figure that
leaves your account. You get a warning as you approach it, and if you
pass it checkout is blocked and the cheapest item that would bring you back under is
named.

**Choose how you want it.** Pickup, delivery, or dine in. Delivery orders start at
$15.00, and the $4.99 delivery fee is waived from $35.00.

**Enter a promo code, if you have one.** Ask the assistant "Any discounts?" and it
lists the codes. A discount comes off before tax is worked out. `FREEDELIVERY` works
differently: on a delivery order it covers the delivery fee and leaves the food price
alone. If a saved code does not take anything off yet, the cart says why.

**Check out.** You will be asked for a name, phone number, email, card number,
expiration date, security code, and a time. A time on a later day shows the day, such
as `Wed 7:00 AM`. Delivery orders also ask for a street address and ZIP code. Pickup
and dine in orders do not, since nothing would use them.

Every field is checked when you leave it. Pressing Place order then runs the checks
that need the whole order, such as whether the restaurant delivers to your ZIP and
whether your time is far enough out for what is in the cart.

**No payment is taken.** Nothing is sent anywhere and no card number is stored. Only
the last four digits reach the saved order so a receipt can identify the card.

## After ordering

**Find it again.** Recent orders, at the bottom of the cart, lists every order placed on
this device, along with some sample history, even when the cart is empty. Press the bag
icon at the top right to get there.

**Follow it.** Orders move through Received, Baking, Ready, and Complete.

**Change or cancel it.** While an order is still Received you can change any
quantity on it, or cancel it outright. A change keeps the tip you picked, and it cannot
take a delivery order under the $15.00 minimum. Once the kitchen starts, neither is
offered: the ingredients are committed whatever anyone decides. Canceling puts the
stock back.

**Order it again.** Press **Order this again** on any order. Its items go into your
current cart at today's prices. Anything sold out is left out, an item with fewer
left than you ordered goes in with what there is, and the message says which.

**Print a receipt.** The print view strips the navigation and buttons out.

**Review your spending.** Press **See your spending** under the list. It totals what you have spent over 30,
90, or 365 days and names what you order most, with a button to order it again.

## Asking the assistant

Press the round chat button in the bottom right corner of any page. The chat opens
above it, and the page behind keeps working; on a phone it takes the whole screen. It reads
the live menu, stock, cart, and orders, so what it says matches what the screens show.

**Two ways it can answer.** With a key saved under **AI settings** at the bottom of the
chat, questions go to Llama 3.3 through OpenRouter and the answers are written fresh.
Without a key it answers from this device, with no internet. If the AI cannot be
reached, or the key is rejected, the built in answers take over and the reply says so.
The line under the title says which one is switched on.

The key is kept in this browser only. Reset all data does not remove it; the Remove
key button does.

Things you can ask it:

- **About a dish.** What it costs, what is in it, where it is on the menu, whether it is
  vegan, and how it compares with another one. "How much for 2 cheeseburgers and a coke"
  adds them up with the tax.
- **For part of the menu.** "Vegan pies under $5", "breakfast without eggs", "cheapest
  burger". Every condition is applied. If nothing fits, it says so.
- **A second question.** After a dish, "is it vegan" means that dish. After a list, "any
  under $5" narrows the same list.
- **About a restaurant.** Hours on a given day or time, a phone number, the closest one
  to a ZIP code or town, and whether it delivers there.
- **About your order.** What is in your cart, where your order is, promo codes, spending
  limits, tips, and receipts.

**It can see the page you are on.** On any page you can ask "what am I looking at", "how much
is the second one", or "which of these is cheapest". If something is stuck, ask "why can't I
check out", "what does this error mean", or "why don't I see the pecan pie", and it reads the
reason off the page: a spending limit, an empty box, a sold out dish, or a filter that is on.
It never reads what you type into a form.

**It goes by what it already knows.** Pick Cypress, or just say "im in cypress", and "are
you open", "do you deliver", and "what is your number" are answered for Cypress. A ZIP code,
a town, or a neighborhood such as the Heights works too. If your order is set to a
different restaurant, it says so. Ask "which ones are open" to hear about all six. With a
dish on screen, "is this vegan" means that dish, and "does my cart have nuts" checks what
is in your cart. Where you say you are is forgotten when the page reloads.

When the site does not have the answer, such as parking or wifi, it says so and gives the
phone number of the restaurant you picked. It never calls a dish safe for an allergy.

Ask how to do something and it answers with the route, such as "the bag icon at the
top right > Spending limit > type the amount > Set limit". The routes are written down
in `src/js/data/sitePaths.js`, using the labels as they appear on screen.

Under an answer are tiles for the dishes it names, with their live price and stock.

It copes with typos, and if it does not understand, it offers the nearest topics. The
suggested questions just above the box always get an answer.

## The staff area

Press **Sign in** at the top right, then **Staff sign in**. The PIN is **1967**, shown as a hint under the field that asks for it
so nobody trying the program is locked out. It is not security and does not pretend
to be.

**Order queue.** Orders placed on this device, newest first. One button moves a
ticket to its next stage. The ninety days of past orders are not here; they are what
the reports are for.

**Inventory.** Search or filter to what is running low. Change any stock number, or
mark something sold out. The change takes effect on the customer side immediately:
the item is grayed out on the menu, refuses to go into a cart, and starts offering
substitutes.

**Reports.** Choose a date range and filter by restaurant or order type. Four headline
figures show the change from the period before. Press one to measure the trend and the
table by it. The trend draws each day against the period before, and reads out any day
you point at. Below it are the busiest days or hours, and the split between pickup,
delivery, and dine in. Press an order type to see the report for it alone. You can group the table seven ways, sort it by any column heading, and
search it. **Export CSV** and **Print** are at the top of the page.

**Ask about this report** sits beside the charts. It opens by summing up what is on the
page. Ask it something like “why did revenue change”, “how did Katy do last week”, or
“what is running low”. **Show on the report** sets the page to match the answer. It
works with no internet, and answers with Llama 3.3 when a key is saved in the Pie
Assistant's AI settings.

**Reset all data** returns everything to a fresh install and rebuilds the ninety days
of history. Worth doing between demonstrations.
