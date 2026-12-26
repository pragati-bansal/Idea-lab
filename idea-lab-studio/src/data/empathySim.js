// Interconnected, topic-aware Empathy Game Engine for Step 3.
// Every single domain + sub-problem gets vivid, topic-specific people, real meter physics,
// dramatic Plot Twists that physically drop live scores, and dynamic human reactions.

export const FORMAT_META = {
  split: { id: 'split', label: 'Split 10 Points', tagline: '10 points total — giving more to one takes from another.' },
  triage: { id: 'triage', label: 'Rush-Hour Call', tagline: 'Pick one fast move and watch what jumps or crashes.' },
  check: { id: 'check', label: 'Assumption Check', tagline: 'Rank what feels urgent — then watch what you put last flip.' },
};

export function makeTopicKey(domain = '', sub = '', isCustom = false) {
  return `${isCustom ? 'custom' : 'preset'}::${String(domain || '').trim().toLowerCase()}::${String(sub || '').trim().toLowerCase()}`;
}

export const clampScore = (v) => Math.max(5, Math.min(98, Math.round(v)));

export function avgScore(meters) {
  const vals = [meters.speed, meters.safety, meters.trust, meters.budget];
  return Math.round(vals.reduce((a, b) => a + b, 0) / 4);
}

// Compute live meters from Stage 1 / Stage 2 actions
export function computeMeters({ sim, points, choiceId, ranked, twistHit = null, recovery = null }) {
  const base = { speed: 54, safety: 54, trust: 54, budget: 54 };
  const add = (d) => {
    if (!d) return;
    base.speed += d.speed || 0;
    base.safety += d.safety || 0;
    base.trust += d.trust || 0;
    base.budget += d.budget || 0;
  };

  if (sim.format === 'split' && points) {
    sim.needs.forEach((n) => {
      const p = points[n.id] || 0;
      const mult = (p - 3) * 4;
      if (n.tag === 'Time') add({ speed: mult * 1.4, budget: -Math.max(0, p - 5) * 3 });
      if (n.tag === 'Safety') add({ safety: mult * 1.5, budget: -Math.max(0, p - 5) * 2 });
      if (n.tag === 'Trust') add({ trust: mult * 1.5, speed: -Math.max(0, p - 6) * 2 });
      if (n.tag === 'Cost') add({ budget: mult * 1.5, safety: -Math.max(0, p - 6) * 2 });
      if (n.tag === 'Access') add({ trust: mult, safety: mult * 0.8, speed: -Math.max(0, p - 6) * 2 });
    });
  } else if (sim.format === 'triage' && choiceId) {
    const ch = sim.choices.find((c) => c.id === choiceId);
    add(ch?.delta);
  } else if (sim.format === 'check' && Array.isArray(ranked) && ranked.length) {
    const topTag = ranked[0]?.tag;
    const botTag = ranked[ranked.length - 1]?.tag;
    const boost = { Time: { speed: +18 }, Safety: { safety: +18 }, Trust: { trust: +18 }, Cost: { budget: +18 }, Access: { trust: +12, safety: +8 } };
    const drop = { Time: { speed: -12 }, Safety: { safety: -12 }, Trust: { trust: -12 }, Cost: { budget: -12 }, Access: { trust: -8, safety: -8 } };
    add(boost[topTag]);
    add(drop[botTag]);
  }

  add(twistHit);
  add(recovery);

  return {
    speed: clampScore(base.speed),
    safety: clampScore(base.safety),
    trust: clampScore(base.trust),
    budget: clampScore(base.budget),
  };
}

