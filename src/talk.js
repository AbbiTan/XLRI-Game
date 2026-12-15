// Talking to Abhinav: she types, he answers. No AI: a hand-written bank of his lines, picked by what she said
// (intents matched by keywords), where they are, the time of day and what they are doing, with a little memory
// (what she told him, what they just talked about) so follow-ups like "why?" or "really?" make sense.
// He is a first-year PGDM student like her, from Pune, lives in St. Thomas, plays football and the guitar badly.

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// where-specific small talk: keyed by a word in the place name or the interior
const PLACE = [
  [/bishu/, ['Bishu Da makes the best chai on campus. Not up for debate.', 'Maggi or chai? Why not both.', 'Half the batch is here between classes. The other half is lying about being in the library.']],
  [/tata|auditorium/, ['This hall gets loud when the whole batch is in.', 'Induction talks here, convocation here. Big place, big speeches.', 'Sit straight, the directors can see the back rows. Probably.']],
  [/lc ?1|learning centre 1|lh ?1|classroom|lecture/, ['LC1 smells like whiteboard markers and panic before quizzes.', 'I always sit in the second row. Close enough to look interested, far enough to survive cold calls.', 'Marketing in LH1 again. At least the AC works.']],
  [/lc ?2|learning centre 2/, ['LC2 is the new side. Fancier, but further from Bishu.']],
  [/gate/, ['The guard already knows my name. Second day, I swear.', 'This gate is where everyone takes their first-day photo. Want one?']],
  [/enright|mess/, ['Mess food today? Let us hope it is paneer day.', 'The mess is the real centre of campus. Everything happens over dal and rice.']],
  [/teresa|room|hostel/, ['Your room is way neater than mine. I have a mountain of laundry.', 'Hostel life: Maggi at 2 am and someone always playing music next door.']],
  [/thomas/, ['That is my hostel, St. Thomas. Do not judge the noise at night.']],
  [/mdp|hotel/, ['MDP is for the executives. Proper hotel rooms. We just visit and pretend.']],
  [/library/, ['The library is so quiet I can hear my own regrets about the case reading.']],
  [/jlt|lawn/, ['This lawn at sunset is unreal. People play guitar here in the evenings.']],
  [/gym|court|track|badminton/, ['I keep saying I will start running here at six. I have said it twice now.']],
];

