#!/usr/bin/env python3
"""
Static site generator for the Neatly Nash marketing site.
No Node/npm required — stitches templates/ + static/ into dist/.
Run: python3 build.py
"""
import hashlib
import html
import json
import re
import shutil
from datetime import date
from pathlib import Path
from string import Template

ROOT = Path(__file__).parent
TEMPLATES = ROOT / "templates"
STATIC = ROOT / "static"
DIST = ROOT / "dist"

# Live site 301s the bare domain to www, so canonicals, sitemap and schema use www.
SITE_URL = "https://www.neatlynash.com"
SITE_NAME = "Neatly Nash"
TAGLINE = "Less to manage. More to love."
FOUNDER = "Krista Halliwell"
PHONE_DISPLAY = "(615) 555-0148"
PHONE_TEL = "+16155550148"
EMAIL = "hello@neatlynash.com"
OPENING_YEAR = "2027"
BUSINESS_ID = f"{SITE_URL}/#business"
FOUNDER_ID = f"{SITE_URL}/about/#krista"
# Mount Juliet city center. Only the town is published, never a street address.
GEO = {"@type": "GeoCoordinates", "latitude": 36.2001, "longitude": -86.5186}

# Order matches the service-area line used across the site (README + mockups).
SERVICE_AREA_TOWNS = [
    "Nashville", "Franklin", "Brentwood", "Nolensville",
    "Hendersonville", "Mount Juliet", "Gallatin", "Lebanon",
]

# Anchor ids match templates/pages/services.html.
SERVICES = [
    ("reset", "The Reset",
     "One pantry, closet, or playroom, sorted, set up, and labeled in one day, with donations taken the same day."),
    ("weekday-fix", "The Weekday Fix",
     "Two days on everything a school morning touches: the drop zone, mudroom, laundry room, and lunch station."),
    ("whole-home", "Whole Home",
     "The whole house organized room by room in phases over four to six weeks, so it stays livable the whole time."),
    ("move-in", "Move-In Ready",
     "Unpacking and setup in a new house, including new construction, so nothing ends up boxed in the garage."),
    ("dorm-room", "Dorm Room Setup",
     "The closet, desk, and storage in a college dorm room set up in one day during move-in week."),
    ("seasonal-tune-up", "Seasonal Tune-Up",
     "Half a day, four times a year, to clear out what's outgrown, reset the pantry, and swap seasonal things."),
]