// ---------- CURATED EXACT SUB-PROBLEMS (ultra-vivid & specific) ----------
const SUB_CONFIGS = {
  'Smart City::Street Lighting': {
    format: 'split',
    prompt: 'Two dark bus stops, daytime-on bulbs, and stolen copper wire. Split 10 points to fix Street Lighting.',
    needs: [
      {
        id: 'com', role: 'Night Commuters', goal: 'Bright bus stops & safe turns after 8 PM', tag: 'Safety',
        twistHeadline: 'Bus stop poles went dark',
        twist: 'Two poles near the bus stop died at 8:15 PM — walkers started cutting into live traffic just to be seen.',
        twistHit: { safety: -24, trust: -10 },
        reactions: {
          stick: '“Still walking in pitch dark every evening... hope nothing happens.”',
          adjust: '“Thank you — lighting the main turn first helps us breathe easier.”',
          swap: '“Huge relief! Safe bus stops should have been step one all along.”',
        },
      },
      {
        id: 'res', role: 'Lane Residents', goal: 'No harsh bedroom glare & zero noon bulbs', tag: 'Trust',
        twistHeadline: 'Bulbs blazing at 1 PM',
        twist: 'Broken timers left 12 poles burning all afternoon and dark at night — people called the whole project a joke.',
        twistHit: { trust: -22, budget: -12 },
        reactions: {
          stick: '“Great... paying taxes for lights that only work in broad daylight.”',
          adjust: '“Fair enough — automatic dusk timers plus dimmers fix both sides.”',
          swap: '“Finally someone noticed! People trust fixes they can actually see working.”',
        },
      },
      {
        id: 'lin', role: 'Repair Crew', goal: 'Theft-proof cables & quick fault alerts', tag: 'Cost',
        twistHeadline: 'Copper wire stolen overnight',
        twist: 'Thieves stripped 60 metres of cable on the quiet stretch — half the repair budget just vanished twice.',
        twistHit: { budget: -26, safety: -10 },
        reactions: {
          stick: '“We’ll fix the same dead pole again next week with zero budget left.”',
          adjust: '“Smart call — sealed wiring saves money so more dark lanes stay lit.”',
          swap: '“Yes! Stop the theft leak first and every other street stays bright.”',
        },
      },
    ],
  },
  'Smart City::Waste Management': {
    format: 'split',
    prompt: 'Corner bins overflow by 8 AM and workers sort glass by hand. Split 10 points for Waste Management.',
    needs: [
      {
        id: 'res', role: 'Neighbors', goal: 'Clean corners & timely van buzz', tag: 'Trust',
        twistHeadline: 'Mixed bags dumped together',
        twist: 'Families sorted dry and wet bags all week — then saw the pickup van dump both into one heap.',
        twistHit: { trust: -24, speed: -8 },
        reactions: {
          stick: '“Why waste time sorting at home if it all gets mixed anyway?”',
          adjust: '“Better — separate pickup cues keep our lane’s habit alive.”',
          swap: '“Now we’ll actually sort! Trust brings the whole lane on board.”',
        },
      },
      {
        id: 'wrk', role: 'Cleaning Staff', goal: 'Zero bare-hand sharp waste sorting', tag: 'Safety',
        twistHeadline: 'Worker cut by hidden glass',
        twist: 'Broken glass sat mixed inside a wet kitchen bag at 5 AM — a worker got stitched up before sunrise.',
        twistHit: { safety: -26, trust: -10 },
        reactions: {
          stick: '“Easy to skip our safety when you’re not opening bags at 5 AM.”',
          adjust: '“Good start — gloves plus clear wet/dry drop points cut injuries fast.”',
          swap: '“Thank you. Safe shifts should never come last.”',
        },
      },
      {
        id: 'sup', role: 'Lane Supervisor', goal: 'Proof lanes are cleared & lower fuel burn', tag: 'Cost',
        twistHeadline: 'Diesel wasted on empty lanes',
        twist: 'Half-empty vans drove extra loops while one crowded hostel corner overflowed all afternoon.',
        twistHit: { budget: -24, speed: -10 },
        reactions: {
          stick: '“Same fixed routes, same wasted fuel, same overflowing corners.”',
          adjust: '“Nice balance — send vans where bins are actually full.”',
          swap: '“Smart! Cutting wasted runs pays for safer bins and gear.”',
        },
      },
    ],
  },
  'Smart City::Traffic Congestion': {
    format: 'triage',
    prompt: '8:40 AM rush locks up buses, autos, and walkers outside the main chowk. What’s your gut choice?',
    choices: [
      {
        id: 'c1', label: 'Live smart signal timers', favTag: 'Time', favored: 'Main-road cars', ignored: 'Walkers crossing wide roads', tag: 'Time',
        delta: { speed: +20, safety: -6, trust: +6, budget: -12 },
        twistHeadline: 'Walkers trapped 3 cycles',
        twist: 'Side lanes waited 3 full cycles — students started dodging moving autos between green lights.',
        twistHit: { safety: -24, trust: -10 },
        twistTag: 'Safety',
        reactions: {
          stick: '“Cars fly through, while walkers sprint across oncoming traffic.”',
          adjust: '“Fair fix — adding a guaranteed walk cycle keeps traffic AND kids safe.”',
          swap: '“Way better! No road is smart if walkers have to gamble crossing it.”',
        },
      },
      {
        id: 'c2', label: 'Clear parked cars & mark auto bays', favTag: 'Safety', favored: 'Buses & ambulances', ignored: 'Shop deliveries', tag: 'Safety',
        delta: { speed: +14, safety: +18, trust: -6, budget: -6 },
        twistHeadline: 'Delivery vans double-parked',
        twist: 'By day two, unloading vans blocked the lane anyway — zero nearby loading bay existed.',
        twistHit: { speed: -20, trust: -16 },
        twistTag: 'Trust',
        reactions: {
          stick: '“Rules without a loading spot just turn into shouting matches every morning.”',
          adjust: '“Smart — timed 15-minute morning drop bays keep both sides happy.”',
          swap: '“Finally! Working with shopkeepers fixes the jam for real.”',
        },
      },
      {
        id: 'c3', label: 'Alternate-route boards & app pins', favTag: 'Trust', favored: 'Daily drivers', ignored: 'Narrow hostel side-lanes', tag: 'Trust',
        delta: { speed: +12, safety: +4, trust: +14, budget: -10 },
        twistHeadline: 'Side lane choked with 100 cars',
        twist: 'Apps pushed every car into one narrow hostel street — now both roads are completely jammed.',
        twistHit: { speed: -24, safety: -12 },
        twistTag: 'Time',
        reactions: {
          stick: '“Now we jammed the side street too... everyone’s late twice over.”',
          adjust: '“Good tweak — cap detours away from school and hostel gates.”',
          swap: '“Yes! Splitting routes smartly protects calm neighborhood lanes.”',
        },
      },
    ],
  },
  'Smart City::Drainage & Flooding': {
    format: 'triage',
    prompt: 'Cloudburst hits! Gate road turns knee-deep in 15 minutes. What’s your first pick?',
    choices: [
      {
        id: 'c1', label: 'Drop sensors inside drains for alerts', favTag: 'Time', favored: 'Control desk', ignored: 'Plastic choking grates', tag: 'Time',
        delta: { speed: +16, safety: +8, trust: +6, budget: -14 },
        twistHeadline: 'Plastic jammed the sensor',
        twist: 'Wrappers covered the sensor in 30 minutes — dashboard showed "all clear" while water spilled over.',
        twistHit: { safety: -24, trust: -14 },
        twistTag: 'Safety',
        reactions: {
          stick: '“False green screen while bikes stall in dirty rainwater.”',
          adjust: '“Smart — add a mesh filter cap + visual road marker so it can’t lie.”',
          swap: '“Better! Physical warning signs never crash from floating plastic.”',
        },
      },
      {
        id: 'c2', label: 'Auto warning lights at low dips', favTag: 'Safety', favored: 'Evening bikers', ignored: 'Clearing the water', tag: 'Safety',
        delta: { speed: -6, safety: +22, trust: +8, budget: -10 },
        twistHeadline: 'Road stayed flooded 6 hrs',
        twist: 'Riders stopped stalling, yet angry crowds had zero detour info while water sat untouched.',
        twistHit: { speed: -22, trust: -14 },
        twistTag: 'Trust',
        reactions: {
          stick: '“Cool lights, still trapped behind a dirty lake for six hours.”',
          adjust: '“Balanced — pair live warnings with fast pump dispatch.”',
          swap: '“Yes! Clearing the choke fast matters just as much as warning riders.”',
        },
      },
      {
        id: 'c3', label: 'Quick clog-spot map from locals', favTag: 'Trust', favored: 'Local reporters', ignored: 'Only 1 pump truck', tag: 'Trust',
        delta: { speed: +6, safety: +4, trust: +18, budget: +10 },
        twistHeadline: '40 pins, only 1 pump',
        twist: 'Students dropped 40 flooded pins, yet one truck couldn’t reach even a third of them.',
        twistHit: { budget: -16, speed: -20 },
        twistTag: 'Cost',
        reactions: {
          stick: '“Collecting pins without action just makes people angrier.”',
          adjust: '“Good call — rank top 3 critical spots first by foot-traffic.”',
          swap: '“Smart pivot — solve high-risk choke spots with cheap mesh traps first.”',
        },
      },
    ],
  },
  'Smart City::Affordable Housing': {
    format: 'split',
    prompt: 'Split 10 points to fix cramped budget rooms and Affordable Housing near campus.',
    needs: [
      {
        id: 'ten', role: 'Students & Renters', goal: 'Fair rent, airflow & safe sockets', tag: 'Cost',
        twistHeadline: 'Hidden bills doubled rent',
        twist: 'Surprise water and power surcharges pushed a "cheap ₹4k room" past ₹7k by month two.',
        twistHit: { budget: -26, trust: -10 },
        reactions: {
          stick: '“Budget rooms aren’t budget if extra bills wipe out pocket money.”',
          adjust: '“Better — transparent meter tracking keeps both sides fair.”',
          swap: '“Huge win! Honest upfront cost is what renters actually care about.”',
        },
      },
      {
        id: 'own', role: 'Small Owners', goal: 'Timely upkeep & fewer empty rooms', tag: 'Trust',
        twistHeadline: 'Repairs delayed 3 months',
        twist: 'Owners ignored leaky walls until students moved out — leaving rooms empty and mouldy.',
        twistHit: { trust: -22, safety: -12 },
        reactions: {
          stick: '“Both owners and renters lose when tiny leaks turn into big bills.”',
          adjust: '“Smart — shared repair logs protect deposits AND rooms.”',
          swap: '“Yes! Fair upkeep keeps good rooms full and livable.”',
        },
      },
      {
        id: 'saf', role: 'Fire & Air Safety', goal: 'Clear exits, wiring & cross-air', tag: 'Safety',
        twistHeadline: 'Overloaded socket sparked',
        twist: 'Cheap extension boards melted inside a windowless room during peak summer AC/cooler rush.',
        twistHit: { safety: -26, trust: -8 },
        reactions: {
          stick: '“Saving ₹500 on wiring isn’t worth risking a midnight fire.”',
          adjust: '“Good move — basic breaker & airflow checks save lives.”',
          swap: '“100%! Safe wiring and exits should never be optional.”',
        },
      },
    ],
  },
  'Smart City::Parking': {
    format: 'split',
    prompt: 'Bikes block ramps and cars circle 20 mins. Split 10 points to fix Parking.',
    needs: [
      {
        id: 'rid', role: 'Riders & Drivers', goal: 'Spot open slots in seconds', tag: 'Time',
        twistHeadline: '20 mins circling daily',
        twist: '40 students burned extra petrol circling a full lot while 12 empty slots sat hidden behind Block B.',
        twistHit: { speed: -24, budget: -10 },
        reactions: {
          stick: '“Nobody wants to arrive 15 minutes early just to hunt a parking spot.”',
          adjust: '“Nice — simple live gate counters stop all the guessing.”',
          swap: '“Thank you! Showing hidden open slots clears half the rush.”',
        },
      },
      {
        id: 'wlk', role: 'Walkers & Ramp Users', goal: 'Clear footpaths & open ramps', tag: 'Safety',
        twistHeadline: 'Wheelchair ramp blocked',
        twist: 'Three parked scooters blocked the only hostel ramp — forcing walkers straight into busy cars.',
        twistHit: { safety: -26, trust: -10 },
        reactions: {
          stick: '“Extra parking doesn’t help if nobody can safely walk past it.”',
          adjust: '“Fair balance — keep yellow-zone ramps strictly clear.”',
          swap: '“Yes! Clear footpaths and ramps come before one extra bike slot.”',
        },
      },
      {
        id: 'shp', role: 'Market Shops', goal: 'Fair turnover & steady customers', tag: 'Cost',
        twistHeadline: 'Front slots held all day',
        twist: 'Long-stay cars locked prime spots from 9 AM to 7 PM — quick buyers stopped stopping at shops.',
        twistHit: { budget: -22, trust: -10 },
        reactions: {
          stick: '“Empty shops next to packed cars helps nobody.”',
          adjust: '“Smart — 30-minute front slots plus day lots further back.”',
          swap: '“Awesome! Quick turnover keeps local shops alive.”',
        },
      },
    ],
  },
};

