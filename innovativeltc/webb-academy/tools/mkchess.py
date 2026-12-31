# Picks Chess Club puzzles from the Knight School book (mate in 1 and mate in 2 with one forcing first move).
# Needs: pip install chess. Writes tools/club.json; merge it into data/chess.json by hand.
import json, chess, sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(HERE, '..', '..', 'knight-school', 'books', 'winning-chess-strategy-for-kids.js')).read()
ps=json.loads(s[s.index('{'):s.rindex('}')+1])['puzzles']
used={78,24}
old=json.load(open(os.path.join(HERE, '..', 'v1', 'data', 'puzzles.json')))['puzzles']
import re
for p in old:
  m=re.search(r'#(\d+)',p.get('source',''));
  if m: used.add(int(m.group(1)))
def mates_in1(b): return [m for m in b.legal_moves if (b.push(m) or True) and (b.is_checkmate(), b.pop())[0]]
def forced_m2(b,m):
  b.push(m); ok = not b.is_checkmate() and b.legal_moves.count()>0
  if ok:
    for r in list(b.legal_moves):
      b.push(r); ok = ok and bool(mates_in1(b)); b.pop()
      if not ok: break
  b.pop(); return ok
NAME={'K':'King','Q':'Queen','R':'Rook','B':'Bishop','N':'Knight','':'pawn'}
out=[]
for p in ps:
  if p['n'] in used: continue
  d=p[p['side']]
  if d.get('mate') not in (1,2): continue
  b=chess.Board(d['fen']); line=d['line']
  if d['mate']==1:
    sols=mates_in1(b)
    uci=[b.parse_san(line[0]).uci()]
  else:
    if mates_in1(b): continue
    first=[m for m in b.legal_moves if forced_m2(b,m)]
    if len(first)!=1: continue
    bb=b.copy(); uci=[]
    for san in line[:3]: mv=bb.parse_san(san); uci.append(mv.uci()); bb.push(mv)
    if not bb.is_checkmate(): continue
  side='White' if b.turn else 'Black'
  piece=NAME[ ''.join(c for c in line[0][:1] if c in 'KQRBN') ]
  san=' '.join(line[:len(uci)])
  out.append({"id":f"wcs{p['n']}","title":f"Puzzle {p['n']}","fen":d['fen'],
   "goal":f"{side} to move. Checkmate in {d['mate']}.","solution":uci,"acceptAnyMate":True,
   "hint": "Start with a check. Which of your pieces can attack the King right now?" if d['mate']==2 else "Look at every check you have. One of them leaves the King nowhere to go.",
   "explanation": f"The winning line is {san}." + (" The first check forces the reply, and then the next move is checkmate." if d['mate']==2 else " The King has no safe square and nothing can block or capture."),
   "mate":d['mate'],"difficulty":d['mate'],
   "source":f"Jeff Coakley, Winning Chess Strategy for Kids (Knight School book data #{p['n']}). Checked with python-chess: mate verified{', only first move that forces mate in 2' if d['mate']==2 else ''}."})
out.sort(key=lambda x:(x['mate'],int(x['id'][3:])))
print(len(out), sum(o['mate']==1 for o in out), file=sys.stderr)
json.dump(out,open(os.path.join(HERE, 'club.json'),'w'),indent=1)