# ---------------------------------------------------------------------------
# Town page content. Each town is genuinely different: different
# neighborhoods, different starting point, different questions. Do NOT
# collapse this into a single generic paragraph with the name swapped —
# that's the one thing the handoff doc explicitly warns will tank rankings.
# Neatly Nash opens in 2027, so nothing here may describe a finished client
# job; "start" is where Krista would begin in a typical house in that town.
# ---------------------------------------------------------------------------
TOWNS = [
    dict(
        slug="home-organizer-franklin-tn", name="Franklin",
        h1="Home organizing in Franklin",
        intro="Franklin has two kinds of houses, and they need opposite things. The newer builds in Westhaven and Berry Farms tend to have a huge pantry and almost no drop zone, so everything piles up on the kitchen island. The older houses off Lewisburg Pike and around downtown have the closets but not the kitchen space, so the pantry has to earn every inch.",
        local2="Franklin is in Williamson County, and a lot of families here are juggling school, sports, and work before anyone gets home in the evening. I plan around that. The pantry and the drop zone come first because they touch every school day, and I work between drop-off and pickup so the house is back to normal by the time the kids walk in.",
        c1t="No travel fee", c1b="Franklin is inside my regular service area. The quote you get is the quote you pay.",
        c2t="Donations stay local", c2b="Everything goes to a Franklin drop-off the same day, and the receipt comes to you.",
        c3t="School-hours work", c3b="I start after drop-off and finish before pickup, so the house is yours again by three.",
        start="In a lot of Cool Springs and Westhaven houses, the pantry is big but nobody can reach past the second shelf. I'd move the everyday food down, give each kid a labeled snack bin at their height, and put the bulk backstock up high where it belongs. That way the afternoon snack stops running through Mom.",
        faqs=[
            ("What does a home organizer cost in Franklin?",
             "You get one flat price for the whole job, quoted the same day as your free twenty-minute walkthrough. Bins and baskets are separate, bought at cost, and I use whatever you already own first."),
            ("Do you charge a travel fee to Franklin?",
             "No. Franklin is inside my regular service area, so the price from your walkthrough is the price you pay."),
            ("Can you work while my kids are at school?",
             "Yes. On most jobs I start after drop-off and finish before pickup, so the house is yours again when the kids get home."),
        ],
        nearby=["home-organizer-brentwood-tn", "home-organizer-nolensville-tn"],
        posts=["pantry-organization-nashville-humidity", "closet-systems-for-growing-kids"],
        cta="Book a Franklin walkthrough",
    ),
    dict(
        slug="home-organizer-brentwood-tn", name="Brentwood",
        h1="Home organizing in Brentwood",
        intro="Brentwood houses are big, which sounds like it should make this easier and usually makes it harder. More square footage means more places for a thing to end up, and a bonus room that quietly becomes storage. Whether it's Governors Club, Annandale, Sunset Hills, or the older streets near Maryland Farms, the job here is almost always about giving things one obvious home instead of four possible ones.",
        local2="A lot of Brentwood homes were built with a formal living room and a formal dining room, and many families don't use them the way the floor plan intended. Those rooms tend to collect whatever doesn't have a place yet. They don't all need to become something new, but each one should have one job, so things stop drifting into it.",
        c1t="Big houses, real plans", c1b="Whole-home work here runs in phases so you're never living in a construction zone.",
        c2t="One person, no crew", c2b="One person, in and out, no crew in your house and nothing photographed without your okay.",
        c3t="Twenty-five minutes away", c3b="Close enough that a follow-up visit is easy, which is when most of this actually gets fine-tuned.",
        start="I'd usually start with the bonus room. In a lot of Brentwood houses it sits over or off the garage and becomes the place everything goes to be dealt with later. I'd sort it into a few clear categories, take the donations with me the same day, and turn it back into a room the family uses, which is often a playroom.",
        faqs=[
            ("Do you do whole-home organizing in Brentwood?",
             "Yes, and in a house this size I recommend it in phases over four to six weeks rather than all at once. We start with the rooms your weekday actually touches and work outward, so the house stays livable the entire time."),
            ("Will a crew come into my Brentwood home?",
             "No. I'm the one person on every job, start to finish, and nothing in your house gets photographed without your okay."),
            ("How far is Brentwood from you?",
             "About twenty-five minutes from my house in Mount Juliet. It's inside my regular service area, so there's no travel fee, and coming back for a follow-up is easy."),
        ],
        nearby=["home-organizer-franklin-tn", "home-organizer-nolensville-tn"],
        posts=["whole-home-organizing-in-phases", "playroom-systems-for-toddlers"],
        cta="Book a Brentwood walkthrough",
    ),
    dict(
        slug="home-organizer-nolensville-tn", name="Nolensville",
        h1="Home organizing in Nolensville",
        intro="Nolensville is mostly young families in newer neighborhoods like Bent Creek, Silver Stream Farm, and Burkitt Place, and the houses have a very particular problem. The builder pantry is a deep rectangle with wire shelving and no zones, and the mudroom is a bench with three hooks for a family of five. Both are fixable in a day, and both give back more morning time than anything else in the house.",
        local2="Nolensville has grown fast, and a lot of families here moved in within the last few years. That means many houses are still at the stage where boxes from the move are in the garage and the pantry is set up the way it was on the first night. That's a good time to fix it, before the habits around the piles settle in.",
        c1t="Builder pantry fixes", c1b="The deep wire-shelf pantry in most of these homes is the job I expect to see most out here.",
        c2t="Growing families", c2b="Set up to survive a kid moving up a size, a sport starting, and a baby arriving.",
        c3t="No travel fee", c3b="Nolensville is inside my regular service area, so scheduling is flexible and follow-ups are easy.",
        start="I'd start with the mudroom, because in a lot of these houses the bench is too buried to sit on once fall sports start. Each kid gets one labeled bin and a hook at their height instead of Mom's, and a basket by the door holds whatever has to go back to school tomorrow.",
        faqs=[
            ("How long does a pantry take in Nolensville?",
             "One day for almost every pantry in these neighborhoods. The builder floor plans out here repeat a lot, so the layout that works in one house usually works in the next."),
            ("Can you help before we move into a new build?",
             "Yes. We can do the walkthrough over video with your floor plan and decide where everything will go, then schedule Move-In Ready for after closing."),
            ("Is there a travel fee to Nolensville?",
             "No. Nolensville is in my regular service area, so the price from your walkthrough is the price you pay."),
        ],
        nearby=["home-organizer-brentwood-tn", "home-organizer-franklin-tn"],
        posts=["new-construction-move-in-mount-juliet-nolensville", "drop-zone-mudroom-school-mornings"],
        cta="Book a Nolensville walkthrough",
    ),
    dict(
        slug="home-organizer-mount-juliet-tn", name="Mount Juliet",
        h1="Home organizing in Mount Juliet",
        intro="This is home. I live here, my kids go to school here, and I know the difference between organizing a house in Providence, in Nichols Vale, and in one of the older places off Lebanon Road. Being ten minutes away changes what I can offer: I can come back, I can drop off labels, and I can take the donation tote when it fills up again.",
        local2="Mount Juliet has grown a lot, and the houses show it. Newer neighborhoods like Providence have open kitchens and walk-in pantries, while the older homes off Lebanon Road tend to have smaller kitchens and more closets. The north side of town sits along Old Hickory Lake, so some garages here are holding lake gear too.",
        c1t="I live here", c1b="Mount Juliet is my home town, not a service area I drive to.",
        c2t="Easy follow-ups", c2b="Ten minutes away means I can swing back when something stops working, not schedule it for next month.",
        c3t="Donation pickups", c3b="When your tote fills up again, text me. I'll come get it.",
        start="In a lot of Providence kitchens, the breakfast and lunch supplies end up spread across four different cabinets. I'd move everything for breakfast and lunch to one shelf by the fridge, at a height a nine-year-old can reach, so the kids can start packing their own.",
        faqs=[
            ("Are you local to Mount Juliet?",
             "Yes, I live here. Neatly Nash is based in Mount Juliet, so there's no travel charge, scheduling is flexible, and coming back for a follow-up is a ten-minute drive instead of a project."),
            ("Can you come back if something stops working?",
             "Yes. If something I set up doesn't hold, I come back and fix it. In Mount Juliet that's a short drive, so it doesn't have to wait."),
            ("What happens to donations after the job?",
             "They leave with me the same day, and I send you the receipt. If your donation tote fills up again later, text me and I'll come get it."),
        ],
        nearby=["home-organizer-lebanon-tn", "home-organizer-hendersonville-tn"],
        posts=["new-construction-move-in-mount-juliet-nolensville", "when-organization-stops-working"],
        cta="Book a Mount Juliet walkthrough",
    ),
    dict(
        slug="home-organizer-hendersonville-tn", name="Hendersonville",
        h1="Home organizing in Hendersonville",
        intro="Hendersonville comes with lake gear. Houses around Old Hickory Lake, Indian Lake, and Sanders Ferry have life jackets, towels, coolers, and folding chairs that need somewhere to live for eight months of the year and somewhere reachable for four. That seasonal swing is the whole job out here, and it's the reason a quarterly reset makes more sense in this town than most.",
        local2="Hendersonville calls itself the City by the Lake, and lake life shapes how a lot of houses here get used. On summer weekends the gear goes in and out of the garage constantly, so it needs to be easy to grab and easy to put back wet. The rest of the year, it needs to be up and out of the way so the garage can hold everything else.",
        c1t="Lake gear storage", c1b="A real place for the life jackets, coolers, and towels, in season and out.",
        c2t="Seasonal swaps", c2b="The quarterly tune-up exists for houses like these, where half the stuff changes twice a year.",
        c3t="Garages included", c3b="In most houses out here I'd start in the garage, because that's where the lake things actually live.",
        start="I'd start in the garage, especially if the boat gear and the Christmas bins have merged into one pile. I'd split it into in-season and out-of-season, put the out-of-season things up on a shelf, and give every kid's life jacket a labeled hook they can reach themselves.",
        faqs=[
            ("Do you organize garages in Hendersonville?",
             "Yes, and out here the garage is usually where I'd start. Lake and seasonal gear is what fills a Hendersonville house, and once the garage has zones, the rest of the house stops absorbing the overflow."),
            ("How often should a lake house be reset?",
             "Four times a year works well, and that's what the Seasonal Tune-Up is. It's half a day each time, so the lake gear comes down in the spring and goes back up in the fall."),
            ("Is there a travel fee to Hendersonville?",
             "No. Hendersonville is inside my regular service area, and the price from your walkthrough is the price you pay."),
        ],
        nearby=["home-organizer-gallatin-tn", "home-organizer-mount-juliet-tn"],
        posts=["seasonal-resets-tennessee-weather", "when-organization-stops-working"],
        cta="Book a Hendersonville walkthrough",
    ),
    dict(
        slug="home-organizer-gallatin-tn", name="Gallatin",
        h1="Home organizing in Gallatin",
        intro="Gallatin runs from historic houses around the downtown square to new construction out by Station Camp and the lake neighborhoods at Fairvue and Foxland Harbor. The old houses have beautiful rooms and almost no closets, which means storage has to be built rather than found. The new ones have the closets and no plan for them. Both are solvable, but not the same way.",
        local2="Gallatin is the county seat of Sumner County, and it has added a lot of new neighborhoods around its older core. That means a walkthrough here could be in a house that's close to a hundred years old or one that was finished last spring. The first question is the same in both: where does the house run out of room, and what is filling it?",
        c1t="Old houses welcome", c1b="Historic homes near the square need built storage, not more bins. I plan around what the house doesn't have.",
        c2t="New builds too", c2b="Out toward Station Camp it's the opposite problem: plenty of space, no plan for it.",
        c3t="Half an hour out", c3b="Gallatin is a regular route for me, with no travel fee and full-day availability.",
        start="In an older house near the square, I'd often start with a kids' room where one closet has to hold clothes for two kids. I'd add a low rod and labeled drawers, move the off-season clothes to under-bed storage, and keep only what fits right now in the closet.",
        faqs=[
            ("Can you organize an older home in Gallatin?",
             "Yes, and older homes are some of my favorite work. When a house has no closets, the answer is usually vertical storage and honest editing rather than more containers, and I'll tell you which one your house needs before you spend anything."),
            ("Do you work in the lake neighborhoods?",
             "Yes. Fairvue and Foxland Harbor are in my service area, and the garage and the seasonal gear are a good place to start in those houses."),
            ("Is there a travel fee to Gallatin?",
             "No. Gallatin is a regular route for me, with full-day availability and no travel fee."),
        ],
        nearby=["home-organizer-hendersonville-tn", "home-organizer-lebanon-tn"],
        posts=["closet-systems-for-growing-kids", "seasonal-resets-tennessee-weather"],
        cta="Book a Gallatin walkthrough",
    ),
    dict(
        slug="home-organizer-lebanon-tn", name="Lebanon",
        h1="Home organizing in Lebanon",
        intro="Lebanon is fifteen minutes from my house, so I'm out here often. The neighborhoods around Five Oaks, Hunters Point, and the streets near Castle Heights range from older homes with small kitchens to newer places with more room than plan. What I hear most from Lebanon parents is that the house works fine until school starts, and then the mornings fall apart.",
        local2="Lebanon is the county seat of Wilson County, with an older downtown around the square, Cumberland University, and plenty of newer subdivisions. The older homes need storage that works in a small kitchen. The newer ones need a plan for the extra room before it fills up with whatever didn't get unpacked.",
        c1t="Closest to home", c1b="Fifteen minutes from me, so scheduling is easy and so is coming back.",
        c2t="Back-to-school resets", c2b="The drop zone, the lunch station, and the laundry, done in the two weeks before school starts.",
        c3t="Whole house or one room", c3b="Start with one space and see how it holds. A pantry is a good first room.",
        start="I'd start with the entry table if it's carrying backpacks, mail, shoes, and sports gear all at once. Each of those four things would get its own spot, most of them at kid height, so the table can go back to being a table.",
        faqs=[
            ("How much notice do you need in Lebanon?",
             "Usually a week or two, and less than that in the off season. Lebanon is my closest service area after Mount Juliet, so I can often fit in a walkthrough within a few days of you reaching out."),
            ("When should I book a back-to-school reset?",
             "The two weeks before school starts are the best time, so the drop zone, the lunch station, and the laundry are ready for the first morning. That's The Weekday Fix, and it helps to reach out early in the summer."),
            ("Should I start with one room or the whole house?",
             "One room is a good place to start if you're not sure. The pantry or the drop zone usually gives back the most time, and you'll see how it holds before you decide on more."),
        ],
        nearby=["home-organizer-mount-juliet-tn", "home-organizer-gallatin-tn"],
        posts=["drop-zone-mudroom-school-mornings", "when-organization-stops-working"],
        cta="Book a Lebanon walkthrough",
    ),
]
TOWNS_BY_SLUG = {t["slug"]: t for t in TOWNS}

