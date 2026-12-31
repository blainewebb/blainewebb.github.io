# Builds data/days.json and the voice scripts (tools/scripts.json) for week 1 of Webb Academy v2.
import json, math, re, os
HERE = os.path.dirname(os.path.abspath(__file__))

def circle(cx, cy, r):
    return f"M{cx-r},{cy} a{r},{r} 0 1,0 {2*r},0 a{r},{r} 0 1,0 {-2*r},0"
def ellipse(cx, cy, rx, ry):
    return f"M{cx-rx},{cy} a{rx},{ry} 0 1,0 {2*rx},0 a{rx},{ry} 0 1,0 {-2*rx},0"
def rect(x1, y1, x2, y2):
    return f"M{x1},{y1} L{x2},{y1} L{x2},{y2} L{x1},{y2} Z"
def star(cx, cy, r):
    pts = []
    for i in range(10):
        a = math.radians(-90 + 36 * i); rr = r if i % 2 == 0 else r * 0.45
        pts.append(f"{cx + rr*math.cos(a):.1f},{cy + rr*math.sin(a):.1f}")
    return "M" + " L".join(pts) + " Z"
def pol(r, deg, c=200):
    a = math.radians(deg); return (c + r*math.cos(a), c + r*math.sin(a))

# soccer ball geometry
pent = [pol(48, -90 + 72*k) for k in range(5)]
spokes = " ".join(f"M{x:.1f},{y:.1f} L{pol(100,-90+72*k)[0]:.1f},{pol(100,-90+72*k)[1]:.1f}" for k, (x, y) in enumerate(pent))
vees = " ".join(
    f"M{pol(150,-90+72*k-24)[0]:.1f},{pol(150,-90+72*k-24)[1]:.1f} L{pol(100,-90+72*k)[0]:.1f},{pol(100,-90+72*k)[1]:.1f} L{pol(150,-90+72*k+24)[0]:.1f},{pol(150,-90+72*k+24)[1]:.1f}"
    for k in range(5))

SMITH_OCTO = {"label": "Smithsonian Magazine: Ten Wild Facts About Octopuses", "url": "https://www.smithsonianmag.com/science-nature/ten-wild-facts-about-octopuses-they-have-three-hearts-big-brains-and-blue-blood-7625828/"}
SMITH_TOGO = {"label": "Smithsonian Magazine: Togo and the 1925 serum run", "url": "https://www.smithsonianmag.com/history/this-heroic-dog-raced-across-the-frozen-alaskan-wilderness-to-deliver-life-saving-medicine-but-his-contributions-were-long-overlooked-180985905/"}
NEH = {"label": "National Endowment for the Humanities: Dog vs. Airplane", "url": "https://www.neh.gov/humanities/2013/novemberdecember/feature/dog-vs-airplane"}