// ---------- SMART KEYWORD-AWARE TOPIC PACK GENERATOR (for all 130+ sub-problems & custom topics) ----------
function inferKeywordPack(domain, sub, group) {
  const subTxt = String(sub || '').toLowerCase();
  const txt = `${subTxt} ${String(domain || '').toLowerCase()}`;
  const is = (re) => re.test(subTxt);
  const isAny = (re) => re.test(txt);

  if (is(/(queue|line|wait|crowd|rush|token|canteen queue|mess queue)/)) {
    return {
      format: 'triage',
      prompt: `Peak break hits and "${sub}" backs up past the door. What’s your gut choice?`,
      choices: [
        { id: 'c1', label: 'Live digital token & queue app', favored: 'Students checking phones', ignored: 'Slow kitchen / counter speed', tag: 'Time', delta: { speed: +18, safety: 0, trust: +8, budget: -8 }, twistHeadline: 'Queue moved, counter didn’t', twist: `Everyone held a token for "${sub}", yet the same rush hit the counter all at once.`, twistHit: { speed: -20, trust: -14 }, twistTag: 'Cost', reactions: { stick: '“Cool token screen, still standing hungry for 25 minutes.”', adjust: '“Smart — add staggered 5-min pickup slots to spread the rush.”', swap: '“Yes! Splitting arrival times clears the line for real.”' } },
        { id: 'c2', label: 'Split fast-lane & combo trays', favored: 'Quick-grab students', ignored: 'Custom meal orders', tag: 'Safety', delta: { speed: +20, safety: +8, trust: +4, budget: -6 }, twistHeadline: 'Special orders got skipped', twist: `Fast lanes sped up "${sub}", while custom or allergy orders got forgotten twice.`, twistHit: { trust: -22, safety: -10 }, twistTag: 'Access', reactions: { stick: '“Fast only works if you order the exact default combo.”', adjust: '“Nice — keep one small dedicated desk for custom orders.”', swap: '“Fair! Everyone eats fast without being pushed aside.”' } },
        { id: 'c3', label: 'Wall board showing live wait time', favored: 'Walk-in students', ignored: 'People arriving late', tag: 'Trust', delta: { speed: +8, safety: +6, trust: +18, budget: +10 }, twistHeadline: 'Board showed wrong wait time', twist: `When staff got busy, "${sub}" wait estimates froze and students stopped trusting it.`, twistHit: { trust: -24, speed: -10 }, twistTag: 'Time', reactions: { stick: '“Wrong wait times feel worse than no board at all.”', adjust: '“Better — auto sensor counter instead of manual updates.”', swap: '“Yes! Honest live counts earn real student trust.”' } },
      ],
    };
  }
  if (is(/(pothole|traffic|bus|auto|parking|cycle|helmet|drowsy|blind turn|overspeed|footpath|road)/)) {
    return {
      format: 'triage',
      prompt: `Peak traffic hits right where "${sub}" hurts most. Pick your move!`,
      choices: [
        { id: 'c1', label: 'Solar blinkers & street warning paint', favored: 'Evening two-wheelers', ignored: 'Fixing the actual road surface', tag: 'Safety', delta: { speed: +8, safety: +22, trust: +8, budget: -10 }, twistHeadline: 'Rain mud covered reflectors', twist: `Heavy rain hid road cues around "${sub}" in two days — riders still braked late.`, twistHit: { safety: -22, trust: -10 }, twistTag: 'Trust', reactions: { stick: '“Warning paint disappears the moment monsoon hits.”', adjust: '“Good — raised solar studs + regular check logs fix it.”', swap: '“Yes! Fix the hazard itself, not just the sign.”' } },
        { id: 'c2', label: 'Crowd photo reporting app', favored: 'Smartphone riders', ignored: 'Zero repair follow-through', tag: 'Trust', delta: { speed: +4, safety: +6, trust: +18, budget: +10 }, twistHeadline: '50 photos, zero patches', twist: `Riders sent dozens of "${sub}" pins, yet weeks passed with no visible patch.`, twistHit: { trust: -24, safety: -14 }, twistTag: 'Cost', reactions: { stick: '“People stopped reporting after the first month.”', adjust: '“Smart — publish top-5 worst spots with live fix dates.”', swap: '“Much better! Visible repairs keep riders trusting the system.”' } },
        { id: 'c3', label: 'Alert beep / slow-zone app', favored: 'Regular GPS users', ignored: 'Offline & local riders', tag: 'Time', delta: { speed: +14, safety: +8, trust: +6, budget: +12 }, twistHeadline: 'Local riders never use GPS', twist: `Daily riders around "${sub}" don’t open maps on familiar routes — they missed every beep.`, twistHit: { safety: -20, speed: -14 }, twistTag: 'Access', reactions: { stick: '“Nobody turns on Google Maps for their daily hostel road.”', adjust: '“Good tweak — put physical cues on the road itself.”', swap: '“100%! Street-level signs protect every rider automatically.”' } },
      ],
    };
  }

  if (isAny(/(light|lamp|dark|glare|pole|bulb)/)) {
    return {
      format: 'split',
      prompt: `Split 10 points to fix "${sub}" — bright streets, fair power use, and zero stolen wires.`,
      needs: [
        { id: 'n1', role: 'Night Walkers', goal: 'No dark blind spots after 8 PM', tag: 'Safety', twistHeadline: 'Dark corner near bus stop', twist: `One dead pole made "${sub}" unsafe right when evening classes let out.`, twistHit: { safety: -24, trust: -8 }, reactions: { stick: '“Still walking in the dark every night.”', adjust: '“Good — bright main paths make a huge difference.”', swap: '“Finally! Safe night walks matter most.”' } },
        { id: 'n2', role: 'Nearby Homes', goal: 'Auto dusk-to-dawn, zero glare', tag: 'Trust', twistHeadline: 'Lights stuck on at noon', twist: `Wasted daytime power around "${sub}" made locals lose faith in the setup.`, twistHit: { trust: -20, budget: -12 }, reactions: { stick: '“Still burning electricity all afternoon.”', adjust: '“Nice balance — smart dusk timers fix it.”', swap: '“Yes! People trust systems that don’t waste power.”' } },
        { id: 'n3', role: 'Repair Team', goal: 'Fault alerts & theft-proof wiring', tag: 'Cost', twistHeadline: 'Cable cut overnight', twist: `One stolen wire knocked out a full stretch of "${sub}" and doubled costs.`, twistHit: { budget: -24, safety: -10 }, reactions: { stick: '“Budget runs dry fixing the same stretch twice.”', adjust: '“Smart — sealed cables save cash long-term.”', swap: '“Yes! Stop repeat losses first.”' } },
      ],
    };
  }
  if (isAny(/(water|tank|leak|tap|drink|groundwater|tanker|handwash)/)) {
    return {
      format: 'split',
      prompt: `Water runs tight on campus. Split 10 points to solve "${sub}" fairly.`,
      needs: [
        { id: 'n1', role: 'Drinkers & Families', goal: 'Safe, clean water every day', tag: 'Safety', twistHeadline: 'Hidden contamination scare', twist: `Clear-looking water failed a quick check during "${sub}" — kids fell sick.`, twistHit: { safety: -26, trust: -10 }, reactions: { stick: '“We’re back to boiling water every night.”', adjust: '“Better — quick visible quality checks build trust.”', swap: '“Thank you! Safe water has to come first.”' } },
        { id: 'n2', role: 'Caretaker', goal: 'Stop climbing stairs & manual checks', tag: 'Time', twistHeadline: 'Tank overflowed 2 hours', twist: `Nobody noticed "${sub}" spilling thousands of litres before 9 AM.`, twistHit: { speed: -18, budget: -18 }, reactions: { stick: '“Still running upstairs five times every morning.”', adjust: '“Good move — auto level alerts save water and legs.”', swap: '“Huge relief! No more midnight overflows.”' } },
        { id: 'n3', role: 'Paying Committee', goal: 'Cut leaks & tanker bills', tag: 'Cost', twistHeadline: 'Hidden pipe leak spiked bills', twist: `A silent leak tied to "${sub}" pushed monthly tanker bills up 40%.`, twistHit: { budget: -24, trust: -8 }, reactions: { stick: '“Money keeps draining right down the wall.”', adjust: '“Smart — catching leaks early pays for itself.”', swap: '“Yes! Lower bills keep the whole hostel onboard.”' } },
      ],
    };
  }
  if (isAny(/(waste|bin|garbage|trash|food|canteen|segregat|recycl|e-waste|plastic|mess)/)) {
    return {
      format: 'split',
      prompt: `Split 10 points to tackle "${sub}" without pushing the mess onto someone else.`,
      needs: [
        { id: 'n1', role: 'Students / Homes', goal: 'Clean spots & clear drop rules', tag: 'Trust', twistHeadline: 'Sorted waste got remixed', twist: `People quit caring about "${sub}" once separate bins were dumped together.`, twistHit: { trust: -22, speed: -8 }, reactions: { stick: '“Feels pointless sorting if it ends up in one pile.”', adjust: '“Nice — keeping dry/wet separate keeps habits alive.”', swap: '“Yes! Clear follow-through wins everyone over.”' } },
        { id: 'n2', role: 'Cleaning Staff', goal: 'Safe handling & quick cues', tag: 'Safety', twistHeadline: 'Worker injured on shift', twist: `Sharp waste hidden during "${sub}" hurt a worker early in the morning.`, twistHit: { safety: -26, trust: -8 }, reactions: { stick: '“Still risky opening mixed bags at sunrise.”', adjust: '“Good call — safer drop points cut injuries.”', swap: '“Thank you! Worker safety comes first.”' } },
        { id: 'n3', role: 'Ops & Budget', goal: 'Less waste & lower pickup cost', tag: 'Cost', twistHeadline: 'Pickups wasted half-empty', twist: `Fixed schedules around "${sub}" burned fuel while hot spots spilled over.`, twistHit: { budget: -22, speed: -10 }, reactions: { stick: '“Same cost, same mess every weekend.”', adjust: '“Smart — pick up only when bins are full.”', swap: '“Great! Saving fuel funds better gear.”' } },
      ],
    };
  }
  if (isAny(/(scam|upi|fraud|phish|password|cyber|deepfake|fake job)/)) {
    return {
      format: 'triage',
      prompt: `"${sub}" just hit 150 students & nearby shops in one day. Your gut choice?`,
      choices: [
        { id: 'c1', label: 'Show English warning pop-ups', favored: 'Fluent English readers', ignored: 'Rushed shopkeepers', tag: 'Safety', delta: { speed: +14, safety: -6, trust: +6, budget: +12 }, twistHeadline: 'Users tapped "OK" blind', twist: `During lunch rush, people clicked straight through pop-ups on "${sub}".`, twistHit: { safety: -24, trust: -12 }, twistTag: 'Access', reactions: { stick: '“Nobody reads walls of text while a queue waits.”', adjust: '“Better — short local voice prompts catch attention.”', swap: '“Yes! Calm regional audio actually stops rushed taps.”' } },
        { id: 'c2', label: '5-sec calm voice pause', favored: 'First-time digital users', ignored: 'Speed for regulars', tag: 'Access', delta: { speed: -8, safety: +22, trust: +12, budget: -6 }, twistHeadline: 'Peak-hour queue complained', twist: `Small ₹20 tea buyers got annoyed when "${sub}" checks delayed tiny payments.`, twistHit: { speed: -20, trust: -10 }, twistTag: 'Time', reactions: { stick: '“Too slow during rush — people switch apps.”', adjust: '“Smart! Trigger pause only for new/big unknown receivers.”', swap: '“Way smoother! Safety without annoying regular buys.”' } },
        { id: 'c3', label: '1-call freeze & receipt log', favored: 'Hit victims', ignored: 'Prevention first', tag: 'Trust', delta: { speed: +8, safety: +6, trust: +18, budget: -12 }, twistHeadline: 'Victims stayed silent 6 hrs', twist: `Embarrassment made "${sub}" victims wait too long before reporting.`, twistHit: { budget: -22, safety: -12 }, twistTag: 'Cost', reactions: { stick: '“Catching it 6 hours late rarely brings cash back.”', adjust: '“Good fix — pair instant low-shame reporting with pre-alerts.”', swap: '“Yes! Stopping the hit before money leaves is way stronger.”' } },
      ],
    };
  }
  if (isAny(/(ambulance|clinic|doctor|medicine|diagnos|vaccin|health|fall|elder|lonely)/)) {
    return {
      format: 'split',
      prompt: `Split 10 points to make "${sub}" safer and easier when every minute matters.`,
      needs: [
        { id: 'n1', role: 'Patients / Seniors', goal: 'Fast help without confusion', tag: 'Safety', twistHeadline: 'Silent emergency missed', twist: `A delayed warning during "${sub}" left a family scrambling after dark.`, twistHit: { safety: -26, speed: -10 }, reactions: { stick: '“Scary knowing minutes can slip by unnoticed.”', adjust: '“Better — simple early alerts protect vulnerable people.”', swap: '“Thank you! Safety in those first minutes changes everything.”' } },
        { id: 'n2', role: 'Family & Helpers', goal: 'Simple local voice, zero jargon', tag: 'Access', twistHeadline: 'App froze on weak 2G', twist: `English menus around "${sub}" locked out elders right when they needed help.`, twistHit: { trust: -22, safety: -10 }, reactions: { stick: '“Still unusable for grandparents without an English reader.”', adjust: '“Smart — add one-tap buttons and voice fallback.”', swap: '“Huge win! Everyone can actually use it solo.”' } },
        { id: 'n3', role: 'Care Budget', goal: 'No wasted trips or heavy fees', tag: 'Cost', twistHeadline: 'Wasted 18 km night trip', twist: `Families spent 3 days’ wages travelling for "${sub}" with zero stock info.`, twistHit: { budget: -24, trust: -10 }, reactions: { stick: '“Families can’t keep paying for blind emergency trips.”', adjust: '“Fair — live availability checks save cash and stress.”', swap: '“Yes! Honest stock info stops painful wasted trips.”' } },
      ],
    };
  }
  if (isAny(/(farm|crop|irrigat|soil|pest|mandi|grain|storage|stubble)/)) {
    return {
      format: 'check',
      prompt: `Drag to rank what helps farmers MOST with "${sub}". Put #1 at the top.`,
      items: [
        { id: 'f1', label: 'Simple voice/SMS cue ("act today")', hint: 'Skip dense charts', tag: 'Access', flipHeadline: 'Graphs got ignored', flip: `Growers skipped English graphs for "${sub}" — they needed one clear "do this today" cue.`, twistHit: { trust: -20, speed: -10 }, reactions: { stick: '“Charts look cool in slides, not in bright afternoon sun.”', adjust: '“Good — keep charts optional and voice first.”', swap: '“Yes! Simple cues actually get used in the field.”' } },
        { id: 'f2', label: 'Affordable & locally fixable kit', hint: 'No pricey imported sensors', tag: 'Cost', flipHeadline: 'Price killed adoption', flip: `A ₹4,000 unit for "${sub}" ate half a small farm’s margin — nobody bought round two.`, twistHit: { budget: -26, trust: -8 }, reactions: { stick: '“Great tech doesn’t help if farmers can’t afford it.”', adjust: '“Better — shared village nodes cut costs fast.”', swap: '“Smart! Affordable gear actually scales past the lab.”' } },
        { id: 'f3', label: 'Works offline in weak 2G', hint: 'Local memory + SMS', tag: 'Time', flipHeadline: 'Signal died by the canal', flip: `Zero signal blocked "${sub}" alerts for six hours right when timing mattered.`, twistHit: { speed: -22, safety: -12 }, reactions: { stick: '“Late cloud alerts cost a whole harvest window.”', adjust: '“Nice — local caching + SMS backup solves it.”', swap: '“100%! Offline-first beats fancy cloud every time.”' } },
      ],
    };
  }
  if (isAny(/(exam|lab|study|class|teacher|dropout|learn|regional|sleep|screen|stress|counsell|mental)/)) {
    return {
      format: 'check',
      prompt: `Drag to rank what helps students MOST with "${sub}". Commit to #1!`,
      items: [
        { id: 'f1', label: 'Feels safe, private & zero-jargon', hint: 'No shyness or fear of judging', tag: 'Access', flipHeadline: 'Students stayed silent', flip: `Over half of 1st-years stayed quiet on "${sub}" rather than look confused in front of 60 peers.`, twistHit: { trust: -24, safety: -8 }, reactions: { stick: '“Nobody opens up if it feels like an official inspection.”', adjust: '“Better — private mode + Hindi/local tone helps fast.”', swap: '“Yes! Feeling safe to try is half the battle.”' } },
        { id: 'f2', label: 'Quick active practice, not long videos', hint: '5-minute daily wins', tag: 'Time', flipHeadline: 'Passive links ignored', flip: `Students saved 40 links for "${sub}" and opened zero before internal exams.`, twistHit: { speed: -22, trust: -10 }, reactions: { stick: '“More PDFs won’t move anyone off the bed.”', adjust: '“Good — short hands-on challenges stick way better.”', swap: '“Awesome! Doing beats scrolling every time.”' } },
        { id: 'f3', label: 'Light on weak hostel Wi-Fi', hint: 'Runs on budget phones', tag: 'Cost', flipHeadline: 'Wi-Fi died before exams', flip: `Heavy apps for "${sub}" froze right during 10 PM hostel rush.`, twistHit: { budget: -18, speed: -20 }, reactions: { stick: '“Buffers nonstop on hostel Wi-Fi when needed most.”', adjust: '“Smart — offline-ready beats heavy HD streams.”', swap: '“100%! Fast & light works for the whole batch.”' } },
      ],
    };
  }
  if (isAny(/(women|night|panic|harass|toilet|safe route|fire|flood|cyclone|earth|blind)/)) {
    return {
      format: 'triage',
      prompt: `Late-hour warning! "${sub}" hits right outside the gate. Pick your move.`,
      choices: [
        { id: 'c1', label: 'One-tap phone SOS / alert app', favored: 'Connected riders', ignored: 'Panic delay & low battery', tag: 'Time', delta: { speed: +14, safety: -4, trust: +6, budget: +10 }, twistHeadline: 'Phone locked + 5% battery', twist: `In real stress around "${sub}", unlocking a phone took 15+ seconds too long.`, twistHit: { safety: -26, speed: -10 }, twistTag: 'Safety', reactions: { stick: '“Apps look easy at a desk, brutal when hands shake.”', adjust: '“Smart — pair with a physical pocket button or voice word.”', swap: '“Yes! Hardware beats 4 screen taps in real danger.”' } },
        { id: 'c2', label: 'Physical lights / loud sirens on site', favored: 'Everyone passing by', ignored: 'Who actually responds', tag: 'Safety', delta: { speed: +6, safety: +22, trust: +8, budget: -16 }, twistHeadline: 'Alarm rang — nobody came', twist: `Twice a buzzer fired for "${sub}" with zero responder log, killing confidence.`, twistHit: { trust: -24, safety: -10 }, twistTag: 'Trust', reactions: { stick: '“Loud noises don’t help if nobody shows up.”', adjust: '“Good — pair site alarms with instant guard alert logs.”', swap: '“Way stronger! Visible help turns warnings into safety.”' } },
        { id: 'c3', label: 'Crowd-reported safety map', favored: 'Frequent commuters', ignored: 'Empty late hours', tag: 'Trust', delta: { speed: +4, safety: +8, trust: +16, budget: +10 }, twistHeadline: 'Stale pins after 10 PM', twist: `Empty late roads left "${sub}" maps showing old green dots that weren’t safe.`, twistHit: { safety: -20, trust: -16 }, twistTag: 'Access', reactions: { stick: '“Outdated green pins give false confidence at night.”', adjust: '“Smart — mark pins stale automatically after 2 hours.”', swap: '“Yes! Fresh real signals beat stale crowd maps.”' } },
      ],
    };
  }
  if (isAny(/(solar|power|battery|energy|microgrid|biogas|heat|air|dust|smoke|aqi|tree|climate)/)) {
    return {
      format: 'check',
      prompt: `Drag to rank what matters MOST for "${sub}". Put #1 on top!`,
      items: [
        { id: 'f1', label: 'Survives monsoon, dust & power cuts', hint: 'Real outdoor toughness', tag: 'Safety', flipHeadline: 'Died in first summer storm', flip: `Unsealed units for "${sub}" overheated and shorted out in week two.`, twistHit: { safety: -24, budget: -14 }, reactions: { stick: '“Lab demos break fast in May heat and July rain.”', adjust: '“Good — add IP65 box + battery buffer early.”', swap: '“Yes! Built for weather means it actually lasts.”' } },
        { id: 'f2', label: 'Pays for itself fast in ₹', hint: 'Clear monthly savings', tag: 'Cost', flipHeadline: 'Payback took too long', flip: `Families skipped "${sub}" once upfront cost took 3 years to earn back.`, twistHit: { budget: -24, trust: -10 }, reactions: { stick: '“Green alone doesn’t sell — savings make it stick.”', adjust: '“Better — lower upfront cost with frugal parts.”', swap: '“Smart! Fast ₹ savings win immediate adoption.”' } },
        { id: 'f3', label: 'Easy to read live impact', hint: 'Simple color / ₹ meter', tag: 'Trust', flipHeadline: 'Zero visible proof', flip: `Users stopped checking "${sub}" once they couldn’t see daily numbers changing.`, twistHit: { trust: -20, speed: -8 }, reactions: { stick: '“Invisible savings get forgotten by week three.”', adjust: '“Nice — simple daily LED or WhatsApp recap keeps interest.”', swap: '“Yes! Seeing impact keeps everyone motivated.”' } },
      ],
    };
  }

  // Truly topic-neutral dynamic fallback that strictly mirrors `sub` & group (never Waste/Smart City bleed!)
  const formatByGroup = { Infrastructure: 'split', Sustainability: 'check', 'Health & Safety': 'triage', 'Tech & Education': 'check' };
  const format = formatByGroup[group] || 'split';

  if (format === 'split') {
    return {
      format: 'split',
      prompt: `Your team has 10 points to solve "${sub}". Split them across three real needs.`,
      needs: [
        { id: 'u1', role: 'People Facing It Daily', goal: `Less hassle from "${sub}"`, tag: 'Time', twistHeadline: 'Rushed fix left gaps', twist: `Speeding up "${sub}" pushed surprise trouble onto folks with zero backup.`, twistHit: { speed: -18, safety: -14 }, reactions: { stick: '“Still dealing with the same mess every morning.”', adjust: '“Fairer — covers both speed and backup now.”', swap: '“Thanks! Putting daily users first actually works.”' } },
        { id: 'u2', role: 'People Keeping It Running', goal: 'Simple, tough setup on campus', tag: 'Safety', twistHeadline: 'Setup broke mid-week', twist: `Fragile parts for "${sub}" failed under heat, rain, and heavy daily use.`, twistHit: { safety: -22, trust: -10 }, reactions: { stick: '“We keep patching it by hand every week.”', adjust: '“Nice — tougher housing keeps it alive longer.”', swap: '“Smart! Reliable gear beats flashy demos.”' } },
        { id: 'u3', role: 'People Paying / Checking', goal: 'Low upkeep & visible proof', tag: 'Cost', twistHeadline: 'Stopped after one month', twist: `Without low cost and clear status, "${sub}" lost funding quickly.`, twistHit: { budget: -24, trust: -10 }, reactions: { stick: '“Too pricey to keep running past exams.”', adjust: '“Balanced — frugal parts + clear tracking.”', swap: '“Yes! Affordable upkeep keeps it going.”' } },
      ],
    };
  }

  if (format === 'triage') {
    return {
      format: 'triage',
      prompt: `Peak hour hits — "${sub}" needs action right now. What’s your gut choice?`,
      choices: [
        { id: 'c1', label: 'Fast mobile alert / app', favored: 'Connected users', ignored: 'Weak-signal users', tag: 'Time', delta: { speed: +18, safety: -4, trust: +6, budget: +10 }, twistHeadline: 'Signal dropped at rush hour', twist: `Right when "${sub}" spiked, offline users missed every alert.`, twistHit: { trust: -18, safety: -18 }, twistTag: 'Access', reactions: { stick: '“Offline folks got completely left behind.”', adjust: '“Better — add SMS or buzzer backup.”', swap: '“Yes! Works even when data drops.”' } },
        { id: 'c2', label: 'Visible on-site gear & cues', favored: 'Everyone on site', ignored: 'Upkeep cost', tag: 'Safety', delta: { speed: +6, safety: +20, trust: +8, budget: -16 }, twistHeadline: 'Upkeep drained the budget', twist: `Hardware for "${sub}" helped tonight, then ran short on spare budget.`, twistHit: { budget: -24, speed: -8 }, twistTag: 'Cost', reactions: { stick: '“Great tonight, broke next month.”', adjust: '“Smart — swap pricey modules for frugal parts.”', swap: '“Way smarter for long-term campus use.”' } },
        { id: 'c3', label: 'Open proof & tracking log', favored: 'People checking fixes', ignored: 'Immediate protection', tag: 'Trust', delta: { speed: -8, safety: -6, trust: +20, budget: +8 }, twistHeadline: 'Neat log, zero fast action', twist: `Tracking "${sub}" looked spotless while people still waited right now.`, twistHit: { safety: -20, speed: -14 }, twistTag: 'Safety', reactions: { stick: '“Tracking doesn’t protect anyone right now.”', adjust: '“Good — combine live cues with proof logs.”', swap: '“Much better! Action first, logs alongside.”' } },
      ],
    };
  }

  return {
    format: 'check',
    prompt: `Drag to rank what matters MOST for "${sub}". Put #1 on top!`,
    items: [
      { id: 'f1', label: 'Works offline & easy to understand', hint: 'Zero jargon, day-one ready', tag: 'Access', flipHeadline: 'Locked out real users', flip: `Assuming good Wi-Fi & English left out key users facing "${sub}".`, twistHit: { trust: -22, safety: -10 }, reactions: { stick: '“Still confusing for first-time users.”', adjust: '“Nice — simple cues open it to everyone.”', swap: '“Yes! Accessible beats fancy every time.”' } },
      { id: 'f2', label: 'Low cost & easy to fix', hint: 'Survives past demo day', tag: 'Cost', flipHeadline: 'Too pricey to last', flip: `Upkeep costs for "${sub}" killed adoption right after the workshop.`, twistHit: { budget: -24, trust: -8 }, reactions: { stick: '“Won’t survive past semester review.”', adjust: '“Better — frugal parts keep it realistic.”', swap: '“Smart! Affordable builds actually ship.”' } },
      { id: 'f3', label: 'Fast early warning', hint: 'Acts before trouble hits', tag: 'Time', flipHeadline: 'Caught it too late', flip: `Slow updates meant "${sub}" still surprised people before they could act.`, twistHit: { speed: -22, safety: -12 }, reactions: { stick: '“Late alerts feel just like no alerts.”', adjust: '“Good call — quicker sensing fixes that gap.”', swap: '“100%! Early heads-up changes the outcome.”' } },
    ],
  };
}