FAQS = [
    ("How much does a home organizer cost in Nashville?",
     "You get one flat price for the whole job, and you get it the same day as your walkthrough. The walkthrough takes about twenty minutes, at your house or over video, and it's free. Bins and baskets are quoted separately and bought at cost, so you can see exactly what you're paying for."),
    ("How long does a pantry take?",
     "One day, start to finish, for most kitchens. That includes emptying every shelf, throwing out what expired, grouping what's left, labeling the bins, and taking the donations with me when I go."),
    ("Do I need to clean up before you come?",
     "No, and please don't. Seeing the space the way it actually gets used is how I figure out where things should live. A pre-cleaned room tells me nothing."),
    ("What happens to the things I don't keep?",
     "I load them in my car and drop them off the same day, and I send you the donation receipt. Nothing leaves your house without you saying yes to it first."),
    ("Do you bring the bins and baskets?",
     "Yes. I measure during the walkthrough, send you the list with prices before I buy anything, and we use whatever you already own first. You are never charged a markup on containers."),
    ("Do I have to be home the whole time?",
     "No. Most clients are on calls or out of the house. I'll need you for about fifteen minutes at the start and twenty minutes at the end, and I'll text you photos if anything needs a decision."),
    ("What areas do you serve?",
     "Nashville, Franklin, Brentwood, Nolensville, Hendersonville, Mount Juliet, Gallatin, and Lebanon. I'm based in Mount Juliet, and there's no travel fee anywhere in that list."),
    ("Will it actually stay organized?",
     "That depends on whether the setup fits how your family already moves, which is the part I care most about getting right. I leave a printed card with five habits specific to your house, plus blank labels, and I come back a few months later to see how it held."),
    ("Can I send photos or a video before the walkthrough?",
     "Yes, and it helps. You can add up to five photos on the booking form, and paste a link to a video or text it to me. I use them to plan the walkthrough so we can spend those twenty minutes on how your family uses the space. Your flat price still comes from the walkthrough itself, and I delete the photos once your job is done."),
    ("Is this safe for toddlers and young kids?",
     "Yes, and I think about it in every house with little ones, including my own. Anything a toddler can reach gets set up for a toddler, with lightweight open bins down low and nothing glass on the bottom shelves. Cleaning supplies and medicine move up high or behind a latch. If a dresser or bookshelf isn't anchored to the wall, I'll point it out so you can get it done. For gates and cabinet locks, I'd send you to a childproofing company, since that's their specialty and not mine."),
    ("What about toy clutter and playrooms?",
     "Playrooms are one of the rooms I most like helping with, because toys come into a house with kids faster than anything else. I set them up so a two-year-old can put things away without help, with open bins and a picture on each label for kids who can't read yet. Only some of the toys stay out, and the rest go into a rotation bin in a closet so you can swap a few things every couple of weeks. In my house, the kids play longer when there's less out, and cleanup goes a lot faster."),
    ("Do you handle sentimental items I'm not ready to let go of?",
     "Yes, and I'll never push you to get rid of them. Nothing leaves your house unless you say yes. For things you aren't sure about, I set aside one box, write the date on it, and put it somewhere out of the way, so you can decide later without the pressure of today. For the things you know you're keeping, like baby clothes or your grandmother's dishes, I'd rather find them a good spot than hide them in the attic."),
    ("How big does a pantry need to be for a one-day Reset?",
     "There isn't a size cutoff. Most pantries, from a reach-in cabinet to a walk-in, fit in one day. What decides it is how much is in there and whether the kitchen cabinets are part of the job too. I'll tell you during the walkthrough if I think yours needs more than a day, before you've paid for anything."),
    ("What if my house is a new build or still under construction?",
     "That's a good time to call me. If you've already moved in, Move-In Ready gets the boxes unpacked and every room set up before habits form around the piles. If the house is still being built, we can do the walkthrough over video with your floor plan, so you know where the pantry and the drop zone will go before the moving truck comes. Then we schedule the unpacking for after closing."),
    ("Can you work around a newborn's sleep schedule?",
     "Yes. I've had a newborn in the house, and I know a nap is not something to mess with. It's just me, so it stays quiet. I'll work in a room away from the nursery while the baby sleeps and save the louder jobs, like breaking down boxes, for when everyone is awake. If the day goes sideways, we can stop and pick it back up another day."),
    ("What makes Neatly Nash different from a big-box store service or a DIY app?",
     "A store's organizing service is usually built around the products that store sells. I don't sell products. We use what you already own first, and if you need bins, I buy them at cost with no markup. A DIY app can give you a good plan, but you still do all of the work yourself, usually at night after the kids are in bed. With me, one person does the sorting and setup with you, takes the donations the same day, and comes back if it doesn't hold."),
]