DAYS = [
 dict(day=1, theme="animals", title="Wild Animals Day", emoji="🐾", color="#2e9d5b",
  intro="It's Wild Animals Day! Today you'll help a frog jump, race a cheetah, read about a creature with three hearts, and draw an owl. Pick any stop to start.",
  math=dict(title="Animal Math Arcade", say="Animal Math Arcade! First, help the frog jump to the right spot on the number line. Then race the cheetah with fast facts.",
            games=[dict(type="numberline", name="Frog Jump", icon="🐸"), dict(type="facts", name="Cheetah Sprint", icon="🐆")]),
  words=dict(title="Animal Word Lab", say="Welcome to the Word Lab! Spell some animal words, fix a few goofy sentences, and sort words into boxes.",
    spelling=[("nest","The bird built a nest in the tree."),("shadow","The owl's shadow crossed the snow."),("habitat","A desert is a hot, dry habitat."),
              ("predator","A hawk is a predator that hunts mice."),("survive","Camels can survive a long time without water."),("camouflage","The octopus uses camouflage to hide.")],
    fix=[dict(s="The fox ran to it's den.", bad="it's", opts=["its","it's","its'"], ans="its", why="Its means belonging to it. It's means it is."),
         dict(s="Owls can see good in the dark.", bad="good", opts=["well","goodly","more good"], ans="well", why="Use well to tell how something is done."),
         dict(s="Two mouses hid under the log.", bad="mouses", opts=["mice","mouse","mices"], ans="mice", why="More than one mouse is mice.")],
    sort=dict(prompt="Is it a noun, a verb, or an adjective?", buckets=["Noun (thing)","Verb (action)","Adjective (describes)"],
              items=[("octopus",0),("swim",1),("slippery",2),("forest",0),("hunt",1),("fierce",2),("claw",0),("hide",1)])),
  story=dict(title="Three Hearts and Blue Blood", kind="true", sources=[SMITH_OCTO], say="Story Time! Listen along and watch the words light up.",
    sentences=["Meet one of the strangest animals in the sea: the octopus.","An octopus has eight arms, but that is just the start.","It also has three hearts!",
      "Two of the hearts pump blood past the gills, where the octopus gets oxygen from the water.","The third heart pumps blood to the rest of its body.",
      "Here is a funny fact.","That third heart stops beating when the octopus swims.","Swimming tires it out, so an octopus would rather crawl.",
      "Its blood is not red like yours.","It is blue!","Octopus blood uses copper to carry oxygen, and the copper makes it look blue.",
      "An octopus is clever, too.","About two thirds of its nerve cells are in its arms, not its head.","That means each arm can almost think for itself.",
      "When danger comes, an octopus squirts a cloud of ink and shoots away."],
    questions=[dict(type="mc", q="Why would an octopus rather crawl than swim?", opts=["Swimming stops one heart and tires it out","It has no arms for swimming","Its blood turns red in the water"], ans=0),
               dict(type="evidence", q="Tap the sentence that tells why octopus blood is blue.", ans=10),
               dict(type="mc", q="In the story, what does clever mean?", opts=["Smart","Slow","Slippery"], ans=0)]),
  draw=dict(title="Draw an Owl", say="Drawing time! We're going to draw an owl, one step at a time. Trace the dotted line with your finger.",
    steps=[("Draw a big egg shape for the owl's body.", ["M200,90 C290,90 310,190 310,240 C310,320 260,370 200,370 C140,370 90,320 90,240 C90,190 110,90 200,90 Z"]),
           ("Add two pointy ear tufts on top.", ["M128,135 L112,78 L165,112", "M272,135 L288,78 L235,112"]),
           ("Draw two big circles for the eyes.", [circle(160,190,40), circle(240,190,40)]),
           ("Put a small circle inside each eye for the pupils.", [circle(165,195,14), circle(235,195,14)]),
           ("Draw a little triangle beak between the eyes.", ["M188,228 L212,228 L200,252 Z"]),
           ("Add a curved wing on each side.", ["M98,225 C62,270 80,330 132,342", "M302,225 C338,270 320,330 268,342"]),
           ("Finish with feathers on the belly and two little feet.", ["M165,285 l12,12 l12,-12 M211,285 l12,12 l12,-12 M188,315 l12,12 l12,-12", "M168,368 l-10,16 M180,370 l0,18 M192,368 l10,16 M208,368 l-10,16 M220,370 l0,18 M232,368 l10,16"])])),
 dict(day=2, theme="soccer", title="Soccer Day", emoji="⚽", color="#2a6fdb",
  intro="It's Soccer Day! Win a penalty shootout with math, build a soccer field, read about a goalie who stopped guessing, and draw a soccer ball.",
  math=dict(title="Soccer Math Arcade", say="Soccer Math Arcade! Every right answer is a goal in the penalty shootout. Then build soccer fields on the grid.",
            games=[dict(type="facts", name="Penalty Shootout", icon="🥅"), dict(type="area", name="Build the Field", icon="🏟️")]),
  words=dict(title="Soccer Word Lab", say="Word Lab time! Spell some soccer words, fix the silly sentences, and sort the words.",
    spelling=[("kick","Kick the ball to your teammate."),("goalie","The goalie stopped the shot."),("score","Can you score a goal in the last minute?"),
              ("defense","Our defense kept the ball away."),("referee","The referee blew the whistle."),("tournament","Our team won the tournament.")],
    fix=[dict(s="Their going to win the game.", bad="Their", opts=["They're","There","Their"], ans="They're", why="They're is short for they are."),
         dict(s="He runned to the goal.", bad="runned", opts=["ran","runed","running"], ans="ran", why="The past of run is ran."),
         dict(s="The players was tired after the game.", bad="was", opts=["were","is","be"], ans="were", why="More than one player, so use were.")],
    sort=dict(prompt="Does the word mean fast or slow?", buckets=["Means fast","Means slow"],
              items=[("quick",0),("sluggish",1),("rapid",0),("poky",1),("speedy",0),("unhurried",1),("swift",0),("crawling",1)])),
  story=dict(title="The Keeper Who Stopped Guessing", kind="made-up", sources=[], say="Story Time! This one is a made-up story about a goalie named Maya.",
    sentences=["Maya hated penalty kicks.","Every time a striker ran at her, she guessed.","Left or right?","Usually, she guessed wrong.","One day, her coach pulled her aside.",
      "\"Stop guessing,\" Coach Reyes said.","\"Watch the kicker's hips and the foot that stays on the ground.\"","\"Where they point is where the ball usually goes.\"",
      "Maya practiced all week.","She still missed some, but she started to see clues.","On Saturday, the score was tied, and the other team got a penalty.",
      "The striker ran up.","Maya saw his planted foot point to her right.","She dove right and slapped the ball away!","Her teammates piled on top of her.",
      "\"I didn't guess,\" Maya said, grinning.","\"I read the clues.\""],
    questions=[dict(type="mc", q="What was Maya's problem at the start?", opts=["She guessed and often guessed wrong","She was too short to be a goalie","She didn't like her coach"], ans=0),
               dict(type="evidence", q="Tap the sentence where the coach tells Maya what to watch.", ans=6),
               dict(type="mc", q="What lesson does the story teach?", opts=["Looking for clues beats guessing","Always dive to the right","Goalies should never practice"], ans=0)]),
  draw=dict(title="Draw a Soccer Ball", say="Drawing time! Let's draw a soccer ball flying toward the goal.",
    steps=[("Draw a big circle for the ball.", [circle(200,200,150)]),
           ("Draw a pentagon in the middle. That's a shape with five sides.", ["M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pent) + " Z"]),
           ("Draw a short line out from each corner of the pentagon.", [spokes]),
           ("At the end of each line, draw a V that reaches the edge of the ball.", [vees]),
           ("Add speed lines on the left so it looks like it's flying.", ["M20,150 L40,150 M10,200 L40,200 M20,250 L40,250"]),
           ("Draw a flat oval shadow under the ball.", [ellipse(200,375,90,12)])])),
 dict(day=3, theme="wizard", title="Wizard School Day", emoji="🪄", color="#7b4fd8",
  intro="Welcome to Wizard School Day! Crack the potion machine's secret rule, slice a magic pie, read about a potion that wouldn't fizz, and draw a wizard cat.",
  math=dict(title="Wizard Math Arcade", say="Wizard Math Arcade! First, figure out the potion machine's secret rule. Then slice up some magic pies.",
            games=[dict(type="pattern", name="Potion Machine", icon="🧪"), dict(type="pizza", name="Magic Pie", icon="🥧")]),
  words=dict(title="Spell Book Word Lab", say="Word Lab, wizard style! Spell some magic words, fix the broken spells, and sort the words.",
    spelling=[("wand","She waved her wand."),("magic","The magic trick amazed everyone."),("potion","Finn stirred the potion."),
              ("mystery","Who took the spell book is a mystery."),("whisper","Please whisper in the library."),("cauldron","The cauldron bubbled over the fire.")],
    fix=[dict(s="The wizard waved her wand quick.", bad="quick", opts=["quickly","quicker","quickest"], ans="quickly", why="Quickly tells how she waved it."),
         dict(s="Finn and Ada is best friends.", bad="is", opts=["are","am","be"], ans="are", why="Two people, so use are."),
         dict(s="The potion tasted badder than mud.", bad="badder", opts=["worse","worst","more bad"], ans="worse", why="Bad, worse, worst. Badder is not a word.")],
    sort=dict(prompt="Did it already happen, or is it happening now?", buckets=["Already happened","Happening now"],
              items=[("waved",0),("wave",1),("mixed",0),("mix",1),("flew",0),("fly",1),("spoke",0),("speak",1)])),
  story=dict(title="The Potion That Wouldn't Fizz", kind="made-up", sources=[], say="Story Time! This is a made-up story from a school for young wizards.",
    sentences=["At Thornhollow School of Magic, first-years had one job on Friday: make Fizzwhistle Potion.","Finn followed the recipe exactly.",
      "Two scoops of moonsalt.","Three drops of dragon dew.","Stir five times.","Nothing happened.","His potion just sat there, flat and gray.",
      "Next to him, his friend Ada's potion bubbled like a soda.","\"What did you do differently?\" Finn asked.","Ada shrugged.","\"I warmed my cauldron first.\"",
      "Finn checked the recipe again.","At the very top, in tiny letters, it said: Begin with a warm cauldron.","He had skipped the first step!",
      "Finn lit the flame, waited, and tried again.","This time, his potion fizzed so hard it shot a purple bubble to the ceiling.","Professor Quill laughed.",
      "\"Lesson learned,\" she said.","\"Read every step, even the small ones.\""],
    questions=[dict(type="mc", q="Why didn't Finn's first potion fizz?", opts=["He skipped warming the cauldron","He used too much moonsalt","Ada took his dragon dew"], ans=0),
               dict(type="evidence", q="Tap the sentence that shows the step Finn missed.", ans=12),
               dict(type="mc", q="Finn followed the recipe exactly. What does exactly mean?", opts=["In just the right way, with no changes","Very, very fast","With a friend"], ans=0)]),
  draw=dict(title="Draw a Wizard Cat", say="Drawing time! Let's draw a cat wearing a wizard hat.",
    steps=[("Draw a big circle for the cat's head.", [circle(200,255,100)]),
           ("Add two pointy ears on the sides.", ["M115,215 L98,145 L158,178", "M285,215 L302,145 L242,178"]),
           ("Draw a tall triangle hat on top, with a wide brim.", ["M152,168 L200,30 L248,168", "M120,172 Q200,142 280,172 Q200,198 120,172 Z"]),
           ("Draw two oval eyes.", [ellipse(165,250,14,20), ellipse(235,250,14,20)]),
           ("Add a little triangle nose and a smile.", ["M192,282 L208,282 L200,292 Z", "M200,292 q-12,15 -25,5 M200,292 q12,15 25,5"]),
           ("Draw three whiskers on each side.", ["M150,285 L95,275 M150,293 L92,295 M150,301 L95,315", "M250,285 L305,275 M250,293 L308,295 M250,301 L305,315"]),
           ("Put two stars on the hat. Magic!", [star(195,95,14), star(213,135,11)])])),
 dict(day=4, theme="build", title="Build Lab Day", emoji="🔧", color="#e07b1f",
  intro="It's Build Lab Day! Design robot bases, crack the gear machine, read about an egg drop that took three tries, and draw your own robot.",
  math=dict(title="Build Lab Math Arcade", say="Build Lab Math Arcade! Build robot bases on the grid, then crack the gear machine's rule.",
            games=[dict(type="area", name="Robot Base", icon="🤖"), dict(type="pattern", name="Gear Machine", icon="⚙️")]),
  words=dict(title="Inventor Word Lab", say="Word Lab time, inventors! Spell some builder words, fix the sentences, and sort the words.",
    spelling=[("build","Let's build a tower of blocks."),("test","We will test the bridge with weights."),("measure","Measure the board before you cut it."),
              ("machine","The machine sorts the coins."),("design","Draw your design before you build."),("engineer","An engineer solves problems.")],
    fix=[dict(s="We builded a tall tower.", bad="builded", opts=["built","build","builted"], ans="built", why="The past of build is built."),
         dict(s="The egg didn't brake.", bad="brake", opts=["break","brakes","broke"], ans="break", why="A brake stops a car. Break means to crack."),
         dict(s="There are to many blocks on the table.", bad="to", opts=["too","two","toe"], ans="too", why="Too means more than enough.")],
    sort=dict(prompt="Is it a noun, a verb, or an adjective?", buckets=["Noun (thing)","Verb (action)","Adjective (describes)"],
              items=[("robot",0),("spin",1),("shiny",2),("motor",0),("invent",1),("heavy",2),("bridge",0),("tighten",1)])),
  story=dict(title="The Great Egg Drop", kind="made-up", sources=[], say="Story Time! This made-up story is about two kids, one egg, and a lot of tries.",
    sentences=["Leo and his sister Priya had one goal: drop an egg from the top of the slide without breaking it.","Their first try was a plain cardboard box.",
      "Splat!","The egg cracked.","\"The box stopped too fast,\" Priya said.","\"The egg needs more time to slow down.\"","Engineers call this the design process.",
      "You build, you test, you learn, and you build again.","For try number two, they wrapped the egg in bubble wrap.","Crack!","Better, but still broken.",
      "For try number three, they added a parachute made from a plastic bag and string.","The parachute made the box fall slower, and the bubble wrap cushioned the landing.",
      "Leo let go.","The box floated down and landed with a soft bump.","They opened it.","The egg was perfect!","\"Three tries,\" Leo said.","\"Every fail taught us something.\""],
    questions=[dict(type="mc", q="What did the parachute do?", opts=["It made the box fall slower","It made the egg heavier","It kept the egg warm"], ans=0),
               dict(type="evidence", q="Tap the sentence that explains what engineers do.", ans=7),
               dict(type="mc", q="Why did the first box fail?", opts=["It stopped too fast","It was too big","It was the wrong color"], ans=0)]),
  draw=dict(title="Draw a Robot", say="Drawing time! Let's build a robot, one part at a time.",
    steps=[("Draw a square head.", [rect(140,70,260,160)]),
           ("Add an antenna with a ball on top.", ["M200,70 L200,40", circle(200,30,10)]),
           ("Draw two round eyes and a rectangle mouth.", [circle(170,108,15), circle(230,108,15), rect(170,133,230,146)]),
           ("Draw a short neck and a big rectangle body.", [rect(185,160,215,175), rect(120,175,280,320)]),
           ("Add bendy arms on both sides.", ["M120,200 L70,255 L85,300", "M280,200 L330,255 L315,300"]),
           ("Draw two legs.", [rect(145,320,180,380), rect(220,320,255,380)]),
           ("Add a control panel with three buttons.", [rect(150,200,250,250), circle(175,285,10), circle(200,285,10), circle(225,285,10)])])),
 dict(day=5, theme="alaska", title="Alaska Expedition Day", emoji="🏔️", color="#0f8a9d",
  intro="It's Alaska Expedition Day! Pack fractions on the sled, mark the trail, read about the real sled dogs who saved a town, and draw a husky pup.",
  math=dict(title="Expedition Math Arcade", say="Expedition Math Arcade! Split the sled snacks into fractions, then put trail markers in the right spots.",
            games=[dict(type="pizza", name="Sled Snacks", icon="🛷"), dict(type="numberline", name="Trail Markers", icon="🚩")]),
  words=dict(title="Expedition Word Lab", say="Word Lab, expedition style! Spell some snowy words, fix the sentences, and sort the words.",
    spelling=[("snow","The snow was deep."),("sled","The dogs pulled the sled."),("frozen","The river was frozen solid."),
              ("mountain","Denali is the tallest mountain in North America."),("journey","The journey took six days."),("blizzard","A blizzard made it hard to see.")],
    fix=[dict(s="The dogs pulled the sled threw the snow.", bad="threw", opts=["through","thru","throw"], ans="through", why="Threw means tossed. Through means from one side to the other."),
         dict(s="The mushers was very cold.", bad="was", opts=["were","is","be"], ans="were", why="More than one musher, so use were."),
         dict(s="Balto become famous.", bad="become", opts=["became","becomed","becoming"], ans="became", why="The past of become is became.")],
    sort=dict(prompt="Does the word mean cold or hot?", buckets=["Means cold","Means hot"],
              items=[("freezing",0),("boiling",1),("icy",0),("scorching",1),("frosty",0),("steamy",1),("chilly",0),("toasty",1)])),
  story=dict(title="The Race to Nome", kind="true", sources=[SMITH_TOGO, NEH], say="Story Time! This one is a true story from Alaska, about a hundred years ago.",
    sentences=["In January 1925, a terrible sickness called diphtheria broke out in the town of Nome, Alaska.","Doctors needed medicine fast.",
      "The medicine could come by train only as far as Nenana, 674 miles away.","No road went to Nome, and flying a plane in that winter cold was too risky.",
      "So Alaskans turned to sled dogs.","Twenty mushers and more than 150 dogs formed a relay.","Each team raced the medicine to the next team, day and night.",
      "They pushed through blizzards and wind chills as low as 85 degrees below zero.","A dog named Togo ran the longest and most dangerous part, about 261 miles in all.",
      "A dog named Balto led the last team into Nome.","The medicine arrived on February 2, about six days after the relay began.",
      "People still remember the brave dogs of the serum run."],
    questions=[dict(type="mc", q="Why did Alaskans use sled dogs?", opts=["No road went to Nome and flying was too risky","Sled dogs were faster than trains","The doctors owned the dogs"], ans=0),
               dict(type="evidence", q="Tap the sentence that tells how far Togo ran.", ans=8),
               dict(type="mc", q="What is a relay?", opts=["A race where each team passes it to the next","A race with only one runner","A kind of medicine"], ans=0)]),
  draw=dict(title="Draw a Husky Pup", say="Drawing time! Let's draw a husky pup, like the sled dogs of Alaska.",
    steps=[("Draw a big round head.", [ellipse(200,220,125,115)]),
           ("Add two pointy ears on top.", ["M112,150 L122,52 L182,116", "M288,150 L278,52 L218,116"]),
           ("Draw a heart shape in the middle of the face. That's the husky's white mask.", ["M200,200 C180,165 120,175 125,225 C130,270 180,300 200,330 C220,300 270,270 275,225 C280,175 220,165 200,200 Z"]),
           ("Draw two round eyes.", [circle(162,215,14), circle(238,215,14)]),
           ("Add an oval nose and a mouth like the letter W.", [ellipse(200,262,22,15), "M200,277 L200,292 M200,292 q-18,15 -35,0 M200,292 q18,15 35,0"]),
           ("Give the pup a little tongue.", ["M190,302 q10,32 20,0"]),
           ("Finish with a collar and a round tag.", ["M118,318 Q200,372 282,318", circle(200,357,12)])])),
]

# ---- generic lines (Josh) ----
GENERIC = [
 ("welcome_new", "[excited] Hey! I'm Josh, your guide at Webb Academy. Every day there are four quick stops. Finish them to earn medals, then spend your medals on pets, characters, and cool bonuses. Let's do this!"),
 ("welcome_back", "[happy] Welcome back! Your quest board is ready."),
 ("right1", "[excited] Nice!"), ("right2", "Yes! That's it."), ("right3", "[excited] Boom! Nailed it."), ("right4", "You got it!"), ("right5", "Perfect!"), ("right6", "Awesome job."),
 ("wrong1", "[warmly] Not quite. Give it another try."), ("wrong2", "Close! Try again."), ("wrong3", "Hmm, take another look."),
 ("streak5", "[excited] Five in a row! You're on fire!"), ("streak10", "[excited] Ten in a row! You're unstoppable!"), ("streak20", "[shouting] Twenty in a row! That's legendary!"),
 ("medal_gold", "[excited] Gold medal! Amazing work."), ("medal_silver", "Silver medal! Great job."), ("medal_bronze", "Bronze medal! You finished it."),
 ("day_done", "[excited] You finished all four stops today! Here are three bonus medals. See you next time!"),
 ("shop_buy", "Great pick! It's yours."), ("pet_hatch", "[gasps] Whoa, your egg is hatching! Give your new pet a name."),
 ("pet_grow", "[excited] Look! Your pet just grew bigger!"),
 ("g_facts", "Beat the clock! Tap the right answer as fast as you can."), ("g_numberline", "Tap the number line where the number belongs."),
 ("g_pizza", "Tap the slices to shade the right amount."), ("g_pattern", "Watch the machine. Figure out its secret rule, then use it."),
 ("g_area", "Drag across the grid to build the rectangle."),
 ("w_spell", "Listen to the word, then type how you spell it. Tap the speaker to hear it again."),
 ("w_fix", "Find the word that doesn't belong, then pick the fix."), ("w_sort", "Tap a word, then tap the box where it belongs."),
 ("story_q", "Now let's answer some questions about the story."),
 ("chess_intro", "Welcome to Chess Club! Solve puzzles to earn medals. Tap a piece, then tap where it should go."),
 ("chess_solved", "[excited] Checkmate! Great thinking."), ("color_time", "[excited] Awesome drawing! Now color it in any way you like."),
 ("bonus_intro", "Meteor Math! Tap the right answer before the meteor lands."),
 ("reward_sent", "Request sent! A grown-up will check it soon."),
 ("locked", "That one's still locked. Finish today's stops first."),
]

def day_lines(d):
    n = d["day"]; L = [(f"d{n}.intro", "[excited] " + d["intro"]), (f"d{n}.math", d["math"]["say"]), (f"d{n}.words", d["words"]["say"]),
                       (f"d{n}.story", d["story"]["say"]), (f"d{n}.draw", d["draw"]["say"])]
    for i, (say, _) in enumerate(d["draw"]["steps"], 1): L.append((f"d{n}.step{i}", say))
    for i, (w, s) in enumerate(d["words"]["spelling"], 1): L.append((f"d{n}.spell{i}", f"{w}. {s} {w}."))
    return L

days_out = []
for d in DAYS:
    n = d["day"]
    days_out.append({
        "day": n, "theme": d["theme"], "title": d["title"], "emoji": d["emoji"], "color": d["color"], "intro": d["intro"],
        "math": {"title": d["math"]["title"], "games": d["math"]["games"]},
        "words": {"title": d["words"]["title"], "spelling": [{"word": w, "sentence": s} for w, s in d["words"]["spelling"]],
                  "fix": d["words"]["fix"], "sort": {"prompt": d["words"]["sort"]["prompt"], "buckets": d["words"]["sort"]["buckets"],
                                                     "items": [{"w": w, "b": b} for w, b in d["words"]["sort"]["items"]]}},
        "story": {"title": d["story"]["title"], "kind": d["story"]["kind"], "sources": d["story"]["sources"],
                  "sentences": d["story"]["sentences"], "questions": d["story"]["questions"]},
        "draw": {"title": d["draw"]["title"], "steps": [{"say": s, "paths": p} for s, p in d["draw"]["steps"]]},
    })
    for q in d["story"]["questions"]:
        if q["type"] == "evidence": assert 0 <= q["ans"] < len(d["story"]["sentences"])

json.dump({"week": 1, "title": "Week 1", "days": days_out}, open(os.path.join(HERE, "..", "data", "days.json"), "w"), indent=1, ensure_ascii=False)

scripts = {"josh_generic": GENERIC}
for d in DAYS: scripts[f"josh_d{d['day']}"] = day_lines(d)
for d in DAYS: scripts[f"emma_story{d['day']}"] = [(f"d{d['day']}.storytext.{i}", s) for i, s in enumerate([d["story"]["title"] + "."] + d["story"]["sentences"])]
scripts["emma_questions"] = [(f"d{d['day']}.q{i}", q["q"]) for d in DAYS for i, q in enumerate(d["story"]["questions"], 1)]
json.dump(scripts, open(os.path.join(HERE, "scripts.json"), "w"), indent=1, ensure_ascii=False)
for k, v in scripts.items(): print(k, len(v), sum(len(t) for _, t in v))