export function buildEmpathySim(domain = '', sub = '', group = 'Infrastructure', isCustom = false) {
  const cleanDomain = (domain || 'Campus Challenge').trim();
  const cleanSub = (sub || cleanDomain).trim();
  const topicKey = makeTopicKey(cleanDomain, cleanSub, isCustom);

  if (!isCustom) {
    const exact = SUB_CONFIGS[`${cleanDomain}::${cleanSub}`];
    if (exact) {
      return { topicKey, domain: cleanDomain, sub: cleanSub, group, meta: FORMAT_META[exact.format], ...exact };
    }
  }

  const packed = inferKeywordPack(cleanDomain, cleanSub, group);
  return { topicKey, domain: cleanDomain, sub: cleanSub, group, meta: FORMAT_META[packed.format], ...packed };
}

// ---------- UNLOCKABLE "GROUND HACK" CARDS (carry from Step 3 → 4, 5, 6, 8 & 10!) ----------
const HACK_BY_KEYWORD = [
  [/dark|bus stop|pole/i, { title: 'Solar dusk-to-dawn backup', desc: 'Keep critical bus stop poles lit even when grid power drops.', fixHint: 'solar', partHint: 'sol' }],
  [/noon|timer|glare/i, { title: 'Auto light sensor + dimmer', desc: 'Cut daytime waste automatically with a ₹40 LDR trigger.', partHint: 'esp' }],
  [/copper|wire|cable|stolen/i, { title: 'Sealed conduit + tamper ping', desc: 'Protect cables inside locked pipe and flag sudden voltage drops.', fixHint: 'weather', partHint: 'box' }],
  [/glass|worker|cut|sharp/i, { title: 'Separate sharp-waste chute', desc: 'Color-coded drop slot keeps broken glass out of mixed bags.', partHint: 'box' }],
  [/mixed|sort/i, { title: 'Split pickup buzz + color lid', desc: 'Simple visual lid cue + separate slot keeps dry and wet apart.', partHint: 'gsm' }],
  [/diesel|fuel|empty lane/i, { title: 'Full-bin ping before dispatch', desc: 'Send vans only when fill level crosses 75% to cut wasted trips.', partHint: 'us' }],
  [/plastic|jam|clog|sensor/i, { title: 'Mesh filter cap + painted ruler', desc: 'Block plastic wrappers from sensors and show clear water height.', fixHint: 'weather', partHint: 'box' }],
  [/flood|6 hrs|pump/i, { title: 'Auto gate alert + top-3 triage', desc: 'Flag deepest spots first so limited pumps clear busiest lanes.', partHint: 'gsm' }],
  [/ok|pop-up|jargon|english|app froze|silent|voice|sms/i, { title: '3-sec local voice / SMS cue', desc: 'Skip English screens with spoken Hindi/regional alerts or SMS.', fixHint: 'voice', partHint: 'gsm' }],
  [/signal|offline|2g|tower|wi-fi|wifi|battery|locked/i, { title: 'Offline cache + pocket button', desc: 'Store events locally and trigger fast SMS even on weak signal.', fixHint: 'offline', partHint: 'bat' }],
  [/rain|mud|monsoon|storm|overheat/i, { title: 'IP65 sealed shell + backup cell', desc: 'Keep boards dry, dust-free, and running through sudden outages.', fixHint: 'weather', partHint: 'box' }],
  [/cost|price|rent|bill|budget|diesel|trip|payback/i, { title: 'Shared ESP32 frugal node', desc: 'Replace pricey boards with one ₹500 shared unit to slash costs.', partHint: 'esp' }],
  [/ramp|walker|trapped|cycle|parking|queue|counter/i, { title: 'Staggered lane + clear ground cue', desc: 'Physical yellow-zone/LED signal keeps crowds flowing fairly.', partHint: 'us' }],
  [/pin|stale|photo|patch|delay|repair/i, { title: 'Auto-dated status log + ping', desc: 'Expire old reports automatically and confirm fixes with timestamps.', partHint: 'cam' }],
];