# ---------------------------------------------------------------------------
# Blog. Bodies live in templates/blog/<slug>.html. Every post links to its
# matching service and at least one town page. Copy rules (authenticity):
# complete sentences, no invented numbers, client stories or results, no
# em-dashes, and nothing Krista wouldn't say out loud to another mom.
# ---------------------------------------------------------------------------
BLOG_PUBLISHED = "2026-11-28"
BLOG_POSTS = [
    dict(
        slug="pantry-organization-nashville-humidity",
        title="How to Set Up a Pantry That Holds Up to Nashville Humidity",
        meta_title="Pantry Organization for Nashville Humidity | Home Organizer Tips",
        description="A Mount Juliet home organizer on keeping crackers crisp, brown sugar soft, and pantry moths out through a humid Middle Tennessee summer.",
        topic="Pantry", service="reset",
        photo_alt="Pantry shelves with airtight containers organized by a home organizer in Middle Tennessee",
    ),
    dict(
        slug="playroom-systems-for-toddlers",
        title="Playroom Systems That Work for Toddlers, Ages Two to Five",
        meta_title="Playroom Organization for Toddlers, Ages 2–5 | Home Organizer",
        description="Open bins, picture labels, and a simple toy rotation: how a Nashville-area home organizer sets up a playroom a two-year-old can actually clean up.",
        topic="Playroom", service="reset",
        photo_alt="Toddler playroom with open bins and picture labels at kid height, organized in a Nashville-area home",
    ),
    dict(
        slug="new-construction-move-in-mount-juliet-nolensville",
        title="Moving Into a New Build in Mount Juliet or Nolensville",
        meta_title="Move-In Home Organizer for New Builds: Mount Juliet & Nolensville",
        description="How to set up a builder pantry, mudroom bench, and one-rod closets when you move into new construction in Mount Juliet or Nolensville, TN.",
        topic="Move-in", service="move-in",
        photo_alt="Builder pantry with wire shelving set up with bins during a move-in in Mount Juliet, TN",
    ),
    dict(
        slug="drop-zone-mudroom-school-mornings",
        title="Drop Zone and Mudroom Setup for School Mornings",
        meta_title="Drop Zone & Mudroom Setup for School Mornings | Home Organizer",
        description="Hooks at kid height, a basket for tomorrow, and a lunch station by the fridge: how to set up a drop zone that makes school mornings calmer.",
        topic="Drop zone", service="weekday-fix",
        photo_alt="Mudroom drop zone with a labeled hook and shoe bin for each child in a Nashville-area home",
    ),
    dict(
        slug="closet-systems-for-growing-kids",
        title="Closet Systems for Growing Kids",
        meta_title="Kids' Closets That Grow With Them | Home Organizer Tips",
        description="Size bins for hand-me-downs, a lower rod they can reach, and a seasonal check: how to organize a kid's closet that keeps up as they grow.",
        topic="Closets", service="reset",
        photo_alt="Kid's closet with a low hanging rod and size-labeled bins, organized in a Middle Tennessee home",
    ),
    dict(
        slug="whole-home-organizing-in-phases",
        title="Whole-Home Organizing in Phases, Without Living in Chaos",
        meta_title="Whole-Home Organizing in Phases | Nashville Home Organizer",
        description="Why a Nashville-area home organizer works through a whole house in phases over four to six weeks, and what order the rooms go in.",
        topic="Whole home", service="whole-home",
        photo_alt="Finished room during a phased whole-home organizing project in a Brentwood, TN home",
    ),
    dict(
        slug="seasonal-resets-tennessee-weather",
        title="Seasonal Resets for Tennessee Weather",
        meta_title="Seasonal Organizing for Tennessee Weather | Home Organizer Tips",
        description="Coats in October, rain boots in March, lake gear in July: a season-by-season reset plan for Middle Tennessee houses from a local home organizer.",
        topic="Seasonal", service="seasonal-tune-up",
        photo_alt="Garage shelves with labeled in-season and out-of-season bins in a Hendersonville, TN home",
    ),
    dict(
        slug="when-organization-stops-working",
        title="What to Do When Organization Stops Working After Three Months",
        meta_title="When Organizing Stops Working | Home Organizer Tips",
        description="If the pantry looked great for a few weeks and then slid back, here is how a Mount Juliet home organizer figures out what went wrong and fixes it.",
        topic="Keeping it working", service="seasonal-tune-up",
        photo_alt="Relabeled pantry bins after a follow-up visit from a home organizer in Mount Juliet, TN",
    ),
]
BLOG_BY_SLUG = {p["slug"]: p for p in BLOG_POSTS}
SERVICE_NAMES = {sid: name for sid, name, _ in SERVICES}