// intents: patterns (any match counts) and his replies; a reply may be a function of (ctx, match, mem)
const I = [
  { id: 'greet', re: [/^(hi+|hey+|hello+|yo+|hii+|heya|sup|wassup|namaste|good (morning|afternoon|evening))\b/], r: [
    (c) => `Hey Reet! ${c.night ? 'Still awake?' : 'What is up?'}`, 'Hey! I was just thinking about getting chai.', 'Hello hello. What is the plan?', (c) => `Good ${c.part}! Sleep well?`] },
  { id: 'howareyou', re: [/how (are|r) (you|u)|how('?s| is) it going|how you doing|kaise ho|kya haal|what'?s up with you|you ok/], r: [
    'Good, good. Bit tired, but good. You?', 'Honestly? Running on chai and fear of the next quiz. You?', 'Better now. Mornings are hard. How about you?', 'All good! Still getting used to this place. You?'] },
  { id: 'fine', re: [/^(i'?m |im )?(good|fine|great|ok|okay|alright|not bad|doing well|all good|badhiya|mast)\b/], r: [
    'Nice. Good to hear.', 'Good! Day two and we are still alive.', 'Great. Let us keep it that way till the quiz at least.'] },
  { id: 'tired', re: [/tired|sleepy|exhausted|neend|no sleep|didn'?t sleep|so done|drained/], r: [
    (c) => (c.night ? 'Then sleep! The case can wait till morning. Mostly.' : 'Chai at Bishu fixes that. Come on.'), 'Same. I slept at 3 because of that series.', 'Power nap between classes. Twenty minutes, I will wake you.'] },
  { id: 'hungry', re: [/hungry|bhook|starving|food|eat|khana|lunch|dinner|breakfast|snack|maggi/], r: [
    (c) => (c.night ? 'Night canteen Maggi? I am in.' : 'Mess or Bishu? Mess is free, Bishu is tasty.'), 'I could eat. Mess has paneer today, I checked.', 'Let us go to the mess, it is right at Fr Enright. I will save you a seat.', 'Bishu Maggi with extra chilli. Trust me.'] },
  { id: 'chai', re: [/\bchai\b|tea|coffee|nescafe/], r: [
    'Chai is always yes.', 'Bishu Da, two chai, one less sugar. That is your order now, I decided.', 'Coffee people and chai people can still be friends. Barely.'] },
  { id: 'bored', re: [/bored|boring|nothing to do|kuch nahi|timepass/], r: [
    'Want to cycle around? The road to the new side is nice.', 'Let us go sit at JLT lawn. Someone is always playing guitar there.', 'We could explore. I still have not seen half the campus.', (c) => (c.night ? 'One episode of that series?' : 'Bishu, then the library, then we pretend we studied.')] },
  { id: 'stressed', re: [/stress|anxious|nervous|scared|worried|tension|pressure|overwhelm|panic/], r: [
    'Hey, it is normal. Everyone is figuring it out. You are doing fine.', 'One thing at a time. What is worrying you most?', 'We will do the case together tonight. It will be okay.', 'Deep breath. Week one is chaos for everybody, even the toppers.'] },
  { id: 'sad', re: [/\bsad\b|upset|crying|miss home|homesick|lonely|down today|feel low|depressed/], r: [
    'Hey. Come here. Want to talk about it?', 'Missing home is the worst in week one. Call them tonight, it helps.', 'I am around, okay? Chai and a walk, no talking needed if you do not want.', 'You are not alone in that. Half the batch is homesick, they just hide it.'] },
  { id: 'happy', re: [/happy|excited|yay|awesome|amazing|love this|so good|best day/], r: [
    'Haha, that energy! Love it.', 'Right? This place grows on you.', 'Same! Feels unreal that we are actually here.'] },
  { id: 'name', re: [/your name|who are you|what'?s your name/], r: ['Abhinav. We met at the gate, remember? Rude.', 'Abhinav! Your campus tour guide, unpaid.'] },
  { id: 'year', re: [/which year|what year|senior|junior|batch|first year|second year/], r: [
    'First year, same as you. PGDM, batch of 2028.', 'First year! We are both new here. I just pretend I know the way.'] },
  { id: 'from', re: [/where (are )?(you|u) from|hometown|your home|native|kahan se/], r: [
    'Pune. Everyone here says Pune people are dramatic. Lies.', 'Pune! My mom already sent two boxes of snacks. I will share.'] },
  { id: 'hostel', re: [/where do you (live|stay)|your hostel|your room|which hostel/], r: [
    'St. Thomas, the men\'s residence past the hostel road.', 'St. Thomas. My room faces the trees, so at least the view is nice.'] },
  { id: 'hobby', re: [/hobb|free time|what do you (like|do for fun)|interests|passion/], r: [
    'Football in the evenings, and guitar. Badly. Very badly.', 'I play football, and I binge series way too much. You?', 'Guitar. I know four chords and I use them all in every song.'] },
  { id: 'music', re: [/music|song|sing|guitar|playlist|spotify|band/], r: [
    'I will play you something on the guitar sometime. Lower your expectations first.', 'Arijit when sad, Diljit when happy. That is the system.', 'Send me your playlist, mine is stuck on the same ten songs.'] },
  { id: 'series', re: [/netflix|series|show|movie|film|episode|watch/], r: [
    'Tonight, one episode. Okay two. Okay we both know it will be four.', 'We have to finish that series, the last episode broke my brain.', 'I will bring the laptop to your room, you bring the chips.'] },
  { id: 'smoke', re: [/smoke|cigarette|sutta|ciggy|lighter/], r: [
    'After dinner, on the hostel road. Do not tell my mom.', 'One, and then we work on the case. Deal?', 'You keep stealing my lighter, I know it is you.'] },
  { id: 'party', re: [/party|dance|celebrate|night out|chill tonight/], r: [
    'Party in your room? I will call the gang. Kabir brings the speaker.', 'Ensemble is coming up, the fest. The parties then are insane, they say.', 'I dance like a broken fan, just so you know.'] },
  { id: 'class', re: [/class|lecture|prof|professor|session|cold call|attendance/], r: [
    'Marketing in LH1. I will keep you a seat in the second row.', 'The prof cold-called me yesterday. I said "segmentation" and he nodded. Victory.', 'Attendance matters here, do not bunk the first week at least.'] },
  { id: 'study', re: [/study|case|assignment|homework|deadline|quiz|exam|test|reading|submission/], r: [
    'Case is due at nine. Library tonight, then mess, then panic.', 'Let us split the case. You do the analysis, I make the slides look pretty.', 'The quiz is on Friday. I have read exactly one page.', 'Study group at my place? Kidding, my room is a disaster. Library.'] },
  { id: 'placement', re: [/placement|job|internship|career|salary|summer|cv|resume/], r: [
    'Summers already? It is week one, let me breathe!', 'Everybody says the first term decides your summer internship. No pressure.', 'I want marketing. Or consulting. Or whatever pays for a bike.'] },
  { id: 'xlri', re: [/xlri|college|campus|this place|institute/], r: [
    'Still cannot believe we made it here. Remember the interview?', 'The campus is so green. Jamshedpur surprised me.', 'XLRI feels like a small town where everyone knows your business.'] },
  { id: 'jamshedpur', re: [/jamshedpur|city|outside campus|jubilee|dimna|bistupur|sakchi/], r: [
    'Jubilee Park this weekend? There is a lake and the lights at night are nice.', 'Bistupur for momos on Sunday. I have heard legends.', 'Dimna Lake at sunrise, if we can wake up. We cannot, but still.'] },
  { id: 'weather', re: [/weather|hot|cold|rain|sunny|humid|garmi|thand/], r: [
    (c) => (c.night ? 'Nice breeze tonight, finally.' : 'This heat, man. Jamshedpur does not play.'), 'Monsoon here is something else, they say. Everything turns green.'] },
  { id: 'time', re: [/what time|time is it|kitne baje|is it late/], r: [
    (c) => (c.night ? 'Late. Like, sleep-or-regret late.' : `It is ${c.part}. Plenty of time for chai.`)] },
  { id: 'where', re: [/where are we|what is this place|where am i|kahan hain/], r: [
    (c) => (c.place ? `${c.place}. You were here yesterday too, tour girl.` : 'Somewhere between Bishu and lost.'), (c) => (c.place ? `This is ${c.place}.` : 'Honestly, no idea. Follow the road?')] },
  { id: 'next', re: [/what (now|next)|where (to|should we go)|what should we do|plan for today|kya karein|where next/], r: [
    (c) => (c.stop ? `Next is ${c.stop}. Come on, I will race you. Walking.` : 'Bishu, mess, or a cycle ride? You pick.'), (c) => (c.stop ? `We should head to ${c.stop}.` : 'Explore! The map has those blue dots, let us check one.')] },
  { id: 'wait', re: [/^(wait|stay|stop|ruko|ruk)( here| there| for me)?\b|wait here|stay here|hold on/], act: 'wait', r: ['Okay, I will wait here.', 'Fine, I am not moving. Do not forget me.', 'Waiting. Bring chai on your way back.'] },
  { id: 'follow', re: [/come( on| with me|here)?$|follow me|let'?s go|chalo|chal|come along|let us go|with me/], act: 'follow', r: ['Coming!', 'Right behind you.', 'Lead the way, captain.', 'Chalo!'] },
  { id: 'cycle', re: [/cycle|bike|ride|pillion/], r: [
    (c) => (c.riding ? 'Careful on the speed bumps, I am holding on for my life.' : 'Take a cycle from the stand, I will sit on the carrier.'), 'You drive, I navigate. Badly.', 'If you skid one more time I am walking.'] },
  { id: 'compliment', re: [/you'?re (nice|sweet|funny|cute|smart|kind|the best|awesome)|you look (good|nice|cute|handsome)|handsome|i like you|good friend/], r: [
    'Haha, stop, I will start believing it.', 'You are not so bad yourself.', 'Okay now I have to buy the chai. Smooth.', 'That is very nice of you. Noted, for when I need a reference.'] },
  { id: 'love', re: [/i love you|date me|be my|crush|boyfriend|girlfriend|marry/], r: [
    'Whoa, first week and you are already proposing? At least buy me chai first.', 'Haha. Let us survive the quiz first, then we talk.', 'Smooth. Very smooth. I am blushing, do not look.'] },
  { id: 'insult', re: [/stupid|idiot|dumb|shut up|annoying|you suck|go away|irritating|pagal|bakwas/], r: [
    'Hey! Rude. Accurate, maybe, but rude.', 'Okay okay, I will be quiet. For five minutes.', 'Wow. And I was going to buy you chai.'] },
  { id: 'sorry', re: [/sorry|my bad|apologi/], r: ['Arre, no problem at all.', 'All good, do not worry.', 'Already forgotten.'] },
  { id: 'thanks', re: [/thank|thanks|thx|shukriya|ty\b/], r: ['Anytime.', 'Of course!', 'That is what friends are for. Also you owe me chai.'] },
  { id: 'joke', re: [/joke|make me laugh|something funny|bore me/], r: [
    'Why did the MBA student bring a ladder to class? Because the prof said the course was on another level.', 'My CV says "team player". My football team disagrees.', 'I asked the mess for a balanced diet. They gave me a roti in each hand.'] },
  { id: 'family', re: [/family|mom|mum|dad|parents|sister|brother|ghar/], r: [
    'My mom calls twice a day. Once to ask if I ate, once to ask again.', 'My sister is in school, she thinks I am famous now because XLRI.', 'Did you call home today? You should.'] },
  { id: 'friends', re: [/friends|people here|batch mates|gang|kabir|ishita|rohan|meera|tanvi/], r: [
    'Kabir is the loud one, Ishita is the smart one, and I am the hungry one.', 'The gang is nice. We should all go to Jubilee Park on Sunday.', 'You will like Meera, she already finished the case. Monster.'] },
  { id: 'sport', re: [/football|cricket|badminton|gym|run|sports|workout|exercise/], r: [
    'Football on the ground at six, come watch me miss goals.', 'Badminton courts are by the gymnasium. Rematch?', 'I joined the gym. I have gone once. It counts.'] },
  { id: 'agree', re: [/^(yes|yeah|yep|yup|sure|ok|okay|haan|ha|hmm+|right|true|exactly|correct|absolutely|definitely)\b/], r: [
    (c, m, mem) => (mem.lastQ ? 'Great, then it is decided.' : 'Right?'), 'Exactly.', 'See, we agree on everything. Except coffee.'] },
  { id: 'disagree', re: [/^(no|nope|nah|nahi|never|not really)\b/], r: ['No? Okay, your call.', 'Fair enough.', 'Hmm. Convince me then.'] },
  { id: 'laugh', re: [/^(ha(ha)+|lol|lmao|rofl|hehe+|xd)/], r: ['Haha, I know right?', 'I am hilarious, I keep telling people.', 'Glad someone laughs at my jokes.'] },
  { id: 'why', re: [/^why\b|^but why|^how come/], r: [
    (c, m, mem) => (mem.lastId === 'study' ? 'Because the prof said so, and he controls our grades.' : mem.lastId === 'hungry' ? 'Because the mess closes at ten and I panic.' : 'Honestly? No good reason. It just felt right.'), 'Good question. I will think about it over chai.'] },
  { id: 'really', re: [/^really|^seriously|^are you sure|^sach|^for real/], r: ['Really really.', 'Swear on Bishu Da\'s chai.', 'Okay, maybe I exaggerated a little.'] },
  { id: 'bye', re: [/\bbye\b|good ?night|see you|gn\b|later|cya|tata|chalta/], r: [
    (c) => (c.night ? 'Good night! Do not stay up with the case.' : 'See you in class!'), 'Bye bye. Text me.', 'Later! Save me a seat.'] },
  { id: 'remember', re: [/do you remember|what did i (say|tell)|what do i like/], r: [
    (c, m, mem) => (mem.likes.length ? `You said you like ${mem.likes[mem.likes.length - 1]}. I listen, see.` : 'You have not told me much yet. Tell me something about you.')] },
  { id: 'ilike', re: [/i (like|love|enjoy) ([a-z ]{2,30})/, /my fav(ou?rite)? [a-z]+ is ([a-z ]{2,30})/], r: [
    (c, m) => `${cap(m)}? Nice. I am remembering that.`, (c, m) => `Okay, ${m}. Noted for your birthday.`, (c, m) => `${cap(m)}! We have that in common, kind of.`] },
  { id: 'ihate', re: [/i (hate|don'?t like|can'?t stand) ([a-z ]{2,30})/], r: [(c, m) => `Not a fan of ${m}? Okay, I will keep it away from you.`, (c, m) => `Same, honestly. ${cap(m)} is overrated.`] },
  { id: 'reet', re: [/what do you think (of|about) me|am i (annoying|weird|nice)|do you like me/], r: [
    'You are the first friend I made here. That counts for a lot.', 'You are fun. And you walk too fast.', 'You are alright. Ask me again after the quiz.'] },
  { id: 'abhinav_q', re: [/what are you doing|what r u doing|kya kar rahe/], r: [
    (c) => (c.seated ? 'Sitting next to you, obviously.' : c.riding ? 'Holding on to this carrier for dear life.' : 'Following you around like a lost puppy.'), 'Thinking about food. As always.'] },
  { id: 'sit', re: [/sit|baith|let'?s rest|take a seat/], r: [
    (c) => (c.seated ? 'We are sitting! Relax.' : 'Find a seat, I will sit next to you.'), 'My legs are dead. Yes, let us sit.'] },
  { id: 'help', re: [/help|how do i|what can you do|commands/], r: [
    'Tell me to wait here or follow you. Or ask me anything, I will make something up.', 'I can wait, follow, or tell you where we are going next. Also excellent chai suggestions.'] },
];

const FALLBACK_Q = ['Hmm, good question. What do you think?', 'Honestly, I have no idea. Ask Meera, she knows everything.', 'Let me think about that over chai.', 'That is deep. Too deep for before lunch.'];
const FALLBACK = ['Haha, tell me more.', 'Hmm, okay. And then?', 'Wait, really? Go on.', 'I am listening. Mostly.', 'Interesting. Very interesting.', 'Okay, that is fair.', 'Arre, you are funny.', 'Ha, true.'];

export class AbhinavTalk {
  constructor() { this.mem = { lastId: null, used: {}, likes: [], lastQ: false, n: 0 }; }

  // ctx: { place, night, part, riding, seated, stop }; returns { text, act }
  reply(text, ctx) {
    const t = (text || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ?!]/g, ' ').replace(/\s+/g, ' ').trim();
    const mem = this.mem; mem.n++;
    if (!t) return { text: 'Hmm?' };
    // "hey abhinav, chai at bishu?": answer the chai, not the hey
    const g = t.match(/^(hi+|hey+|hello+|yo+|oye|arre|listen|abhinav|abhi)( (abhinav|abhi|yaar|bro|dude))?[ ,!]+(.{4,})$/);
    if (g) { const r = this.reply(g[4], ctx); if (mem.lastId) { mem.n--; return r; } }
    let best = null, m = null;
    for (const it of I) {
      for (const re of it.re) { const r = t.match(re); if (r) { const score = r[0].length + (re.source.startsWith('^') ? 4 : 0); if (!best || score > best.score) { best = { it, score }; m = r; } } }
    }
    let out;
    if (best) {
      const it = best.it, cap2 = m && m[2] ? m[2].trim().replace(/\b(very|so|a lot|too)\b/g, '').trim() : '';
      if (it.id === 'ilike' && cap2) mem.likes.push(cap2);
      // where it fits, a word about the place instead of the generic line
      if ((it.id === 'where' || it.id === 'xlri') && ctx.place && Math.random() < 0.4) { const pl = PLACE.find(([re]) => re.test(ctx.place.toLowerCase())); if (pl) out = pick(pl[1]); }
      if (!out) {
        const used = (mem.used[it.id] ||= []);
        let opts = it.r.map((_, i) => i).filter((i) => !used.includes(i)); if (!opts.length) { used.length = 0; opts = it.r.map((_, i) => i); }
        const i = pick(opts); used.push(i); const r = it.r[i];
        out = typeof r === 'function' ? r(ctx, cap2 || (m && m[1]) || '', mem) : r;
      }
      mem.lastId = it.id; mem.lastQ = /\?$/.test(out);
      return { text: out, act: it.act };
    }
    // nothing matched: talk about the place now and then, else keep the conversation going
    const pl = ctx.place && PLACE.find(([re]) => re.test(ctx.place.toLowerCase()));
    if (pl && Math.random() < 0.3) out = pick(pl[1]);
    else out = /\?$/.test(t) || /^(what|who|where|when|how|which|do|does|is|are|can|will|should|would)\b/.test(t) ? pick(FALLBACK_Q) : pick(FALLBACK);
    mem.lastId = null; mem.lastQ = /\?$/.test(out);
    return { text: out };
  }
}