const HACK_BY_TAG = {
  Safety: { title: 'Instant buzzer + SMS warning', desc: 'Warn people physically on site before danger escalates.', fixHint: 'weather', partHint: 'gsm' },
  Trust: { title: 'Timestamped proof & live log', desc: 'Show visible status updates so people trust the system works.', partHint: 'cam' },
  Access: { title: 'Local voice & zero-app mode', desc: 'Work cleanly without English menus or heavy smartphone apps.', fixHint: 'voice', partHint: 'gsm' },
  Cost: { title: 'Low-cost shared ESP32 node', desc: 'Cut prototype cost under ₹1,500 so everyday users adopt it.', partHint: 'esp' },
  Time: { title: 'Offline auto-trigger alert', desc: 'Detect fast and cache locally so busy hours never stall.', fixHint: 'offline', partHint: 'us' },
};

export function groundHackFor(twistHeadline = '', twistText = '', blindTag = 'Safety') {
  const hay = `${twistHeadline} ${twistText}`;
  const hit = HACK_BY_KEYWORD.find(([re]) => re.test(hay));
  if (hit) return { ...hit[1], tag: blindTag };
  return { ...(HACK_BY_TAG[blindTag] || HACK_BY_TAG.Safety), tag: blindTag };
}

export function isTwistCovered(prof, parts = [], fixes = [], allMap = {}) {
  if (!prof?.completed) return false;
  const hack = prof.groundHack || groundHackFor(prof.twistHeadline, prof.twistText, prof.blindTag);
  const partSet = new Set(Array.isArray(parts) ? parts : []);
  const fixSet = new Set(Array.isArray(fixes) ? fixes : []);
  if (hack.fixHint && fixSet.has(hack.fixHint)) return true;
  if (hack.partHint && partSet.has(hack.partHint)) return true;
  // Also credit matching custom or preset parts by tag role
  const tag = prof.blindTag || hack.tag;
  const list = Array.from(partSet).map((id) => allMap[id]).filter(Boolean);
  if (tag === 'Safety') return fixSet.has('weather') || list.some((p) => ['box', 'gsm', 'gas', 'us'].includes(p.id) || p.role === 'Actuator');
  if (tag === 'Access') return fixSet.has('voice') || fixSet.has('offline') || partSet.has('gsm');
  if (tag === 'Cost') return list.length > 0 && list.reduce((a, p) => a + (Number(p.cost) || 0), 0) <= 2500;
  if (tag === 'Trust') return partSet.has('cam') || partSet.has('cloud') || partSet.has('gps');
  if (tag === 'Time') return fixSet.has('offline') || list.some((p) => p.role === 'Sensor');
  return false;
}