# ---------------------------------------------------------------------------
# Schema (JSON-LD)
# ---------------------------------------------------------------------------
def page_url(url_path):
    return f"{SITE_URL}/{url_path}".rstrip("/") + "/" if url_path else f"{SITE_URL}/"


def city(name):
    return {"@type": "City", "name": f"{name}, TN"}


ADDRESS = {
    "@type": "PostalAddress",
    "addressLocality": "Mount Juliet",
    "addressRegion": "TN",
    "addressCountry": "US",
}


def founder_node():
    return {
        "@type": "Person",
        "@id": FOUNDER_ID,
        "name": FOUNDER,
        "jobTitle": "Founder, owner, and home organizer",
        "worksFor": {"@id": BUSINESS_ID},
        "homeLocation": {"@type": "Place", "address": ADDRESS},
        "url": f"{SITE_URL}/about/",
    }


def business_ref():
    """Compact LocalBusiness node for `provider`/`publisher`, sharing the full node's @id."""
    return {
        "@type": "LocalBusiness",
        "@id": BUSINESS_ID,
        "name": SITE_NAME,
        "url": f"{SITE_URL}/",
        "telephone": PHONE_TEL,
        "address": ADDRESS,
        "logo": f"{SITE_URL}/images/neatly-nash-monogram-1024.png",
    }


def local_business_schema():
    # NOTE: phone/email are the placeholders flagged in the handoff README as
    # not-yet-real. Street address and opening hours are intentionally
    # omitted rather than invented — both are still blocked on the client.
    # schema.org has no "openingDate", so the 2027 opening is foundingDate.
    # `url` is deliberately the same on every page (the homepage) since this
    # schema describes one business entity (@id).
    return {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "@id": BUSINESS_ID,
        "name": SITE_NAME,
        "slogan": TAGLINE,
        "description": "Home organizing for pantries, closets, playrooms, and drop zones in Mount Juliet and Greater Nashville. Free 20-minute walkthrough, flat price the same day, bins at cost, and one person on every job.",
        "image": f"{SITE_URL}/images/og-image.jpg",
        "logo": f"{SITE_URL}/images/neatly-nash-monogram-1024.png",
        "url": f"{SITE_URL}/",
        "telephone": PHONE_TEL,
        "email": EMAIL,
        "address": ADDRESS,
        "geo": GEO,
        "foundingDate": OPENING_YEAR,
        "founder": founder_node(),
        "areaServed": [city(t) for t in SERVICE_AREA_TOWNS],
        "knowsAbout": ["Home organizing", "Pantry organization", "Closet organization",
                       "Playroom organization", "Mudroom and drop zone organization", "Move-in unpacking"],
        "hasOfferCatalog": offer_catalog(),
        "sameAs": ["https://instagram.com/neatly_nash"],
    }


