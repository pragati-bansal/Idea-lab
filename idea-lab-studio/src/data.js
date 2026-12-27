export const GROUPS=['Infrastructure','Sustainability','Health & Safety','Tech & Education'];
export const GROUP_IMG={'Infrastructure':'/images/cat-infrastructure.jpg','Sustainability':'/images/cat-sustainability.jpg','Health & Safety':'/images/cat-health.jpg','Tech & Education':'/images/cat-tech.jpg'};
export const STEPS=['Problem','Sub-problem','Empathy','Solution','Plan','Materials','Canvas','Stress test','Improve','Pitch'];
export const DOMAINS=`Smart City|Infrastructure|Make crowded cities liveable and efficient|Building2|Waste Management,Traffic Congestion,Affordable Housing,Street Lighting,Drainage & Flooding,Parking
Urban Mobility|Infrastructure|Move people faster, cheaper and safer|Bus|Last-Mile Connectivity,Bus Crowding,Cycle Safety,Auto Fare Disputes,Footpath Encroachment
Disaster Management|Infrastructure|Warn early and respond faster when disaster hits|LifeBuoy|Flood Early Warning,Earthquake Preparedness,Fire Evacuation,Relief Coordination,Cyclone Shelter Access
Smart Villages|Infrastructure|Bring reliable basics to village life|Trees|Village Road Upkeep,Panchayat Records,Common Water Taps,Village Street Lighting,Local Market Access
Transport & Logistics|Infrastructure|Cut delays and losses in moving goods|Truck|Cold Chain Spoilage,Truck Tracking,Last-Mile Delivery,Warehouse Stockouts,Loading Delays
Smart Buildings|Infrastructure|Make hostels and campuses use less and last longer|Building|Energy Wastage,Water Tank Overflow,Lift Breakdowns,Hostel Room Allocation,Fire Alarms
AgriTech|Sustainability|Raise farm incomes and reduce crop losses|Sprout|Irrigation Scheduling,Crop Disease Detection,Mandi Price Visibility,Post-Harvest Storage,Pest Control
Clean Water|Sustainability|Safe drinking water for every household|Droplets|Water Quality Testing,Tank Leakage,Groundwater Depletion,Water Tanker Supply,Handwash Access
Renewable Energy|Sustainability|Make clean power affordable and dependable|Sun|Rooftop Solar Adoption,Solar Pump Monitoring,Microgrid Billing,Battery Waste,Biogas Usage
Waste Management|Sustainability|Turn waste from a problem into a resource|Recycle|Door-to-Door Segregation,Overflowing Bins,E-Waste Collection,Plastic Recycling,Canteen Food Waste
Climate Action|Sustainability|Track and reduce local climate impact|CloudSun|Urban Heat,Carbon Footprint Tracking,Tree Survival,Heatwave Alerts,Stubble Burning
Clean Air|Sustainability|Make the air people breathe measurable and safer|Wind|Construction Dust,Vehicle Emissions,Indoor Cooking Smoke,Hyperlocal AQI,Crop Residue Smoke
Food Security|Sustainability|Reduce hunger and food wastage|Wheat|Ration Shop Leakage,Surplus Food Sharing,Mid-Day Meal Quality,Food Adulteration,Grain Storage Losses
Rural Healthcare|Health & Safety|Bring timely care to far-off villages|HeartPulse|Ambulance Delays,Medicine Stock-Outs,Remote Diagnosis,Vaccination Tracking,Health Worker Records
Women's Safety|Health & Safety|Help women feel and be safe everywhere|ShieldAlert|Night Commute Safety,Campus Harassment,Panic Alerts,Unsafe Public Toilets,Safe Route Discovery
Cyber Safety|Health & Safety|Protect first-time internet users from fraud|Lock|UPI Fraud,Fake Job Offers,Cyberbullying,Weak Passwords,Deepfake Scams
Road Safety|Health & Safety|Prevent accidents before they happen|TrafficCone|Helmet Compliance,Drowsy Driving,Potholes,Blind Turns,Overspeeding Near Schools
Elderly Care|Health & Safety|Let senior citizens live independently and safely|HeartHandshake|Fall Detection,Medicine Reminders,Loneliness,Emergency Contact,Pension Access
Mental Wellness|Health & Safety|Make support easy to ask for|Brain|Exam Stress,Hostel Loneliness,Sleep Habits,Screen Addiction,Counsellor Access
EdTech|Tech & Education|Make learning clear, local and low-cost|GraduationCap|Learning in Regional Languages,Lab Access,Dropout Tracking,Teacher Shortage,Exam Preparation
Digital Inclusion|Tech & Education|Connect people left behind by technology|Wifi|Poor Connectivity,Low Digital Literacy,Government Scheme Awareness,Smartphone Sharing,Form Filling Help
Skill & Employment|Tech & Education|Link skills to real local jobs|Briefcase|Skill-Job Mismatch,Apprenticeship Discovery,Gig Worker Safety,Resume Help,Local Job Alerts
Smart Manufacturing|Tech & Education|Help small factories waste less and produce more|Factory|Machine Downtime,Quality Defects,Worker Safety,Energy Use,Inventory Tracking
Accessibility|Tech & Education|Design for people with disabilities first|Accessibility|Wheelchair Access,Visual Impairment Navigation,Hearing Support,Accessible Exams,Assistive Devices Cost
Heritage & Tourism|Tech & Education|Protect heritage and help local guides earn|Landmark|Monument Upkeep,Local Guide Income,Crowd Management,Tourist Safety,Cultural Storytelling`.split('\n').map(r=>{const[name,group,desc,icon,subs]=r.split('|');return{name,group,desc,icon,subs:subs.split(',')}});
export const CATS=['Hardware & Sensors','Microcontrollers & Power','Software & Cloud','Physical & Enclosure'];
export const PARTS=`us|Ultrasonic sensor|0|80|1|Measures distance and fill levels
soil|Soil moisture sensor|0|120|1|Reads moisture or wetness
cam|ESP32-CAM module|0|750|2|Captures images for vision
gps|GPS module|0|450|2|Tracks location in real time
gas|Air quality sensor|0|180|1|Detects gases and dust
gsm|GSM SMS module|0|450|2|Sends alerts without internet
uno|Arduino Uno|1|550|1|Simple, reliable controller
esp|ESP32 board|1|500|1|Controller with Wi-Fi and Bluetooth
rpi|Raspberry Pi 4|1|5500|3|Runs AI models on the device
sol|Solar panel and charger|1|900|2|Free power source
bat|Li-ion battery pack|1|450|1|Keeps it running in power cuts
app|Mobile app|2|0|2|Citizen-facing app
cloud|Cloud dashboard|2|400|2|Live data for authorities
ai|AI vision model|2|600|3|Spots patterns in images
box|IP65 enclosure|3|350|1|Sealed against rain and dust
mount|3D-printed mount|3|250|1|Holds sensors in place
pole|Pole or wall bracket|3|300|1|Fixed outdoor mounting`.split('\n').map(r=>{const[id,name,cat,cost,cx,desc]=r.split('|');return{id,name,cat:+cat,cost:+cost,cx:+cx,desc}});
export const PM=Object.fromEntries(PARTS.map(p=>[p.id,p]));
export const CHIPS=['IoT Sensors','Mobile App','Solar Power','AI Computer Vision','Community Incentives','Automation'];
export const FIXES=[
{id:'offline',name:'Add offline caching',cost:150,test:0,desc:'Stores readings on the device and syncs when signal returns.'},
{id:'solar',name:'Add solar backup battery',cost:1350,test:1,desc:'A small panel and battery keep it alive through long power cuts.'},
{id:'weather',name:'Add weatherproof enclosure',cost:350,test:2,desc:'A sealed IP65 housing protects electronics from rain and dust.'},
{id:'voice',name:'Add voice and regional language UI',cost:200,test:3,desc:'Spoken prompts in Hindi and local languages for first-time users.'}];
export const FM=Object.fromEntries(FIXES.map(f=>[f.id,f]));
export const TESTS=[['No internet or weak signal','WifiOff'],['Six-hour power cut','ZapOff'],['Heavy rain and dust','CloudRain'],['Low digital literacy','Languages']];
export const PAIN={Time:'Hours lost every week to a problem nobody can predict',Safety:'Real risk to personal safety with no early warning',Trust:'No visible accountability, so people stop reporting problems',Cost:'A hidden recurring cost that hits low-income households hardest',Access:'Existing tools leave out people with low digital literacy'};
export const DESIGN_REQS={
Time:{
need:'Needs instant, real-time detection without waiting',
why:'Why this matters for your build: automated readings and fast alerts save hours instead of forcing users to keep checking manually.',
short:'Fast alerts',
examples:['Auto-ping on WhatsApp/SMS the moment a threshold crosses instead of manual daily checks.','Simple countdown/LED indicator so users know exact wait time immediately.'],
partIds:['us','soil','esp','cloud','app','gsm','ai'],
partKeywords:['distance','moisture','live','alert','real time','detect','auto','fast','sms','timer','speed','track','scan','instant'],
ideaKeywords:['real-time','realtime','instant','auto','automatic','alert','early','minute','fast','quick','delay','schedule','track','notify','sms','live','timer','predict','no wait','wait'],
chips:['IoT Sensors','Automation'],
fixIds:['offline'],
},
Safety:{
need:'Needs instant alert before danger',
why:'Why this matters for your build: passive logs do not prevent harm — your prototype must warn or protect users before a crisis hits.',
short:'Early warning',
examples:['Buzzer + SMS alert instead of only a silent phone notification.','Red flashing beacon or auto shut-off before danger reaches the user.'],
partIds:['us','gas','cam','gps','gsm','box'],
partKeywords:['alert','warn','danger','gas','smoke','safety','alarm','buzzer','siren','location','gps','sms','sealed','rain','protect','panic','sos','fire','flood','heat','helmet'],
ideaKeywords:['alert','warn','warning','alarm','buzzer','siren','sms','emergency','panic','safe','safety','danger','prevent','detect','before','guard','sos','location','gps','protect','hazard','early','monitor','sealed'],
chips:['IoT Sensors','AI Computer Vision'],
fixIds:['weather'],
},
Trust:{
need:'Needs visible proof and live accountability',
why:'Why this matters for your build: people stop reporting when complaints vanish silently — include logs, timestamps, photos, or public status.',
short:'Proof & logs',
examples:['Timestamped photo/status log that stays visible until the issue is actually fixed.','Ticket ID + live completion meter shared with residents or faculty.'],
partIds:['cam','cloud','gps','app','ai'],
partKeywords:['image','photo','camera','live','dashboard','location','gps','log','record','proof','track','verify','status','report','data','history','audit'],
ideaKeywords:['log','proof','photo','image','camera','track','dashboard','status','verify','verified','transparent','accountab','record','receipt','confirm','timestamp','history','report','public','visible','live','evidence','update'],
chips:['AI Computer Vision','Community Incentives'],
fixIds:[],
},
Cost:{
need:'Needs a low-cost build (₹500 or less per core part)',
why:'Why this matters for your build: if your solution costs more than the loss it prevents, households and campuses stop using it quickly.',
short:'Budget-friendly',
examples:['Use an ESP32 (₹500) + shared community node instead of a ₹5,500 Raspberry Pi per home.','Zero recurring SIM/cloud fee by running local solar power + periodic batch sync.'],
partIds:[],
maxCost:500,
partKeywords:['free','low cost','low-cost','cheap','afford','solar','budget','reuse','recycle'],
ideaKeywords:['cheap','low-cost','low cost','afford','frugal','budget','free','₹','rs ','rupee','under ','solar','no subscription','save money','reuse','recycl','open source','shared','rent','community','zero cost'],
chips:['Solar Power','Community Incentives'],
fixIds:['solar'],
},
Access:{
need:'Needs zero-jargon, local-language or no-app access',
why:'Why this matters for your build: English-only smartphone apps silently lock out elders, first-time users, and low-signal areas.',
short:'Easy access',
examples:['Single push-button + spoken Hindi/regional audio instead of English OTP login screens.','Missed-call / SMS alert flow so basic keypad phones work with zero internet.'],
partIds:['gsm','uno','esp'],
partKeywords:['without internet','sms','voice','audio','speaker','buzzer','led','button','hindi','regional','local','offline','simple','access','keypad','display','missed call','ivr'],
ideaKeywords:['voice','audio','speak','spoken','hindi','regional','local language','sms','button','buzzer','led','offline','no app','without app','without internet','icon','simple','elder','grandparent','illiterate','whatsapp','missed call','ivr','toll-free','picture','visual','one-tap','call'],
chips:['Community Incentives','IoT Sensors'],
fixIds:['voice','offline'],
},
};
export function empathyReqs(picks=[],priorityTag=null){
if(!Array.isArray(picks)||!picks.length)return[];
const counts={};
const order=[];
picks.forEach(tag=>{
if(!DESIGN_REQS[tag])return;
if(!counts[tag])order.push(tag);
counts[tag]=(counts[tag]||0)+1;
});
const ranked=order.sort((a,b)=>counts[b]-counts[a]);
const hasChosen=priorityTag&&ranked.includes(priorityTag);
return ranked.map((tag,idx)=>({tag,count:counts[tag],isCore:hasChosen?tag===priorityTag:idx===0,...DESIGN_REQS[tag]}));
}
export function buildUserPersona(domain='',sub='',group='Infrastructure',picks=[],priorityTag=null,chaosId=null){
const reqs=empathyReqs(picks,priorityTag);
const primary=reqs.find(r=>r.isCore)||reqs[0];
const domainLabel=domain||'local';
const roleByGroup={
Infrastructure:`${domainLabel} commuters, campus students & frontline staff`,
Sustainability:`Households, hostel residents & ${domainLabel.toLowerCase()} workers`,
'Health & Safety':`Citizens, elders & late-hour travellers facing ${sub||'this risk'}`,
'Tech & Education':`Students & first-time digital users dealing with ${sub||'this gap'}`,
};
const constraintMap={
Time:'Strict time windows — cannot wait for slow manual follow-ups',
Safety:'High-risk moments where delayed warnings cause real harm',
Trust:'Past complaints went unanswered, creating low trust in portals',
Cost:'Tight ₹ budget — recurring fees kill adoption after week two',
Access:'Low digital literacy, non-English preference, or weak signal',
};
const chaosConstraint={
budget30:'Emergency ₹3,500 budget cap (live twist)',
offline:'No stable internet / tower outage (live twist)',
monsoon:'Heavy rain & dust exposure (live twist)',
powerout:'6-hour grid power cuts (live twist)',
noenglish:'Zero-English user mandate (live twist)',
};
const successMap={
Time:`Cutting wasted waiting time on "${sub||'this issue'}" with fast, automated updates.`,
Safety:`Warning users early enough to prevent harm during "${sub||'this issue'}".`,
Trust:`Giving users visible proof that "${sub||'this issue'}" actually gets resolved.`,
Cost:`Delivering real value on "${sub||'this issue'}" without extra recurring ₹ costs.`,
Access:`Making "${sub||'this issue'}" usable on day one with zero jargon or English menus.`,
};
return{
role:roleByGroup[group]||`${domainLabel} users affected by ${sub||'this issue'}`,
constraint:(chaosId&&chaosConstraint[chaosId])||(primary&&constraintMap[primary.tag])||'Unreliable connectivity and tight ground-level resources',
success:(primary&&successMap[primary.tag])||`Solving "${sub||'this issue'}" reliably in everyday Indian conditions.`,
primaryTag:primary?.tag||null,
};
}
export function generateHmw(domain='',sub='',picks=[],priorityTag=null,chaosId=null){
const reqs=empathyReqs(picks,priorityTag);
const primary=reqs.find(r=>r.isCore)||reqs[0];
const topic=sub||domain||'this problem';
const phraseMap={
Time:'instant, no-wait updates',
Safety:'early safety alerts',
Trust:'visible proof',
Cost:'low-cost relief',
Access:'zero-jargon access',
};
const extras=reqs.filter(r=>r.tag!==primary?.tag).slice(0,2).map(r=>phraseMap[r.tag]).filter(Boolean);
const coreText=primary?phraseMap[primary.tag]:'reliable, practical help';
const combined=extras.length?`${coreText} with ${extras.join(' & ')}`:coreText;
const tailMap={
offline:' — even without stable internet',
powerout:' — even during a 6-hour power cut',
monsoon:' — even in heavy monsoon rain',
budget30:' — under a ₹3,500 budget',
noenglish:' — without requiring English',
};
const defaultTail=reqs.some(r=>r.tag==='Access')?' — even without stable internet or English menus':' — in real Indian field conditions';
const tail=(chaosId&&tailMap[chaosId])||defaultTail;
return `How might we give people facing "${topic}" ${combined}${tail}?`;
}
export function matchPartToReqs(part,picks=[]){
if(!part||!Array.isArray(picks)||!picks.length)return[];
const reqs=empathyReqs(picks);
const text=`${part.name||''} ${part.desc||''} ${part.io||''} ${part.role||''}`.toLowerCase();
return reqs.filter(req=>{
if(typeof req.maxCost==='number')return Number(part.cost||0)<=req.maxCost;
if(req.partIds?.includes(part.id))return true;
return (req.partKeywords||[]).some(kw=>text.includes(kw));
});
}
export function checkIdeaEmpathy(idea='',chips=[],picks=[],priorityTag=null){
const reqs=empathyReqs(picks,priorityTag);
if(!reqs.length)return{reqs:[],missing:[]};
const text=String(idea||'').toLowerCase();
const chipSet=new Set(Array.isArray(chips)?chips:[]);
const missing=reqs.filter(req=>{
const kwHit=(req.ideaKeywords||[]).some(kw=>text.includes(kw));
const chipHit=(req.chips||[]).some(c=>chipSet.has(c));
return !kwHit&&!chipHit;
});
return{reqs,missing};
}
export function evaluateEmpathyAlignment(s,allMap=PM){
const reqs=empathyReqs(s?.picks||[],s?.priorityTag||null);
if(!reqs.length)return{hasEmpathy:false,primaryPain:s?.pain||'',items:[],solvedCount:0,partialCount:0,totalCount:0,scorePct:0};
const ideaText=String(s?.idea||'').toLowerCase();
const chipSet=new Set(Array.isArray(s?.chips)?s.chips:[]);
const selectedParts=(s?.parts||[]).map(id=>allMap[id]).filter(Boolean);
const fixSet=new Set(Array.isArray(s?.fixes)?s.fixes:[]);
const items=reqs.map(req=>{
const ideaKw=(req.ideaKeywords||[]).find(kw=>ideaText.includes(kw));
const ideaChip=(req.chips||[]).find(c=>chipSet.has(c));
const ideaHit=Boolean(ideaKw||ideaChip);
const buildHits=selectedParts.filter(p=>matchPartToReqs(p,[req.tag]).length>0).map(p=>p.name);
const fixHit=(req.fixIds||[]).find(fid=>fixSet.has(fid));
const buildOk=buildHits.length>0||Boolean(fixHit);
let status='missed';
if(buildOk&&ideaHit)status='solved';
else if(buildOk||ideaHit)status='partial';
let reason='';
if(status==='solved'){
const proof=buildHits.slice(0,2).join(', ')||(fixHit?FM[fixHit]?.name:'');
reason=`Addressed in your pitch and backed by ${proof}${fixHit&&buildHits.length?` + ${FM[fixHit]?.name}`:''}.`;
}else if(buildOk){
const proof=buildHits.slice(0,2).join(', ')||(fixHit?FM[fixHit]?.name:'');
reason=`Supported by ${proof}, but make this clearer in your Step 4 pitch.`;
}else if(ideaHit){
reason=`Mentioned in your pitch, but no Step 6 component or Step 9 fix actually delivers it yet.`;
}else{
reason=`Not covered yet — add matching components or adjust your pitch to solve this pain.`;
}
return{...req,ideaHit,buildHits,fixHit:fixHit?FM[fixHit]?.name:null,status,reason};
});
const solvedCount=items.filter(x=>x.status==='solved').length;
const partialCount=items.filter(x=>x.status==='partial').length;
const totalCount=items.length;
const scorePct=Math.round(((solvedCount+partialCount*0.5)/totalCount)*100);
return{hasEmpathy:true,primaryPain:s?.pain||'',items,solvedCount,partialCount,totalCount,scorePct};
}
export const SCENES=(sub,group='Infrastructure')=>{
const ctx={
Infrastructure:[`It's 8:30 AM and monsoon rain just flooded the road. "${sub}" hits right outside your college gate. What snaps first?`,`You file a complaint about "${sub}" on a portal and even attach a photo. Seven days later, what do you actually see?`,`Tomorrow your parents visit campus and run straight into "${sub}". What worries you most?`],
Sustainability:[`It's peak May heat (43°C) and "${sub}" spikes across your hostel and neighbourhood. What hits hardest?`,`A campus club ran a drive for "${sub}" last semester. Three months later, what actually happened?`,`A local shopkeeper or farmer loses money every week because of "${sub}". What breaks their patience first?`],
'Health & Safety':[`It's 10:45 PM near the bus stand and "${sub}" happens with zero warning. What flashes in your head first?`,`Someone tries to get help for "${sub}" using an existing service. Where does it stall?`,`Your grandparent has to handle "${sub}" completely alone tomorrow. What scares you most?`],
'Tech & Education':[`One day before internal exams, "${sub}" slows your whole hostel wing down. What hurts first?`,`Your college rolled out a fancy portal to solve "${sub}". Why did half the class stop opening it?`,`A first-time smartphone user from a nearby village faces "${sub}". What locks them out?`]
}[group]||[`It's 8:30 AM and it is pouring. "${sub}" hits on your way to college. What snaps first?`,`You report "${sub}" to the authorities. A week later, what do you find?`,`Tomorrow your grandparent faces "${sub}" alone. What worries you most?`];
return[
{q:ctx[0],o:[['I will be late again and lose attendance','Time','Classic campus panic — unpredictable delays quietly drain hours every week.'],['This genuinely feels unsafe right now','Safety','Sharp instinct. Most systems ignore human safety until something goes wrong.'],['Nobody is coming to fix this anyway','Trust','Brutal truth: once people expect silence, they stop speaking up.']]},
{q:ctx[1],o:[['Ticket closed, zero change on the ground','Trust','The #1 killer of Indian civic tech: fake closure with zero accountability.'],['I paid extra out of pocket as a workaround','Cost','Hidden jugaad tax! People silently bleed cash because the system fails.'],['Same spot, same mess, every single week','Time','Recurring friction eats morale faster than one big outage ever does.']]},
{q:ctx[2],o:[['They could get hurt with no backup','Safety','Design for the worst night, not the cleanest lab demo.'],['They cannot read English menus or OTP screens','Access','Huge blind spot! Over half of student apps silently exclude non-English users.'],['It keeps draining the family budget','Cost','If it costs more than the pain it saves, nobody adopts it after week two.']]}]
};
export const MSG=[n=>`${n} senses the environment and sends a reading`,n=>`${n} processes the signal and decides what to do`,n=>`${n} updates the user and logs the event`,n=>`${n} keeps the hardware protected and in place`];
export const CHAOS_MODES=[
{id:'budget30',name:'Budget Cut 30%',short:'Budget −30%',icon:'Scissors',desc:'Sponsor pulled funding! Keep your total prototype cost at or under ₹3,500.'},
{id:'offline',name:'Internet Blackout',short:'No Internet',icon:'WifiOff',desc:'Tower down for 48 hrs. Your build must work offline (caching, SMS, or standalone).'},
{id:'monsoon',name:'Monsoon Flood Alert',short:'Heavy Rain',icon:'CloudRain',desc:'Cloudburst warning! Electronics must be sealed (IP65 enclosure or weatherproof fix).'},
{id:'powerout',name:'Grid Power Cut',short:'Power Down',icon:'ZapOff',desc:'6-hour feeder shutdown. You need battery + solar backup to stay alive.'},
{id:'noenglish',name:'Zero-English Mandate',short:'Local Language',icon:'Languages',desc:'First-time users refuse English screens. Add voice & regional language UI.'}];
export const CM=Object.fromEntries(CHAOS_MODES.map(c=>[c.id,c]));
export function evalTests(parts,fixes,chaos=null,allMap=PM){
const h=i=>parts.includes(i),f=i=>fixes.includes(i);
const list=parts.map(id=>allMap[id]).filter(Boolean);
const hasRole=r=>list.some(p=>p.role===r);
const online=h('esp')||h('cloud')||h('app')||h('rpi')||list.some(p=>p.cat===2&&(p.role==='Service'||p.role==='Interface'));
const r=[];
r.push(f('offline')?['pass','Local caching keeps it running and syncs when signal returns.']:!online?['pass','Runs standalone, so it does not need a network.']:chaos==='offline'?['fail','CHAOS TWIST: Internet is completely dead — cloud/app features crash and readings vanish.']:h('gsm')?['warn','SMS alerts still go out, but the app and dashboard go stale.']:['fail','Cloud and app features stop with no signal, and readings are lost.']);
const pw=(h('sol')?1:0)+(h('bat')?1:0)+(f('solar')?2:0)+(hasRole('Source')&&!h('sol')&&!h('bat')?1:0);
r.push(pw>=2?['pass','Battery plus solar carries it through a six-hour outage.']:chaos==='powerout'?['fail','CHAOS TWIST: Grid is down for 6 hrs — single or zero backup dies mid-shift.']:pw===1?['warn','A single backup lasts a few hours and may die mid-outage.']:['fail','A power cut takes the whole system dark.']);
r.push(f('weather')||h('box')||list.some(p=>p.custom&&p.role==='Enclosure')?['pass','Sealed housing keeps water and dust out.']:chaos==='monsoon'?['fail','CHAOS TWIST: Cloudburst! Unsealed hardware shorts out within minutes.']:h('mount')||h('pole')?['warn','The mount holds, but exposed electronics degrade in monsoon dust.']:['fail','Bare electronics short in rain and clog with dust.']);
r.push(f('voice')?['pass','Spoken local-language prompts make it usable for everyone.']:chaos==='noenglish'?['fail','CHAOS TWIST: Users reject English screens — add voice & regional language UI now.']:(h('app')||h('cloud'))?['fail','English-first screens lose users who struggle to read or type.']:['warn','No user guidance, so a lone LED or buzzer can be missed.']);
return r}
export function checkChaos(s,chaosId=s.chaos,allMap=PM){
if(!chaosId)return{active:false,ok:true,msg:''};
const cost=calcMetrics(s,allMap).cost,tests=evalTests(s.parts,s.fixes,chaosId,allMap);
if(chaosId==='budget30')return{active:true,ok:cost<=3500,msg:cost<=3500?`Under the ₹3,500 emergency cap (₹${cost.toLocaleString('en-IN')}).`:`Over budget by ₹${(cost-3500).toLocaleString('en-IN')} — drop pricey parts like Raspberry Pi or AI Vision.`};
const map={offline:0,powerout:1,monsoon:2,noenglish:3};
const idx=map[chaosId];
const pass=tests[idx][0]==='pass';
return{active:true,ok:pass,msg:pass?`Adapted! ${tests[idx][1]}`:tests[idx][1]};
}
export function diagnoseCanvas(parts,fixes,allMap=PM){
const f=i=>fixes.includes(i);
const list=parts.map(id=>allMap[id]).filter(Boolean);
const hasRole=r=>list.some(p=>p.role===r);
const issues=[];
const hasSensor=list.some(p=>p.cat===0||p.role==='Sensor');
const hasBrain=list.some(p=>p.id==='uno'||p.id==='esp'||p.id==='rpi'||p.role==='Processor');
const hasPower=list.some(p=>p.id==='sol'||p.id==='bat'||p.role==='Source')||f('solar');
const hasHousing=list.some(p=>p.id==='box'||p.id==='mount'||p.id==='pole'||p.role==='Enclosure')||f('weather');
if(!hasSensor)issues.push({id:'sensor',cat:0,label:'Missing sensor input',msg:'No sensor picked yet — your system cannot observe the real world.'});
if(!hasBrain)issues.push({id:'brain',cat:1,label:'Missing controller',msg:'No Arduino, ESP32, or Raspberry Pi to process signals.'});
if(!hasPower)issues.push({id:'power',cat:1,label:'No backup power',msg:'No battery or solar module — a single power cut kills the build.'});
if(!hasHousing)issues.push({id:'housing',cat:3,label:'Exposed hardware',msg:'No enclosure or mount — rain, dust, and tampering will destroy it.'});
return issues;
}
export const resilience=(s,allMap=PM)=>evalTests(s.parts,s.fixes,s.chaos,allMap).reduce((a,[k])=>a+(k==='pass'?1:k==='warn'?.5:0),0)/4;
export function metrics(s,allMap=PM){return calcMetrics(s,allMap);}
const cl=v=>Math.max(5,Math.min(98,Math.round(v)));
export function scoresOf(s,allMap=PM){const{cost,cx}=calcMetrics(s,allMap),res=resilience(s,allMap),cap=s.chaos==='budget30'?3500:5000;
const chaosPenalty=s.chaos&&!checkChaos(s,s.chaos,allMap).ok?12:0;
const customBonus=Math.min((s.customParts||[]).filter(p=>(s.parts||[]).includes(p.id)).length*4,12);
return{innovation:cl(40+s.chips.length*6+(s.mentor?10:0)+Math.min(s.idea.length/8,15)+(s.custom?8:0)+customBonus),feasibility:cl(95-cx*3.5),fit:cl(30+res*70-chaosPenalty),cost:cl(100-cost/(cap/55)),res:Math.round(res*100)}}
export function verdictOf(sc,chaosCheck=null){const a=(sc.innovation+sc.feasibility+sc.fit+sc.cost)/4;
if(chaosCheck?.active&&!chaosCheck.ok)return['Adapt to Chaos First','it currently fails the live faculty constraint and needs one more quick pivot','#F59E0B'];
return a>=75&&sc.res>=75?['Worth Implementing Now','it is ready to be built and tested on campus','#10B981']:a>=60?['High Potential Pilot','it deserves a small supervised pilot while the weak spots are closed','#F59E0B']:['Needs Iteration','it needs another round of improvements before anyone builds it','#EF4444']}
export function nextActions(s,sc,allMap=PM){
const list=[],tests=evalTests(s.parts,s.fixes,s.chaos,allMap);
if(tests[0][0]!=='pass')list.push('Test offline storage or SMS fallback in a low-signal corridor on campus.');
if(tests[1][0]!=='pass')list.push('Size a Li-ion battery pack for at least 6 hours of backup runtime.');
if(tests[2][0]!=='pass')list.push('Put a prototype sensor inside a sealed IP65 box for a 48-hour water-spray check.');
if(tests[3][0]!=='pass')list.push('Interview 5 real users who prefer Hindi/regional languages before freezing the UI.');
if(sc.cost<55)list.push('Try swapping Raspberry Pi / expensive modules for ESP32 to trim prototype cost.');
if(list.length<3)list.push('Run a 1-week supervised pilot on one hostel floor or campus block and log real failures.');
if(list.length<3)list.push('Document wiring diagram, total ₹ BOM, and user feedback photos for IDEA Lab review.');
if(list.length<3)list.push('Define one clear success metric (time saved, ₹ saved, or incidents prevented).');
return list.slice(0,3);
}
export const KITS=[
{id:'frugal',name:'Frugal starter',desc:'Under ₹1,500 · Fast weekend build',parts:['us','esp','gsm','mount']},
{id:'iot',name:'IoT & Hardware',desc:'Connected sensor + power + housing',parts:['us','esp','bat','gsm','box']},
{id:'software',name:'Software & AI',desc:'Vision camera + Pi + cloud dashboard',parts:['cam','rpi','ai','cloud','app']},
{id:'hybrid',name:'Mech / CAD Hybrid',desc:'Mount + pole + controller + enclosure',parts:['uno','bat','mount','pole','box']},
{id:'service',name:'Service / Ops',desc:'Lightweight app + SMS + dashboard',parts:['app','cloud','gsm']}];
export const ROLES=['Source','Processor','Sensor','Actuator','Interface','Enclosure','Service'];
export const ROLE_TO_CAT={Source:1,Processor:1,Sensor:0,Actuator:3,Interface:2,Enclosure:3,Service:2};
export const DEFAULT_ROLE={us:'Sensor',soil:'Sensor',cam:'Sensor',gps:'Sensor',gas:'Sensor',gsm:'Interface',uno:'Processor',esp:'Processor',rpi:'Processor',sol:'Source',bat:'Source',app:'Interface',cloud:'Service',ai:'Service',box:'Enclosure',mount:'Enclosure',pole:'Enclosure'};
export const DEFAULT_IO={us:'5V · Trig/Echo GPIO',soil:'3.3–5V · Analog',cam:'5V 2A · Wi-Fi',gps:'3.3V · UART',gas:'5V · Analog/I2C',gsm:'5V 2A · UART',uno:'5V DC · 14 GPIO',esp:'3.3V · Wi-Fi/BLE',rpi:'5V 3A USB-C',sol:'5–6V panel',bat:'3.7V 18650 ×2',app:'Android / Web',cloud:'MQTT / REST',ai:'ONNX / TFLite',box:'IP65 ABS seal',mount:'PLA / PETG',pole:'Steel U-clamp'};
export function resolveCatalog(customParts=[],catalogEdits={}){
const defaults=PARTS.map(p=>{
const ed=catalogEdits[p.id]||{};
return{...p,role:DEFAULT_ROLE[p.id]||'Sensor',io:DEFAULT_IO[p.id]||'',custom:false,...ed,hidden:!!ed.hidden};
});
const customs=(Array.isArray(customParts)?customParts:[]).map(p=>({...p,custom:true,hidden:false}));
const all=[...defaults,...customs];
return{all,visible:all.filter(p=>!p.hidden),map:Object.fromEntries(all.map(p=>[p.id,p]))};
}
export function validateBuild(parts=[],fixes=[],allMap=PM){
const list=parts.map(id=>allMap[id]).filter(Boolean);
const roles=new Set(list.map(p=>p.role||DEFAULT_ROLE[p.id]||'Sensor'));
const hasSource=roles.has('Source')||parts.includes('sol')||parts.includes('bat')||fixes.includes('solar');
const hasProc=roles.has('Processor')||parts.includes('uno')||parts.includes('esp')||parts.includes('rpi');
const hasSensor=roles.has('Sensor');
const hasUI=roles.has('Interface')||roles.has('Service')||roles.has('Actuator');
const hasBox=roles.has('Enclosure')||fixes.includes('weather');
const warnings=[];
if(!parts.length){warnings.push({id:'empty',msg:'Blank canvas — add at least one part or pick a domain kit.',suggest:'esp'});return warnings;}
if(hasSensor&&!hasProc)warnings.push({id:'proc',msg:'Sensor has no processor attached.',suggest:'esp'});
if(!hasSource)warnings.push({id:'power',msg:'No power source attached (battery or solar).',suggest:'bat'});
if(!hasUI)warnings.push({id:'ui',msg:'No alert, interface, or actuator to notify users.',suggest:'gsm'});
if(hasProc&&!hasBox)warnings.push({id:'box',msg:'Electronics are exposed — add an enclosure or mount.',suggest:'box'});
return warnings;
}
export function calcMetrics(s,allMap=PM){
const qty=s.partQty||{};
const partsList=(s.parts||[]).map(id=>({p:allMap[id],q:Math.max(1,Number(qty[id])||1)})).filter(x=>x.p);
const partsCost=partsList.reduce((a,x)=>a+x.p.cost*x.q,0);
const fixCost=(s.fixes||[]).reduce((a,id)=>a+(FM[id]?.cost||0),0);
const cx=partsList.reduce((a,x)=>a+(Number(x.p.cx)||1)*Math.min(x.q,2),0);
const count=partsList.reduce((a,x)=>a+x.q,0);
return{cost:partsCost+fixCost,cx,count,level:cx<=6?'Beginner':cx<=12?'Intermediate':'Advanced'};
}
