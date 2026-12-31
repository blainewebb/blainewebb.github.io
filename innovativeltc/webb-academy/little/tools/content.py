"""Content for the preschool section. Builds data/content.json (what the games use), data/lines.json
(every spoken line, id -> text) and tools/batches.json (what was sent to ElevenLabs, with delivery tags).
Run: python3 tools/content.py   Then record any clip that is new or changed (see README)."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)

# letter: (sound for the voice, anchor word, picture)
SOUNDS = {
 'a': ('/æ/', 'apple', '🍎'), 'b': ('/b/', 'bus', '🚌'), 'c': ('/k/', 'cat', '🐱'), 'd': ('/d/', 'dog', '🐶'),
 'e': ('/ɛ/', 'egg', '🥚'), 'f': ('/f/', 'fish', '🐟'), 'g': ('/ɡ/', 'goat', '🐐'), 'h': ('/h/', 'hat', '🎩'),
 'i': ('/ɪ/', 'igloo', '🧊'), 'j': ('/dʒ/', 'jet', '✈️'), 'k': ('/k/', 'kite', '🪁'), 'l': ('/l/', 'lion', '🦁'),
 'm': ('/m/', 'monkey', '🐵'), 'n': ('/n/', 'nut', '🥜'), 'o': ('/ɒ/', 'octopus', '🐙'), 'p': ('/p/', 'pig', '🐷'),
 'q': ('/kw/', 'queen', '👸'), 'r': ('/r/', 'rocket', '🚀'), 's': ('/s/', 'sun', '☀️'), 't': ('/t/', 'tiger', '🐯'),
 'u': ('/ʌ/', 'umbrella', '☂️'), 'v': ('/v/', 'van', '🚐'), 'w': ('/w/', 'web', '🕸️'), 'x': ('/ks/', 'fox', '🦊'),
 'y': ('/j/', 'yo-yo', '🪀'), 'z': ('/z/', 'zebra', '🦓')}
# Letter groups in the order they are taught (most useful for making words first).
GROUPS = ['satpin', 'mdgock', 'erhbfl', 'ujwvxyzq']
# Three-sound words with a clear picture. Every letter makes its usual sound.
WORDS = dict(cat='🐱', dog='🐶', pig='🐷', sun='☀️', bus='🚌', hat='🎩', bed='🛏️', cup='🥤', bug='🐛', fox='🦊', box='📦', bat='🦇',
 map='🗺️', pan='🍳', pen='🖊️', jet='✈️', van='🚐', net='🥅', nut='🥜', web='🕸️', leg='🦵', log='🪵', rat='🐀', cab='🚕',
 pin='📌', tub='🛁', cap='🧢', can='🥫',)
# Pictures too alike to offer together.
ALIKE = [['hat', 'cap'], ['van', 'bus', 'cab'], ['pan', 'can'], ['rat', 'bat'], ['web', 'net'], ['box', 'can']]

FEEL = {'happy': '😀', 'sad': '😢', 'mad': '😠', 'scared': '😨', 'surprised': '😮', 'sleepy': '😴'}
# Feeling stories: id, picture, story, right feeling, wrong choices (none that could also be right), why
STORIES = [
 ('tower', '🧱💥', "Max worked hard on a big block tower. Then somebody kicked it down on purpose. How does Max feel?", 'mad', ['happy', 'sleepy'], "Max feels mad. It is not fair when someone breaks your work."),
 ('dark', '🌙👂', "It is dark. Zoe hears a loud, strange noise under her bed. How does Zoe feel?", 'scared', ['happy', 'sleepy'], "Zoe feels scared. Strange noises in the dark can be scary."),
 ('icecream', '🍦⬇️', "Leo's ice cream fell on the ground before he got one bite. How does Leo feel?", 'sad', ['happy', 'sleepy'], "Leo feels sad. He really wanted that ice cream."),
 ('gift', '🎁🐸', "Mia opened a box, and a frog jumped out! She did not know it was in there. How does Mia feel?", 'surprised', ['sleepy', 'mad'], "Mia feels surprised. She did not know that was coming!"),
 ('late', '🌃🥱', "Sam played outside all day long. Now it is night, and his eyes keep closing. How does Sam feel?", 'sleepy', ['mad', 'surprised'], "Sam feels sleepy. His body needs rest."),
 ('bike', '🚲🎉', "Ruby tried and tried to ride her bike. Today, she did it! How does Ruby feel?", 'happy', ['sad', 'mad'], "Ruby feels happy. She kept trying, and it worked!"),
 ('friend', '🏠👋', "Ben's best friend is moving far away. How does Ben feel?", 'sad', ['happy', 'surprised'], "Ben feels sad. He will miss his friend."),
 ('turn', '🛝😤', "Ava waited a long time for her turn. Then a big kid cut in front of her. How does Ava feel?", 'mad', ['happy', 'sleepy'], "Ava feels mad. It was her turn."),
]
# What would a hero do: id, picture, problem, options [(picture, words, right?)], why
HELP = [
 ('fall', '🧒🩹', "A boy fell down, and his knee hurts. What would a hero do?", [('🙋', "Ask, are you okay? Then get help.", 1), ('😂', "Laugh at him.", 0), ('🏃', "Run away.", 0)], "Yes! Heroes check on people and get help."),
 ('share', '🚚👧', "You have two trucks. Your friend has none. What would a hero do?", [('🤝', "Share a truck.", 1), ('🙈', "Hide the trucks.", 0), ('😝', "Say, ha ha, these are mine.", 0)], "Yes! Sharing makes playing more fun for everybody."),
 ('angry', '😡🌋', "You feel so mad that you want to hit. What would a hero do?", [('🌬️', "Stop, and take three slow breaths.", 1), ('👊', "Hit somebody.", 0), ('🧸', "Throw a toy.", 0)], "Yes! Slow breaths help your body calm down. Try one with me. Breathe in, and breathe out."),
 ('alone', '🧍🌳', "A new kid is standing all alone at the park. What would a hero do?", [('👋', "Say, hi! Do you want to play?", 1), ('👉', "Point at the new kid.", 0), ('🚪', "Tell the new kid to go home.", 0)], "Yes! One kind word can make a new friend."),
 ('spill', '🥛💦', "Oops! You spilled your milk on the floor. What would a hero do?", [('🧽', "Tell a grown-up, and help clean it up.", 1), ('🤫', "Hide, and keep it a secret.", 0), ('🐕', "Blame the dog.", 0)], "Yes! Everybody spills. Heroes tell the truth and help clean up."),
 ('ball', '⚽🚗', "Your ball rolled into the street. What would a hero do?", [('🧑', "Stop, and get a grown-up.", 1), ('🏃', "Run into the street to get it.", 0), ('🚲', "Ride a bike into the street.", 0)], "Yes! Heroes stay safe. Never run into the street."),
 ('hard', '🧩😖', "This puzzle is really hard. What would a hero do?", [('💪', "Try a new way, or ask for help.", 1), ('🗑️', "Throw the puzzle away.", 0), ('😭', "Quit, and never try again.", 0)], "Yes! Hard things make your brain stronger."),
 ('lost', '🏬👀', "You are at the store, and you can't see your grown-up. What would a hero do?", [('🧑‍💼', "Stay inside, and tell a store worker.", 1), ('🚪', "Walk outside alone.", 0), ('🛒', "Hide, and don't tell anyone.", 0)], "Yes! Stay in the store and tell a worker. They can help find your grown-up."),
]
# Put in order: id, pictures first to last, what to say when it is right
ORDER = [
 ('egg', ['🥚', '🐣', '🐔'], "First an egg, then a baby chick, then a big chicken!"),
 ('tree', ['🌰', '🌱', '🌳'], "First a seed, then a little plant, then a big tree!"),
 ('person', ['👶', '👦', '👴'], "First a baby, then a boy, then a grandpa!"),
 ('cake', ['🥣', '🔥', '🎂'], "First you mix it, then you bake it, then you eat cake!"),
 ('shoes', ['🧦', '👟', '🏃'], "First socks, then shoes, then you run!"),
 ('day', ['🌅', '☀️', '🌙'], "First the sun comes up, then it is day, then it is night!"),
 ('rain', ['☁️', '🌧️', '🌈'], "First a cloud, then the rain, then a rainbow!"),
]

L = {}      # id -> what it says
TAG = {}    # id -> delivery tag for the voice
def line(i, t, tag=''): L[i] = t; TAG[i] = tag
line('hello', "Hi, hero! Tap the big green button to start today's missions!", 'excited')
line('hello2', "Welcome back, hero! Your truck is ready!", 'excited')
line('pick_game', "Pick any game you want!", 'happy')
line('g_sounds', "Sound Smash! Listen for the sound, then smash the right car!", 'excited')
line('g_load', "Tire Loader! Let's load up the truck!", 'excited')
line('g_ramp', "Ramp Builder! Drag the shapes to fill in the ramp!", 'excited')
line('g_blend', "Word Rescue! Put the sounds together to save the day!", 'excited')
line('g_trace', "Power Writer! Write letters to charge up your hero!", 'excited')
line('g_help', "Hero Helper! Heroes use their brains and their hearts!", 'excited')
for i, t in enumerate(["Yes!", "You got it!", "Super job!", "Wow, you worked that out!", "That's hero thinking!", "Boom! Nice!"]): line(f'yes{i+1}', t, 'excited')
line('try1', "Not that one. Listen again.", 'warmly'); line('try2', "Good try! Let's look again.", 'warmly'); line('try3', "Hmm, try another one.", 'warmly')
line('glow', "I'll help. Tap the one that is glowing.", 'warmly')
line('level_up', "Level up! You're ready for something harder!", 'excited')
line('round_done', "Mission complete! You earned a power bolt!", 'excited')
line('next_up', "Here comes your next mission!", 'excited')
line('day_done', "You finished all of today's missions! You are a real hero!", 'excited')
line('unlock_truck', "You unlocked a new monster truck!", 'excited'); line('unlock_hero', "You unlocked a new superhero!", 'excited')
line('garage', "Pick your truck, and pick your hero!", 'happy')
line('locked', "Keep playing to unlock that one!", 'warmly')
# Sound Smash
line('smash', "Smash the car that says...", 'happy'); line('this_says', "This one says...", 'warmly'); line('that_says', "That one says...", 'warmly'); line('listen', "Listen for...", 'warmly')
line('starts', "Which one starts with...", 'happy'); line('ends', "Which one ends with...", 'happy')
for k, (s, w, e) in SOUNDS.items(): line(f'as_{k}', f"like {w}!" if k != 'x' else "like the end of fox!", 'happy')
# Word Rescue
line('bl_listen', "Listen. What word do these sounds make?", 'happy')
line('bl_tap', "Tap each letter to hear its sound. Then find the picture.", 'happy')
line('bl_build', "Build this word...", 'happy'); line('bl_first', "What sound comes first?", 'warmly'); line('bl_next', "What sound comes next?", 'warmly')
line('bl_read', "Read this word all by yourself. Then find the picture.", 'excited')
line('bl_word', "The word is...", 'warmly'); line('bl_saved', "You saved the day!", 'excited')
allwords = sorted(set(WORDS) | {w for k, (s, w, e) in SOUNDS.items()})
for w in allwords: line(f'w_{w}', f"{w}.")
# Tire Loader
for n in range(4, 11): line(f'load_{n}', f"Load {n} tires! Then push the green button.", 'happy')
for n in range(5, 11): line(f'make_{n}', f"This truck needs {n} tires. Some are already on. Add more to make {n}!", 'happy')
for n in range(3, 9): line(f'off_{n}', f"Too many tires! Take some off, so there are just {n}.", 'happy')
for n in range(11, 20): line(f'teen_{n}', f"That crate has 10 tires. Add more to make {n}!", 'happy')
line('cmp_more', "Which truck has more tires?", 'happy'); line('cmp_fewer', "Which truck has fewer tires? Fewer means not as many.", 'happy')
line('hide', "Watch close! Tires are going under the cover. How many are there in all?", 'mischievously')
line('count', "Let's count them together.", 'warmly'); line('too_few', "We need more. Keep loading!", 'warmly'); line('too_many', "That's too many. Tap a tire to take it off.", 'warmly')
for n in range(1, 21): line(f'n_{n}', f"{n}.")
# Ramp Builder
line('ramp_turn', "Tap a shape to turn it. Then drag it in.", 'happy'); line('ramp_nolines', "No lines this time! Can you work out where the shapes go?", 'mischievously')
line('ramp_extra', "Watch out! You won't need all the shapes.", 'mischievously')
line('ramp_done', "You built it! Watch the truck go!", 'excited'); line('ramp_stuck', "Try turning it, or try a new spot.", 'warmly')
for k, t in dict(sq='square', rect='rectangle', tri='triangle', big='big triangle').items(): line(f'sh_{k}', f"{t}.")
# Power Writer
line('tr_go', "Start at the green dot, and follow the road.", 'happy'); line('tr_off', "Oops, off the road! Go back to the green dot.", 'warmly')
line('tr_name', "Let's write your name!", 'excited'); line('tr_hide', "Now the road is hidden. You can do it from memory!", 'excited'); line('tr_charge', "Power charged!", 'excited')
import string
NAMES = dict(zip(string.ascii_lowercase, "ay bee see dee ee eff jee aitch eye jay kay ell em en oh pee cue ar ess tee you vee double-you ex why zee".split()))
for k in NAMES: line(f'l_{k}', f"{k.upper()}.")
# Hero Helper
for k in FEEL: line(f'find_{k}', f"Find the face that looks {k}.", 'happy')
for i, p, t, r, wr, why in STORIES: line(f'st_{i}', t, 'warmly'); line(f'st_{i}_y', why, 'warmly')
for i, p, t, opts, why in HELP:
    line(f'hp_{i}', t, 'warmly'); line(f'hp_{i}_y', why, 'excited')
    for n, (e, o, r) in enumerate(opts): line(f'hp_{i}_{n+1}', o)
line('hp_no', "Hmm. Would that help? Try another one.", 'warmly')
line('or_go', "Put these in order. Tap what happens first.", 'happy'); line('or_next', "What happens next?", 'warmly')
for i, p, t in ORDER: line(f'or_{i}', t, 'happy')

SAY = {'web.': 'Web.', 'I.': 'I.'}
def spoken(i, t):
    if i.startswith('l_'): t = NAMES[i[2:]].replace('-', ' ').capitalize() + '.'
    return f"[{TAG[i]}] {t}" if TAG[i] else t
if __name__ == '__main__':
    os.makedirs(f'{ROOT}/data', exist_ok=True)
    pic = {**{w: e for k, (s, w, e) in SOUNDS.items()}, **WORDS}
    content = dict(groups=GROUPS, anchors={k: [w, e] for k, (s, w, e) in SOUNDS.items()}, words=list(WORDS), pictures=pic, alike=ALIKE, feel=FEEL,
      stories=[dict(id=i, pic=p, answer=r, wrong=w) for i, p, t, r, w, y in STORIES],
      help=[dict(id=i, pic=p, options=[dict(e=e, right=bool(r)) for e, o, r in opts]) for i, p, t, opts, y in HELP],
      order=[dict(id=i, pics=p) for i, p, t in ORDER])
    json.dump(content, open(f'{ROOT}/data/content.json', 'w'), ensure_ascii=False, indent=1)
    json.dump({**{f's_{k}': v[0] for k, v in SOUNDS.items()}, **L}, open(f'{ROOT}/data/lines.json', 'w'), ensure_ascii=False, indent=1)
    items = [(i, spoken(i, t)) for i, t in L.items()]; batches = []; cur = []; size = 0
    short = [x for x in items if x[0][:2] in ('w_', 'n_', 'l_') or x[0].startswith('sh_')]; rest = [x for x in items if x not in short]
    for grp, cap, cnt in ((rest, 1500, 22), (short, 900, 26)):
        cur, size = [], 0
        for it in grp:
            if cur and (size + len(it[1]) > cap or len(cur) >= cnt): batches.append(cur); cur, size = [], 0
            cur.append(it); size += len(it[1]) + 14
        if cur: batches.append(cur)
    json.dump({f'b{n+1:02d}': b for n, b in enumerate(batches)}, open(f'{HERE}/batches.json', 'w'), ensure_ascii=False, indent=1)
    print(len(L), 'lines', sum(len(t) for t in L.values()), 'chars', len(batches), 'batches')