def service_node(sid, name, desc, area=None):
    return {
        "@type": "Service",
        "@id": f"{SITE_URL}/services/#{sid}",
        "name": name,
        "serviceType": "Home organizing",
        "description": desc,
        "url": f"{SITE_URL}/services/#{sid}",
        "provider": {"@id": BUSINESS_ID},
        "areaServed": area or [city(t) for t in SERVICE_AREA_TOWNS],
    }


def offer_catalog():
    return {
        "@type": "OfferCatalog",
        "name": "Home organizing services",
        "itemListElement": [
            {"@type": "Offer", "itemOffered": {"@type": "Service", "@id": f"{SITE_URL}/services/#{sid}", "name": name, "url": f"{SITE_URL}/services/#{sid}"}}
            for sid, name, _ in SERVICES
        ],
    }


def services_schema():
    return {
        "@context": "https://schema.org",
        "@graph": [business_ref(), *(service_node(*s) for s in SERVICES)],
    }


def town_service_schema(t):
    url = page_url(t["slug"])
    return {
        "@context": "https://schema.org",
        "@type": "Service",
        "@id": f"{url}#service",
        "name": f"Home organizing in {t['name']}, TN",
        "serviceType": "Home organizing",
        "description": t["intro"],
        "url": url,
        "provider": business_ref(),
        "areaServed": city(t["name"]),
        "hasOfferCatalog": offer_catalog(),
    }


def faq_schema(faqs):
    return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": q,
                "acceptedAnswer": {"@type": "Answer", "text": a},
            }
            for q, a in faqs
        ],
    }


def breadcrumb_schema(*crumbs):
    items = [("Home", "")] + list(crumbs)
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i, "name": name, "item": page_url(path)}
            for i, (name, path) in enumerate(items, 1)
        ],
    }


def website_schema():
    return {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": f"{SITE_URL}/#website",
        "name": SITE_NAME,
        "url": f"{SITE_URL}/",
        "publisher": {"@id": BUSINESS_ID},
    }


def about_page_schema():
    return {
        "@context": "https://schema.org",
        "@type": "AboutPage",
        "url": page_url("about"),
        "name": f"About {FOUNDER} and {SITE_NAME}",
        "about": {"@id": BUSINESS_ID},
        "mainEntity": {"@id": FOUNDER_ID},
    }


def web_page_schema(url_path, name, description):
    return {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "url": page_url(url_path),
        "name": name,
        "description": description,
        "publisher": business_ref(),
    }


def author_node():
    return {"@type": "Person", "@id": FOUNDER_ID, "name": FOUNDER, "url": f"{SITE_URL}/about/"}


def blog_posting_schema(p, word_count):
    url = page_url(f"blog/{p['slug']}")
    return {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "@id": f"{url}#post",
        "headline": p["title"],
        "description": p["description"],
        "url": url,
        "mainEntityOfPage": url,
        "image": [f"{SITE_URL}/images/og-image.jpg"],
        "datePublished": BLOG_PUBLISHED,
        "dateModified": BLOG_PUBLISHED,
        "author": author_node(),
        "publisher": business_ref(),
        "articleSection": p["topic"],
        "wordCount": word_count,
        "inLanguage": "en-US",
        "about": {"@id": f"{SITE_URL}/services/#{p['service']}"},
    }


def blog_index_schema():
    return {
        "@context": "https://schema.org",
        "@type": "Blog",
        "@id": f"{SITE_URL}/blog/#blog",
        "name": f"{SITE_NAME} Blog",
        "url": page_url("blog"),
        "description": "Home organizing advice for Middle Tennessee families from Krista Halliwell of Neatly Nash.",
        "author": author_node(),
        "publisher": business_ref(),
        "blogPost": [
            {"@type": "BlogPosting", "@id": f"{page_url('blog/' + p['slug'])}#post", "headline": p["title"],
             "url": page_url(f"blog/{p['slug']}"), "datePublished": BLOG_PUBLISHED, "author": {"@id": FOUNDER_ID}}
            for p in BLOG_POSTS
        ],
    }


def schema_script(*schemas):
    tags = []
    for s in schemas:
        tags.append(
            '<script type="application/ld+json">'
            + json.dumps(s, ensure_ascii=False).replace("</", "<\\/")
            + "</script>"
        )
    return "\n".join(tags)


# ---------------------------------------------------------------------------
# HTML helpers
# ---------------------------------------------------------------------------
def esc(s):
    return html.escape(s, quote=False)


def faq_items_html(faqs, heading="h2"):
    return "\n".join(
        f'  <div class="faq-item">\n'
        f'    <{heading}>{esc(q)}</{heading}>\n'
        f'    <p class="body-md">{esc(a)}</p>\n'
        f'  </div>'
        for q, a in faqs
    )


def photo_slot(alt_template):
    # Empty slot for a real job photo after launch. The data attribute is the
    # alt text to use when the photo goes in; until then the slot is decorative.
    return (
        f'<figure class="photo-slot" data-alt-template="{html.escape(alt_template)}" aria-hidden="true">\n'
        f'  <img src="/images/neatly-nash-monogram.svg" width="72" height="72" alt="" loading="lazy">\n'
        f'</figure>'
    )


def reading_minutes(words):
    return max(1, round(words / 230))


def word_count(fragment):
    return len(re.sub(r"<[^>]+>", " ", fragment).split())


def display_date(iso):
    d = date.fromisoformat(iso)
    return f"{d.strftime('%B')} {d.day}, {d.year}"


def town_link(slug):
    return f'<a href="/{slug}/">{esc(TOWNS_BY_SLUG[slug]["name"])}</a>'


def read(path):
    return (TEMPLATES / path).read_text()


def mark_current_nav(header_html, url_path):
    section = url_path.split("/")[0]
    link = f'class="nav-link" href="/{section}/"'
    return header_html.replace(link, f'{link} aria-current="page"')


def render_page(*, url_path, title, description, header_partial, content_html, schemas=(), noindex=False, extra_head="", og_type="website"):
    if noindex:
        indexing = '<meta name="robots" content="noindex">'
    else:
        canonical = page_url(url_path)
        indexing = (
            f'<link rel="canonical" href="{canonical}">\n'
            f'<meta property="og:url" content="{canonical}">'
        )

    base = Template(read("base.html"))
    page = base.substitute(
        TITLE=html.escape(title),
        DESCRIPTION=html.escape(description),
        INDEXING=indexing,
        EXTRA_HEAD=extra_head,
        OG_TYPE=og_type,
        OG_TITLE=html.escape(title),
        SCHEMA=schema_script(*schemas),
        HEADER=mark_current_nav(read(f"partials/{header_partial}"), url_path),
        CONTENT=content_html,
        FOOTER=Template(read("partials/footer.html")).substitute(YEAR=date.today().year),
    )
    return page


def write_page(url_path, html):
    if url_path:
        out_dir = DIST / url_path
        out_dir.mkdir(parents=True, exist_ok=True)
        out_file = out_dir / "index.html"
    else:
        out_file = DIST / "index.html"
    out_file.write_text(html)
    return out_file


ASSET_URL = re.compile(r"(?<![\w.])/(?:css|js|images|fonts)/[\w./-]+\.(?:css|js|jpe?g|png|webp|svg|woff2)")


def fingerprint_asset_urls():
    """Append ?v=<content hash> to local asset URLs in the built HTML and CSS.

    netlify.toml caches /css, /js, /images and /fonts as immutable for a year,
    so a changed file must get a new URL or returning visitors keep the old one.
    JSON-LD keeps absolute https:// URLs, which this pattern skips.
    """
    hashes = {}

    def versioned(match):
        url = match.group(0)
        if url not in hashes:
            asset = DIST / url.lstrip("/")
            if not asset.is_file():
                return url
            hashes[url] = hashlib.sha256(asset.read_bytes()).hexdigest()[:10]
        return f"{url}?v={hashes[url]}"

    for path in [*DIST.glob("css/*.css"), *DIST.rglob("*.html"), DIST / "site.webmanifest"]:
        path.write_text(ASSET_URL.sub(versioned, path.read_text()))


def build():
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True)

    # Static assets
    shutil.copytree(STATIC / "css", DIST / "css")
    shutil.copytree(STATIC / "js", DIST / "js")
    shutil.copytree(STATIC / "images", DIST / "images")
    shutil.copytree(STATIC / "fonts", DIST / "fonts")
    shutil.copy(STATIC / "site.webmanifest", DIST / "site.webmanifest")
    shutil.copy(STATIC / "favicon.ico", DIST / "favicon.ico")

    urls = []

    # -- Main pages ---------------------------------------------------------
    work_title = "Home Organizer Before & After: What Changes | Neatly Nash"
    work_desc = "What a home organizer changes in a pantry or a kids' closet, and how Neatly Nash will photograph real Greater Nashville jobs when it opens in 2027."
    main_pages = [
        dict(
            url_path="", title="Home Organizer in Nashville, TN | Neatly Nash",
            description="Neatly Nash is a home organizer in Mount Juliet serving Nashville, Franklin, Brentwood, and five nearby towns. Join the founding family waitlist for 2027.",
            content="pages/index.html",
            # The hero headline's italic line is the only above-the-fold use of this face.
            extra_head='<link rel="preload" href="/fonts/cormorant-garamond-500-italic.woff2" as="font" type="font/woff2" crossorigin>',
            schemas=[local_business_schema(), website_schema()],
        ),
        dict(
            url_path="services", title="Home Organizer Services in Greater Nashville | Neatly Nash",
            description="Home organizer services in Nashville and nearby towns: The Reset, The Weekday Fix, Whole Home, Move-In Ready, Dorm Room Setup, and a Seasonal Tune-Up.",
            content="pages/services.html",
            schemas=[services_schema(), breadcrumb_schema(("Services", "services"))],
        ),
        dict(
            url_path="the-work", title=work_title, description=work_desc,
            content="pages/the-work.html",
            schemas=[web_page_schema("the-work", work_title, work_desc), breadcrumb_schema(("The Work", "the-work"))],
        ),
        dict(
            url_path="faq", title="Home Organizer FAQ: Cost, Kids, Process & Area | Neatly Nash",
            description="What a home organizer costs in Nashville, whether it's safe with toddlers, how sentimental items are handled, and what areas Neatly Nash serves.",
            content="pages/faq.html", content_vars=dict(FAQ_ITEMS=faq_items_html(FAQS)),
            schemas=[faq_schema(FAQS), breadcrumb_schema(("FAQ", "faq"))],
        ),
        dict(
            url_path="about", title="Krista Halliwell, Home Organizer in Mount Juliet, TN | Neatly Nash",
            description="Meet Krista Halliwell, the Mount Juliet mom and home organizer behind Neatly Nash, and book a free twenty-minute walkthrough.",
            content="pages/about.html",
            schemas=[local_business_schema(), about_page_schema(), breadcrumb_schema(("About", "about"))],
        ),
    ]

    for p in main_pages:
        content = read(p["content"]).replace("<!-- FORM_UPLOADS -->\n", read("partials/form-uploads.html"))
        if "content_vars" in p:
            content = Template(content).substitute(p["content_vars"])
        page_html = render_page(
            url_path=p["url_path"],
            title=p["title"],
            description=p["description"],
            header_partial="header.html",
            content_html=content,
            schemas=p["schemas"],
            extra_head=p.get("extra_head", ""),
        )
        if p["url_path"] == "":
            # The homepage has its own waitlist form; keep visitors on the page instead of sending them to /about/.
            page_html = page_html.replace('href="/about/#book"', 'href="#quote"').replace('href="/#quote"', 'href="#quote"')
        write_page(p["url_path"], page_html)
        urls.append(p["url_path"])

    # -- Town pages -----------------------------------------------------------
    town_template = Template(read("pages/town.html"))
    for t in TOWNS:
        post_links = "\n".join(
            f'        <li><a href="/blog/{s}/">{esc(BLOG_BY_SLUG[s]["title"])}</a></li>' for s in t["posts"]
        )
        nearby = " and ".join(town_link(s) for s in t["nearby"])
        content = town_template.substitute(
            TOWNNAME=t["name"], H1=t["h1"], INTRO=t["intro"], LOCAL2=t["local2"],
            C1T=t["c1t"], C1B=t["c1b"], C2T=t["c2t"], C2B=t["c2b"],
            C3T=t["c3t"], C3B=t["c3b"], START=t["start"],
            POST_LINKS=post_links, NEARBY=nearby,
            FAQ_ITEMS=faq_items_html(t["faqs"], heading="h3"), CTA=t["cta"],
        )
        page_html = render_page(
            url_path=t["slug"],
            title=f"Home Organizer in {t['name']}, TN | Neatly Nash",
            description=f"Home organizer serving {t['name']}, TN. {t['faqs'][0][0]} Free walkthrough, same-day flat price, no travel fee.",
            header_partial="header-town.html",
            content_html=content,
            schemas=[town_service_schema(t), faq_schema(t["faqs"]),
                     breadcrumb_schema((f"Home organizer in {t['name']}, TN", t["slug"]))],
        )
        write_page(t["slug"], page_html)
        urls.append(t["slug"])

    # -- Blog -------------------------------------------------------------------
    post_template = Template(read("pages/blog-post.html"))
    cards = []
    for i, p in enumerate(BLOG_POSTS):
        body = read(f"blog/{p['slug']}.html")
        words = word_count(body)
        more = [BLOG_POSTS[(i + k) % len(BLOG_POSTS)] for k in (1, 2)]
        more_links = "\n".join(
            f'      <li><a href="/blog/{q["slug"]}/">{esc(q["title"])}</a></li>' for q in more
        )
        content = post_template.substitute(
            TOPIC=esc(p["topic"]), TITLE=esc(p["title"]), AUTHOR=FOUNDER,
            DATE_ISO=BLOG_PUBLISHED, DATE=display_date(BLOG_PUBLISHED),
            MINUTES=reading_minutes(words), PHOTO=photo_slot(p["photo_alt"]), BODY=body,
            SERVICE_ID=p["service"], SERVICE_NAME=esc(SERVICE_NAMES[p["service"]]),
            MORE_LINKS=more_links,
        )
        url_path = f"blog/{p['slug']}"
        page_html = render_page(
            url_path=url_path,
            title=p["meta_title"],
            description=p["description"],
            header_partial="header.html",
            content_html=content,
            og_type="article",
            schemas=[blog_posting_schema(p, words),
                     breadcrumb_schema(("Blog", "blog"), (p["title"], url_path))],
        )
        write_page(url_path, page_html)
        urls.append(url_path)
        cards.append(
            f'  <li>\n'
            f'    <a class="post-card" href="/blog/{p["slug"]}/">\n'
            f'      <span class="post-card-topic">{esc(p["topic"])}</span>\n'
            f'      <h2 class="card-title">{esc(p["title"])}</h2>\n'
            f'      <p class="body-sm">{esc(p["description"])}</p>\n'
            f'      <span class="card-cta">Read it &middot; {reading_minutes(words)} min</span>\n'
            f'    </a>\n'
            f'  </li>'
        )

    blog_html = render_page(
        url_path="blog",
        title="Home Organizer Blog for Nashville Families | Neatly Nash",
        description="Home organizing advice from Krista Halliwell of Neatly Nash on pantries, playrooms, kids' closets, drop zones, and seasonal resets in Middle Tennessee.",
        header_partial="header.html",
        content_html=Template(read("pages/blog.html")).substitute(POST_CARDS="\n".join(cards)),
        schemas=[blog_index_schema(), breadcrumb_schema(("Blog", "blog"))],
    )
    write_page("blog", blog_html)
    urls.append("blog")

    # -- 404 page --------------------------------------------------------------
    # Not added to `urls`/sitemap.xml — it isn't a real content page to index.
    # Netlify serves dist/404.html automatically for any unmatched route.
    not_found_html = render_page(
        url_path="404",
        title="Page Not Found | Neatly Nash",
        description="The page you're looking for doesn't exist. Head back to Neatly Nash home organizing in Nashville, TN.",
        header_partial="header.html",
        content_html=read("pages/404.html"),
        schemas=[website_schema()],
        noindex=True,
    )
    (DIST / "404.html").write_text(not_found_html)

    # -- robots.txt & sitemap.xml --------------------------------------------
    (DIST / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n"
    )

    # No <lastmod>: stamping every URL with the build date on each deploy
    # misreports unchanged pages, and Google stops trusting the field.
    entries = [f"  <url>\n    <loc>{page_url(u)}</loc>\n  </url>" for u in urls]
    sitemap = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(entries)
        + "\n</urlset>\n"
    )
    (DIST / "sitemap.xml").write_text(sitemap)

    fingerprint_asset_urls()

    print(f"Built {len(urls)} pages to {DIST}")


if __name__ == "__main__":
    build()
